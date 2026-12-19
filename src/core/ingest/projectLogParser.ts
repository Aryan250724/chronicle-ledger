import { z } from 'zod';
import { classifyRecordPrivacy } from '../privacy/classifier';
import type { NormalizedRecord, PrivacyLevel, SourceId } from '../types';
import {
  extractHashtags,
  makeRecordId,
  normalizeDateString,
  parseEnergyFromText,
  scoreSentiment,
  toMonthKey,
} from './helpers';

const RawProjectEntrySchema = z.object({
  date: z.string(),
  project: z.string().optional(),
  title: z.string().optional(),
  status: z.string().optional(),
  summary: z.string().optional(),
  notes: z.string().optional(),
  hours: z.number().min(0).max(200).optional(),
  energy: z.number().min(-2).max(5).optional(),
  tags: z.array(z.string()).optional(),
  private: z.boolean().optional(),
});

const RawProjectPayloadSchema = z.union([
  z.array(RawProjectEntrySchema),
  z.object({ entries: z.array(RawProjectEntrySchema) }),
]);

export function parseProjectLogJson(params: {
  readonly sourceId: SourceId;
  readonly fileName: string;
  readonly raw: string;
  readonly defaultPrivacy: PrivacyLevel;
}): { readonly records: readonly NormalizedRecord[]; readonly warnings: readonly string[] } {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(params.raw);
  } catch {
    return {
      records: [],
      warnings: [`Invalid JSON in ${params.fileName}.`],
    };
  }

  const result = RawProjectPayloadSchema.safeParse(parsedJson);
  if (!result.success) {
    return {
      records: [],
      warnings: [`Project log schema mismatch in ${params.fileName}: expected array or { entries: [] }.`],
    };
  }

  const entries = Array.isArray(result.data) ? result.data : result.data.entries;
  const records: NormalizedRecord[] = [];
  let recordIdx = 1;

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    if (!entry) continue;
    const date = normalizeDateString(entry.date, '2026-01-01');
    const title = entry.title ?? entry.project ?? `Milestone ${i + 1}`;
    const body = [
      entry.project ? `Project: ${entry.project}.` : '',
      entry.status ? `Status: ${entry.status}.` : '',
      entry.summary ?? '',
      entry.notes ?? '',
    ]
      .filter(Boolean)
      .join(' ');
    const tags = [
      ...(entry.tags ?? []).map((t) => t.toLowerCase()),
      ...(entry.status ? [entry.status.toLowerCase().replace(/\s+/g, '_')] : []),
      ...extractHashtags(body),
      ...(entry.private ? ['private'] : []),
    ];

    const classification = classifyRecordPrivacy({
      fileDefault: params.defaultPrivacy,
      text: `${title} ${body}`,
      tags,
      frontmatterPrivate: entry.private === true,
    });

    let energyScore: number | undefined;
    if (entry.energy !== undefined) {
      energyScore =
        entry.energy >= 1 && entry.energy <= 5 && entry.energy > 2
          ? ((entry.energy - 3) / 2) * 2
          : Math.max(-2, Math.min(2, entry.energy));
    } else {
      energyScore = parseEnergyFromText(body);
    }

    records.push({
      id: makeRecordId(params.sourceId, recordIdx++),
      sourceId: params.sourceId,
      sourceKind: 'project_log',
      fileName: params.fileName,
      date,
      month: toMonthKey(date),
      location: { type: 'entry', ref: `entry ${i + 1}` },
      title: title.slice(0, 120),
      text: body.slice(0, 2000) || title,
      numeric: {
        ...(entry.hours !== undefined ? { durationMinutes: Math.round(entry.hours * 60) } : {}),
        ...(energyScore !== undefined ? { energyScore } : {}),
        sentiment: scoreSentiment(`${title} ${body}`),
      },
      tags: [...new Set(tags)],
      privacy: classification.privacy,
      privacyReasons: classification.privacyReasons,
      heuristicWarnings: classification.heuristicWarnings,
    });
  }

  return { records, warnings: [] };
}
