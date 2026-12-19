import http from 'node:http';
import { z } from 'zod';
import { callGeminiQa, isGeminiConfigured } from './llmClient.ts';

const PORT = Number(process.env['PORT'] ?? 8787);
const MAX_BODY_BYTES = 64 * 1024;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 30;

const MonthKeySchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

const QaRequestSchema = z.object({
  question: z.string().min(2).max(500),
  evidenceStrength: z.enum(['strong', 'moderate', 'thin']),
  admissionMessage: z.string().max(400),
  challengeCount: z.number().int().min(0).max(500),
  publicSnippets: z
    .array(
      z.object({
        recordId: z.string().min(1),
        sourceId: z.string().min(1),
        fileName: z.string().min(1),
        date: z.string().min(1),
        locationRef: z.string().min(1),
        excerpt: z.string().max(240),
      }),
    )
    .max(24),
  monthlyDigest: z
    .array(
      z.object({
        month: MonthKeySchema,
        recordCount: z.number().int().min(0),
        drainScore: z.number().min(0).max(100),
        meetingHours: z.number().min(0),
        totalSpend: z.number().min(0),
        drivers: z.array(z.string().max(120)).max(6),
      }),
    )
    .max(24),
});

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (bucket.count >= RATE_LIMIT_MAX) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('BODY_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(text));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  const ip = req.socket.remoteAddress ?? 'local';

  if (req.method === 'GET' && url.pathname === '/api/health') {
    sendJson(res, 200, {
      ok: true,
      mode: isGeminiConfigured() ? 'gemini_ready' : 'local_fallback_only',
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/qa') {
    if (!checkRateLimit(ip)) {
      sendJson(res, 429, { error: 'Rate limit exceeded. Try again shortly.' });
      return;
    }

    if (!isGeminiConfigured()) {
      sendJson(res, 200, { fallback: true, reason: 'GEMINI_API_KEY not configured on server.' });
      return;
    }

    let rawBody: unknown;
    try {
      rawBody = await readJsonBody(req);
    } catch (err) {
      const code = err instanceof Error && err.message === 'BODY_TOO_LARGE' ? 413 : 400;
      sendJson(res, code, { error: code === 413 ? 'Payload too large.' : 'Invalid JSON body.' });
      return;
    }

    const parsed = QaRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      sendJson(res, 400, { error: 'Request validation failed.' });
      return;
    }

    const verified = await callGeminiQa(parsed.data);
    if (!verified) {
      sendJson(res, 200, { fallback: true, reason: 'Upstream LLM unavailable or returned invalid schema.' });
      return;
    }

    sendJson(res, 200, { fallback: false, result: verified });
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  const mode = isGeminiConfigured() ? 'Gemini API enabled' : 'Local fallback mode';
  console.log(`ChronicleLedger proxy listening on http://127.0.0.1:${PORT} (${mode})`);
});
