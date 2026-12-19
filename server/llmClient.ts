import { z } from 'zod';
import { buildGroundedQaPrompt, type QaPromptPayload } from './promptTemplates.ts';

const GeminiResponseSchema = z.object({
  answer: z.string().min(1).max(1600),
  citedRecordIds: z.array(z.string().min(1)).max(20),
  evidenceStrength: z.enum(['strong', 'moderate', 'thin']),
  thinAdmission: z.string().max(400).optional(),
});

export type VerifiedGeminiQa = z.infer<typeof GeminiResponseSchema>;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env['GEMINI_API_KEY']?.trim());
}

export async function callGeminiQa(payload: QaPromptPayload): Promise<VerifiedGeminiQa | null> {
  const apiKey = process.env['GEMINI_API_KEY']?.trim();
  if (!apiKey) return null;

  const model = process.env['GEMINI_MODEL']?.trim() || 'gemini-2.0-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const prompt = buildGroundedQaPrompt(payload);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) return null;
    const rawJson = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = rawJson.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;

    const parsed: unknown = JSON.parse(text);
    const validated = GeminiResponseSchema.safeParse(parsed);
    if (!validated.success) return null;

    // Enforce citation grounding against provided public record IDs only
    const allowedIds = new Set(payload.publicSnippets.map((s) => s.recordId));
    const verifiedIds = validated.data.citedRecordIds.filter((id) => allowedIds.has(id));

    return {
      answer: validated.data.answer,
      citedRecordIds: verifiedIds,
      evidenceStrength:
        verifiedIds.length === 0 ? 'thin' : validated.data.evidenceStrength,
      ...(validated.data.thinAdmission
        ? { thinAdmission: validated.data.thinAdmission }
        : verifiedIds.length === 0
          ? { thinAdmission: 'No verified public citations matched the generated answer.' }
          : {}),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
