import { classifyRecordPrivacy } from '../privacy/classifier';
import type { NormalizedRecord, PrivacyLevel, SourceId, SourceKind } from '../types';
import {
  extractHashtags,
  makeRecordId,
  MAX_ROWS_PER_FILE,
  normalizeDateString,
  parseEnergyFromText,
  scoreSentiment,
  toMonthKey,
} from './helpers';

/** RFC 4180 CSV parser preserving exact 1-based source row numbers. */
export function parseCsvRows(raw: string): readonly {
  readonly rowNumber: number;
  readonly cells: readonly string[];
}[] {
  const rows: { rowNumber: number; cells: string[] }[] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  let rowNumber = 1;
  let currentRowStart = 1;

  const pushRow = (): void => {
    const hasContent = row.some((c) => c.trim().length > 0);
    if (hasContent) {
      rows.push({ rowNumber: currentRowStart, cells: row.map((c) => c.trim()) });
    }
    row = [];
  };

  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    const next = raw[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        if (ch === '\n') rowNumber += 1;
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      cell = '';
      pushRow();
      i += 1;
      rowNumber += 1;
      currentRowStart = rowNumber;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      cell = '';
      pushRow();
      rowNumber += 1;
      currentRowStart = rowNumber;
    } else {
      cell += ch;
    }

    if (rows.length >= MAX_ROWS_PER_FILE) {
      break;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    pushRow();
  }

  return rows;
}

function detectCsvKind(headers: readonly string[], fileName: string): SourceKind {
  const lowerHeaders = headers.map((h) => h.toLowerCase());
  const lowerName = fileName.toLowerCase();
  if (lowerHeaders.some((h) => h.includes('amount') || h.includes('cost') || h.includes('spend'))) {
    return 'expense_csv';
  }
  if (lowerName.includes('expense') || lowerName.includes('spend')) {
    return 'expense_csv';
  }
  if (lowerHeaders.some((h) => h.includes('event') || h.includes('meeting'))) {
    return 'calendar';
  }
  return 'activity_csv';
}

export function parseCsvRecords(params: {
  readonly sourceId: SourceId;
  readonly fileName: string;
  readonly raw: string;
  readonly defaultPrivacy: PrivacyLevel;
  readonly kindHint?: SourceKind;
}): {
  readonly kind: SourceKind;
  readonly records: readonly NormalizedRecord[];
  readonly warnings: readonly string[];
} {
  const warnings: string[] = [];
  const rows = parseCsvRows(params.raw);
  const headerRow = rows[0];
  if (!headerRow || headerRow.cells.length === 0) {
    return {
      kind: params.kindHint ?? 'activity_csv',
      records: [],
      warnings: [`CSV file ${params.fileName} is empty or has no header row.`],
    };
  }

  const headers = headerRow.cells.map((h) => h.toLowerCase().trim());
  const detectedKind = params.kindHint ?? detectCsvKind(headers, params.fileName);

  const findCol = (candidates: readonly string[]): number =>
    headers.findIndex((h) => candidates.some((c) => h.includes(c)));

  const dateCol = findCol(['date', 'day', 'timestamp', 'start']);
  const categoryCol = findCol(['category', 'type', 'kind']);
  const titleCol = findCol(['merchant', 'title', 'activity', 'event', 'name', 'project', 'summary']);
  const amountCol = findCol(['amount', 'cost', 'spend', 'price', 'total']);
  const currencyCol = findCol(['currency', 'curr']);
  const durationCol = findCol(['duration', 'minutes', 'mins', 'hours']);
  const energyCol = findCol(['energy', 'mood']);
  const notesCol = findCol(['notes', 'note', 'description', 'desc', 'details', 'comment']);
  const privacyCol = findCol(['privacy', 'private', 'visibility', 'class']);

  const records: NormalizedRecord[] = [];
  let recordIdx = 1;

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    if (!r) continue;

    const get = (idx: number): string => (idx >= 0 ? (r.cells[idx] ?? '').trim() : '');
    const rawDate = get(dateCol);
    const date = normalizeDateString(rawDate, '2026-01-01');
    if (rawDate && date === '2026-01-01' && !rawDate.startsWith('2026-01-01')) {
      warnings.push(`Row ${r.rowNumber}: could not parse date "${rawDate}", defaulted to 2026-01-01.`);
    }

    const category = get(categoryCol);
    const titleVal = get(titleCol);
    const notes = get(notesCol);
    const amountRaw = get(amountCol).replace(/[$,\s]/g, '');
    const amountNum = amountRaw.length > 0 ? Number(amountRaw) : undefined;
    const durationRaw = get(durationCol);
    let durationMinutes: number | undefined;
    if (durationRaw.length > 0) {
      const parsed = Number(durationRaw);
      if (Number.isFinite(parsed) && parsed >= 0) {
        const headerLabel = durationCol >= 0 ? (headers[durationCol] ?? '') : '';
        durationMinutes = headerLabel.includes('hour') ? Math.round(parsed * 60) : Math.round(parsed);
      }
    }

    const energyRaw = get(energyCol);
    let energyScore: number | undefined;
    if (energyRaw.length > 0) {
      const eNum = Number(energyRaw);
      if (Number.isFinite(eNum)) {
        energyScore = eNum >= 1 && eNum <= 5 && !energyRaw.startsWith('-') ? ((eNum - 3) / 2) * 2 : Math.max(-2, Math.min(2, eNum));
      }
    } else {
      energyScore = parseEnergyFromText(notes);
    }

    const privacyCell = get(privacyCol).toLowerCase();
    const rowMarkedPrivate =
      privacyCell === 'private' ||
      privacyCell === 'true' ||
      privacyCell === 'yes' ||
      privacyCell === 'confidential' ||
      category.toLowerCase().includes('private');

    const title = titleVal || category || `Row ${r.rowNumber}`;
    const textParts = [
      category ? `Category: ${category}.` : '',
      amountNum !== undefined && Number.isFinite(amountNum)
        ? `Amount: ${amountNum.toFixed(2)} ${get(currencyCol) || 'USD'}.`
        : '',
      durationMinutes !== undefined ? `Duration: ${durationMinutes} min.` : '',
      notes,
    ].filter(Boolean);
    const text = textParts.join(' ') || title;
    const tags = [
      ...(category ? [category.toLowerCase().replace(/\s+/g, '_')] : []),
      ...extractHashtags(notes),
      ...(rowMarkedPrivate ? ['private'] : []),
    ];

    const classification = classifyRecordPrivacy({
      fileDefault: params.defaultPrivacy,
      text: `${title} ${text} ${privacyCell}`,
      tags,
    });

    records.push({
      id: makeRecordId(params.sourceId, recordIdx++),
      sourceId: params.sourceId,
      sourceKind: detectedKind,
      fileName: params.fileName,
      date,
      month: toMonthKey(date),
      location: { type: 'row', ref: `row ${r.rowNumber}` },
      title: title.slice(0, 120),
      text: text.slice(0, 1000),
      numeric: {
        ...(amountNum !== undefined && Number.isFinite(amountNum) ? { amount: amountNum } : {}),
        ...(get(currencyCol) ? { currency: get(currencyCol).toUpperCase() } : amountNum !== undefined ? { currency: 'USD' } : {}),
        ...(durationMinutes !== undefined ? { durationMinutes } : {}),
        ...(energyScore !== undefined ? { energyScore } : {}),
        sentiment: scoreSentiment(`${category} ${title} ${notes}`),
      },
      tags: [...new Set(tags)],
      privacy: classification.privacy,
      privacyReasons: classification.privacyReasons,
      heuristicWarnings: classification.heuristicWarnings,
    });
  }

  return { kind: detectedKind, records, warnings };
}
