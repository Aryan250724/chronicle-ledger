import type { MonthKey, PrivacyLevel, RecordId, SourceId } from '../types';
import { asRecordId, asSourceId } from '../types';

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_ROWS_PER_FILE = 10_000;

export function fastHashHex(input: string): string {
  // Deterministic 64-bit FNV-1a-style split hash (sync, zero deps, works in browser & Node).
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${part1}${part2}`;
}

export function makeSourceId(fileName: string, contentHash: string): SourceId {
  const slug = fileName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);
  return asSourceId(`src-${slug || 'doc'}-${contentHash.slice(0, 8)}`);
}

export function makeRecordId(sourceId: SourceId, index: number): RecordId {
  return asRecordId(`${sourceId}-r${String(index).padStart(4, '0')}`);
}

export function normalizeDateString(raw: string | undefined, fallback = '2026-01-01'): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();

  // ISO YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    if (y && m && d && Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${m}-${d}`;
    }
  }

  // ICS YYYYMMDD or YYYYMMDDTHHMMSSZ
  const icsMatch = /^(\d{4})(\d{2})(\d{2})/.exec(trimmed);
  if (icsMatch) {
    const [, y, m, d] = icsMatch;
    if (y && m && d && Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${m}-${d}`;
    }
  }

  // US MM/DD/YYYY
  const slashMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(trimmed);
  if (slashMatch) {
    const [, m, d, y] = slashMatch;
    if (y && m && d) {
      const mm = m.padStart(2, '0');
      const dd = d.padStart(2, '0');
      if (Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31) {
        return `${y}-${mm}-${dd}`;
      }
    }
  }

  return fallback;
}

export function toMonthKey(date: string): MonthKey {
  return date.slice(0, 7) as MonthKey;
}

const POSITIVE_WORDS = [
  'energized',
  'rested',
  'calm',
  'focused',
  'proud',
  'momentum',
  'flow',
  'clarity',
  'shipped',
  'launched',
  'win',
  'great',
  'recharged',
  'balanced',
  'joy',
  'breakthrough',
  'recovered',
  'steady',
  'hike',
  'restorative',
  'deep work',
];

const NEGATIVE_WORDS = [
  'drained',
  'exhausted',
  'burnout',
  'burned out',
  'overwhelmed',
  'anxious',
  'stress',
  'stressed',
  'crunch',
  'churn',
  'context switch',
  'context-switch',
  'back-to-back',
  'late night',
  'fatigue',
  'behind',
  'blocked',
  'scope creep',
  'fragmented',
  'frustrated',
  'missed',
  'tense',
  'rough',
  'hectic',
];

export function scoreSentiment(text: string): number {
  const lower = text.toLowerCase();
  let score = 0;
  for (const w of POSITIVE_WORDS) {
    if (lower.includes(w)) score += 1;
  }
  for (const w of NEGATIVE_WORDS) {
    if (lower.includes(w)) score -= 1;
  }
  if (score === 0) return 0;
  return Math.max(-1, Math.min(1, Number((score / 3).toFixed(2))));
}

export function parseEnergyFromText(text: string): number | undefined {
  // Matches "energy: 4/5", "energy=2/5", or "energy: -1"
  const ratioMatch = /energy\s*[:=]\s*([1-5])\s*\/\s*5/i.exec(text);
  if (ratioMatch && ratioMatch[1]) {
    const val = Number(ratioMatch[1]);
    return Number((((val - 3) / 2) * 2).toFixed(2)); // maps 1..5 -> -2..+2
  }
  const signedMatch = /energy\s*[:=]\s*([-+]?[0-2](?:\.\d+)?)/i.exec(text);
  if (signedMatch && signedMatch[1]) {
    return Math.max(-2, Math.min(2, Number(signedMatch[1])));
  }
  return undefined;
}

export function extractHashtags(text: string): string[] {
  const tags = new Set<string>();
  const re = /#([a-zA-Z][a-zA-Z0-9_-]{1,30})/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    if (match[1]) tags.add(match[1].toLowerCase());
  }
  return [...tags];
}

export function parseFrontmatter(raw: string): {
  readonly body: string;
  readonly isPrivate: boolean;
  readonly defaultDate?: string;
  readonly tags: readonly string[];
} {
  if (!raw.startsWith('---')) {
    return { body: raw, isPrivate: false, tags: [] };
  }
  const endIdx = raw.indexOf('\n---', 3);
  if (endIdx === -1) {
    return { body: raw, isPrivate: false, tags: [] };
  }
  const header = raw.slice(3, endIdx);
  const body = raw.slice(endIdx + 4).replace(/^\r?\n/, '');
  const isPrivate = /^\s*private\s*:\s*true\s*$/im.test(header);
  const dateMatch = /^\s*date\s*:\s*(\d{4}-\d{2}-\d{2})\s*$/im.exec(header);
  const tagsMatch = /^\s*tags\s*:\s*\[?([^\n\]]+)\]?/im.exec(header);
  const tags = tagsMatch?.[1]
    ? tagsMatch[1]
        .split(',')
        .map((t) => t.trim().replace(/^["']|["']$/g, '').toLowerCase())
        .filter(Boolean)
    : [];

  return {
    body,
    isPrivate,
    ...(dateMatch?.[1] ? { defaultDate: dateMatch[1] } : {}),
    tags,
  };
}

export function resolveBasePrivacy(
  defaultPrivacy: PrivacyLevel,
  frontmatterPrivate: boolean,
): boolean {
  return defaultPrivacy === 'private' || frontmatterPrivate;
}
