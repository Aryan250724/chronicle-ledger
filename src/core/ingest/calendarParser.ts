import { classifyRecordPrivacy } from '../privacy/classifier';
import type { NormalizedRecord, PrivacyLevel, SourceId } from '../types';
import { extractHashtags, makeRecordId, normalizeDateString, scoreSentiment, toMonthKey } from './helpers';

function unfoldIcsLines(raw: string): readonly string[] {
  const rawLines = raw.split(/\r?\n/);
  const unfolded: string[] = [];
  for (const line of rawLines) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && unfolded.length > 0) {
      unfolded[unfolded.length - 1] = `${unfolded[unfolded.length - 1]}${line.slice(1)}`;
    } else {
      unfolded.push(line);
    }
  }
  return unfolded;
}

function parseIcsDateTime(value: string): Date | null {
  const clean = value.trim();
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(clean);
  if (!m) return null;
  const [, y, mo, d, h = '00', mi = '00', s = '00', z] = m;
  const iso = `${y}-${mo}-${d}T${h}:${mi}:${s}${z ? 'Z' : ''}`;
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function unescapeIcsText(val: string): string {
  return val
    .replace(/\\n/g, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

export function parseIcsCalendar(params: {
  readonly sourceId: SourceId;
  readonly fileName: string;
  readonly raw: string;
  readonly defaultPrivacy: PrivacyLevel;
}): { readonly records: readonly NormalizedRecord[]; readonly warnings: readonly string[] } {
  const warnings: string[] = [];
  const lines = unfoldIcsLines(params.raw);
  const records: NormalizedRecord[] = [];
  let inEvent = false;
  let fields: Record<string, string> = {};
  let recordIdx = 1;

  for (const line of lines) {
    const upper = line.trim().toUpperCase();
    if (upper === 'BEGIN:VEVENT') {
      inEvent = true;
      fields = {};
      continue;
    }
    if (upper === 'END:VEVENT') {
      inEvent = false;
      const dtStartRaw = fields['DTSTART'] ?? '';
      const dtEndRaw = fields['DTEND'] ?? '';
      const date = normalizeDateString(dtStartRaw, '2026-01-01');
      const startDt = parseIcsDateTime(dtStartRaw);
      const endDt = parseIcsDateTime(dtEndRaw);
      let durationMinutes = 60;
      if (startDt && endDt && endDt.getTime() > startDt.getTime()) {
        durationMinutes = Math.round((endDt.getTime() - startDt.getTime()) / 60_000);
        if (durationMinutes > 24 * 60) durationMinutes = 24 * 60;
      }

      const summary = unescapeIcsText(fields['SUMMARY'] ?? 'Calendar event');
      const description = unescapeIcsText(fields['DESCRIPTION'] ?? '');
      const uid = fields['UID'] ? fields['UID'].trim().slice(0, 48) : `evt-${recordIdx}`;
      const icsClass = fields['CLASS'] ?? '';
      const categories = (fields['CATEGORIES'] ?? '')
        .split(',')
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean);

      const text = `${description}${durationMinutes ? ` (${durationMinutes} min)` : ''}`.trim();
      const tags = [...new Set([...categories, ...extractHashtags(`${summary} ${description}`)])];

      const classification = classifyRecordPrivacy({
        fileDefault: params.defaultPrivacy,
        text: `${summary} ${description}`,
        tags,
        icsClass,
      });

      records.push({
        id: makeRecordId(params.sourceId, recordIdx++),
        sourceId: params.sourceId,
        sourceKind: 'calendar',
        fileName: params.fileName,
        date,
        month: toMonthKey(date),
        location: { type: 'event', ref: `UID:${uid}` },
        title: summary.slice(0, 120),
        text: text.slice(0, 1000) || summary,
        numeric: {
          durationMinutes,
          sentiment: scoreSentiment(`${summary} ${description}`),
        },
        tags,
        privacy: classification.privacy,
        privacyReasons: classification.privacyReasons,
        heuristicWarnings: classification.heuristicWarnings,
      });
      continue;
    }

    if (inEvent) {
      const colonIdx = line.indexOf(':');
      if (colonIdx > 0) {
        const keyPart = line.slice(0, colonIdx).split(';')[0]?.trim().toUpperCase();
        const valPart = line.slice(colonIdx + 1).trim();
        if (keyPart) {
          fields[keyPart] = valPart;
        }
      }
    }
  }

  if (records.length === 0) {
    warnings.push(`No VEVENT records found in ${params.fileName}.`);
  }

  return { records, warnings };
}
