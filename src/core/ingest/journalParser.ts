import {
  classifyRecordPrivacy,
  extractPrivateBlocksFromMarkdown,
} from '../privacy/classifier';
import type { NormalizedRecord, PrivacyLevel, SourceId, SourceKind } from '../types';
import {
  extractHashtags,
  makeRecordId,
  normalizeDateString,
  parseEnergyFromText,
  parseFrontmatter,
  scoreSentiment,
  toMonthKey,
} from './helpers';

interface RawSection {
  readonly heading: string;
  readonly date?: string;
  readonly content: string;
  readonly startLine: number;
  readonly endLine: number;
}

const HEADING_DATE_RE = /^#{1,3}\s+(?:(\d{4}-\d{2}-\d{2})\s*[-–:|]?\s*)?(.*)$/;
const INLINE_DATE_RE = /\b(\d{4}-\d{2}-\d{2})\b/;

function splitDatedSections(body: string, fallbackDate: string): readonly RawSection[] {
  const lines = body.split(/\r?\n/);
  const sections: RawSection[] = [];
  let currentHeading = '';
  let currentDate: string | undefined = undefined;
  let currentLines: string[] = [];
  let startLine = 1;

  const flush = (endLine: number): void => {
    const joined = currentLines.join('\n').trim();
    if (!joined) return;
    const detected = currentDate ?? INLINE_DATE_RE.exec(joined)?.[1] ?? fallbackDate;
    sections.push({
      heading: currentHeading || `Entry (${detected})`,
      date: detected,
      content: joined,
      startLine,
      endLine: Math.max(startLine, endLine),
    });
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    const match = HEADING_DATE_RE.exec(line);
    if (match && line.startsWith('#')) {
      flush(i);
      startLine = i + 1;
      currentDate = match[1] ? normalizeDateString(match[1], fallbackDate) : undefined;
      currentHeading = (match[2] ?? '').trim() || (currentDate ? `Entry ${currentDate}` : 'Note');
      currentLines = [];
    } else {
      currentLines.push(line);
    }
  }
  flush(lines.length);

  if (sections.length === 0 && body.trim().length > 0) {
    const detected = INLINE_DATE_RE.exec(body)?.[1] ?? fallbackDate;
    return [
      {
        heading: `Entry (${detected})`,
        date: detected,
        content: body.trim(),
        startLine: 1,
        endLine: lines.length,
      },
    ];
  }

  return sections;
}

export function parseMarkdownEntries(params: {
  readonly sourceId: SourceId;
  readonly fileName: string;
  readonly raw: string;
  readonly sourceKind: Extract<SourceKind, 'journal' | 'retrospective'>;
  readonly defaultPrivacy: PrivacyLevel;
}): { readonly records: readonly NormalizedRecord[]; readonly warnings: readonly string[] } {
  const warnings: string[] = [];
  const fm = parseFrontmatter(params.raw);
  const sections = splitDatedSections(fm.body, fm.defaultDate ?? '2026-01-01');
  const records: NormalizedRecord[] = [];
  let recordIdx = 1;

  for (const section of sections) {
    const { publicSegments, privateSegments } = extractPrivateBlocksFromMarkdown(section.content);
    const sectionDate = normalizeDateString(section.date, fm.defaultDate ?? '2026-01-01');
    const month = toMonthKey(sectionDate);
    const refBase = `lines ${section.startLine}-${section.endLine}`;

    for (const seg of publicSegments) {
      const tags = [...new Set([...fm.tags, ...extractHashtags(seg)])];
      const classification = classifyRecordPrivacy({
        fileDefault: params.defaultPrivacy,
        text: `${section.heading} ${seg}`,
        tags,
        frontmatterPrivate: fm.isPrivate,
      });
      const energyScore = parseEnergyFromText(seg);
      const sentiment = scoreSentiment(seg);
      records.push({
        id: makeRecordId(params.sourceId, recordIdx++),
        sourceId: params.sourceId,
        sourceKind: params.sourceKind,
        fileName: params.fileName,
        date: sectionDate,
        month,
        location: { type: 'line_range', ref: refBase },
        title: section.heading.slice(0, 120),
        text: seg.slice(0, 2000),
        numeric: {
          ...(energyScore !== undefined ? { energyScore } : {}),
          sentiment,
        },
        tags,
        privacy: classification.privacy,
        privacyReasons: classification.privacyReasons,
        heuristicWarnings: classification.heuristicWarnings,
      });
    }

    for (const privSeg of privateSegments) {
      const tags = [...new Set([...fm.tags, ...extractHashtags(privSeg), 'private'])];
      const classification = classifyRecordPrivacy({
        fileDefault: params.defaultPrivacy,
        text: privSeg,
        tags,
        frontmatterPrivate: fm.isPrivate,
      });
      const reasons = classification.privacyReasons.includes('inline_tag')
        ? classification.privacyReasons
        : [...classification.privacyReasons, 'inline_tag' as const];
      records.push({
        id: makeRecordId(params.sourceId, recordIdx++),
        sourceId: params.sourceId,
        sourceKind: params.sourceKind,
        fileName: params.fileName,
        date: sectionDate,
        month,
        location: { type: 'line_range', ref: `${refBase} [private]` },
        title: `${section.heading.slice(0, 100)} (private block)`,
        text: privSeg.slice(0, 2000),
        numeric: {
          sentiment: scoreSentiment(privSeg),
        },
        tags,
        privacy: 'private',
        privacyReasons: reasons,
        heuristicWarnings: classification.heuristicWarnings,
      });
    }
  }

  if (records.length === 0) {
    warnings.push(`No dated entries extracted from ${params.fileName}.`);
  }

  return { records, warnings };
}
