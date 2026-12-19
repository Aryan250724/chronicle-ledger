import type { IngestFileResult, PrivacyLevel, SourceDocument, SourceKind } from '../types';
import { parseIcsCalendar } from './calendarParser';
import { parseCsvRecords } from './csvParser';
import { fastHashHex, makeSourceId, MAX_FILE_BYTES } from './helpers';
import { parseMarkdownEntries } from './journalParser';
import { parseProjectLogJson } from './projectLogParser';

const ALLOWED_EXTENSIONS = new Set(['.md', '.txt', '.csv', '.ics', '.json']);

function getExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot >= 0 ? fileName.slice(dot).toLowerCase() : '';
}

function inferMarkdownKind(fileName: string): Extract<SourceKind, 'journal' | 'retrospective'> {
  return /retro/i.test(fileName) ? 'retrospective' : 'journal';
}

export function ingestRawSource(params: {
  readonly fileName: string;
  readonly content: string;
  readonly defaultPrivacy?: PrivacyLevel;
  readonly kindHint?: SourceKind;
}): IngestFileResult {
  const defaultPrivacy: PrivacyLevel = params.defaultPrivacy ?? 'public';
  const ext = getExtension(params.fileName);
  const byteSize = new TextEncoder().encode(params.content).length;
  const contentHash = fastHashHex(params.content);
  const sourceId = makeSourceId(params.fileName, contentHash);
  const ingestedAt = new Date().toISOString();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    const source: SourceDocument = {
      id: sourceId,
      fileName: params.fileName,
      kind: params.kindHint ?? 'journal',
      byteSize,
      ingestedAt,
      defaultPrivacy,
      contentHash,
      warnings: [`Unsupported extension "${ext || 'none'}". Allowed: .md, .txt, .csv, .ics, .json.`],
    };
    return { source, records: [], warnings: source.warnings };
  }

  if (byteSize > MAX_FILE_BYTES) {
    const source: SourceDocument = {
      id: sourceId,
      fileName: params.fileName,
      kind: params.kindHint ?? 'journal',
      byteSize,
      ingestedAt,
      defaultPrivacy,
      contentHash,
      warnings: [`File exceeds 5 MB safety limit (${(byteSize / (1024 * 1024)).toFixed(2)} MB).`],
    };
    return { source, records: [], warnings: source.warnings };
  }

  let kind: SourceKind;
  let records;
  let warnings: readonly string[];

  if (ext === '.ics') {
    kind = 'calendar';
    const parsed = parseIcsCalendar({
      sourceId,
      fileName: params.fileName,
      raw: params.content,
      defaultPrivacy,
    });
    records = parsed.records;
    warnings = parsed.warnings;
  } else if (ext === '.csv') {
    const parsed = parseCsvRecords({
      sourceId,
      fileName: params.fileName,
      raw: params.content,
      defaultPrivacy,
      ...(params.kindHint ? { kindHint: params.kindHint } : {}),
    });
    kind = parsed.kind;
    records = parsed.records;
    warnings = parsed.warnings;
  } else if (ext === '.json') {
    kind = params.kindHint ?? 'project_log';
    const parsed = parseProjectLogJson({
      sourceId,
      fileName: params.fileName,
      raw: params.content,
      defaultPrivacy,
    });
    records = parsed.records;
    warnings = parsed.warnings;
  } else {
    const mdKind =
      params.kindHint === 'retrospective' || params.kindHint === 'journal'
        ? params.kindHint
        : inferMarkdownKind(params.fileName);
    kind = mdKind;
    const parsed = parseMarkdownEntries({
      sourceId,
      fileName: params.fileName,
      raw: params.content,
      sourceKind: mdKind,
      defaultPrivacy,
    });
    records = parsed.records;
    warnings = parsed.warnings;
  }

  const source: SourceDocument = {
    id: sourceId,
    fileName: params.fileName,
    kind,
    byteSize,
    ingestedAt,
    defaultPrivacy,
    contentHash,
    warnings,
  };

  return { source, records, warnings };
}
