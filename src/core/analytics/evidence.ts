import type {
  Citation,
  CoverageAudit,
  EvidenceStrength,
  MonthKey,
  NormalizedRecord,
  SourceKind,
} from '../types';

export const THIN_THRESHOLDS = {
  minRecords: 8,
  minMonths: 3,
  minSourceKinds: 2,
  minCitationsPerPattern: 2,
  minRecordsPerMonth: 2,
} as const;

export function buildCitation(record: NormalizedRecord): Citation {
  const combined = record.text.replace(/\s+/g, ' ').trim();
  const excerpt =
    combined.length <= 155 ? combined : `${combined.slice(0, 152).trimEnd()}...`;
  return {
    recordId: record.id,
    sourceId: record.sourceId,
    fileName: record.fileName,
    date: record.date,
    locationRef: record.location.ref,
    excerpt,
  };
}

export function verifyCitations(
  citations: readonly Citation[],
  allowedRecordIds: ReadonlySet<string>,
): readonly Citation[] {
  const seen = new Set<string>();
  const verified: Citation[] = [];
  for (const cite of citations) {
    if (!allowedRecordIds.has(cite.recordId)) continue;
    if (seen.has(cite.recordId)) continue;
    seen.add(cite.recordId);
    verified.push(cite);
  }
  return verified;
}

export function evaluateCoverage(records: readonly NormalizedRecord[]): CoverageAudit {
  const totalRecords = records.length;
  const distinctMonths = [...new Set(records.map((r) => r.month))].sort() as MonthKey[];
  const sourceKinds = [...new Set(records.map((r) => r.sourceKind))].sort() as SourceKind[];

  const thinReasons: string[] = [];
  const recommendedUploads: string[] = [];

  if (totalRecords < THIN_THRESHOLDS.minRecords) {
    thinReasons.push(
      `Only ${totalRecords} record${totalRecords === 1 ? '' : 's'} available (minimum ${THIN_THRESHOLDS.minRecords} required for reliable patterns).`,
    );
    recommendedUploads.push(
      `Add at least ${THIN_THRESHOLDS.minRecords - totalRecords} more entries across journals, calendar, or logs.`,
    );
  }

  if (distinctMonths.length < THIN_THRESHOLDS.minMonths) {
    thinReasons.push(
      `Only ${distinctMonths.length} distinct month${distinctMonths.length === 1 ? '' : 's'} covered (minimum ${THIN_THRESHOLDS.minMonths} required for cross-month trends).`,
    );
    recommendedUploads.push(
      `Upload records spanning at least ${THIN_THRESHOLDS.minMonths - distinctMonths.length} additional month${THIN_THRESHOLDS.minMonths - distinctMonths.length === 1 ? '' : 's'}.`,
    );
  }

  if (sourceKinds.length < THIN_THRESHOLDS.minSourceKinds) {
    thinReasons.push(
      `Only ${sourceKinds.length} source kind${sourceKinds.length === 1 ? '' : 's'} ingested (minimum ${THIN_THRESHOLDS.minSourceKinds} required to cross-check claims).`,
    );
    recommendedUploads.push('Add a second source type (e.g., calendar .ics, expense CSV, or retrospective).');
  }

  const isThin = thinReasons.length > 0;
  let evidenceStrength: EvidenceStrength;
  if (isThin) {
    evidenceStrength = 'thin';
  } else if (totalRecords >= 18 && distinctMonths.length >= 6 && sourceKinds.length >= 3) {
    evidenceStrength = 'strong';
  } else {
    evidenceStrength = 'moderate';
  }

  const admissionMessage = isThin
    ? `Thin Evidence (${totalRecords} record${totalRecords === 1 ? '' : 's'}, ${distinctMonths.length} month${distinctMonths.length === 1 ? '' : 's'}, ${sourceKinds.length} source kind${sourceKinds.length === 1 ? '' : 's'}): ${thinReasons.join(' ')}`
    : `Evidence coverage is ${evidenceStrength} (${totalRecords} records across ${distinctMonths.length} months and ${sourceKinds.length} source kinds).`;

  return {
    totalRecords,
    distinctMonths,
    sourceKinds,
    evidenceStrength,
    isThin,
    thinReasons,
    admissionMessage,
    recommendedUploads,
  };
}
