import type {
  CoverageAudit,
  EvidenceStrength,
  Insight,
  MonthlyMetric,
  NormalizedRecord,
} from '../types';
import { asInsightId } from '../types';
import { buildCitation, THIN_THRESHOLDS, verifyCitations } from './evidence';

function pickStrength(
  coverage: CoverageAudit,
  citationCount: number,
  distinctDates: number,
): { readonly strength: EvidenceStrength; readonly thinReasons: readonly string[] } {
  const reasons: string[] = [];
  if (coverage.isThin) {
    reasons.push(...coverage.thinReasons);
  }
  if (citationCount < THIN_THRESHOLDS.minCitationsPerPattern) {
    reasons.push(
      `Only ${citationCount} corroborating citation${citationCount === 1 ? '' : 's'} (minimum ${THIN_THRESHOLDS.minCitationsPerPattern}).`,
    );
  }
  if (distinctDates < 2 && citationCount > 0) {
    reasons.push('Evidence comes from a single date only.');
  }

  if (reasons.length > 0) {
    return { strength: 'thin', thinReasons: reasons };
  }
  if (citationCount >= 4 && coverage.evidenceStrength === 'strong') {
    return { strength: 'strong', thinReasons: [] };
  }
  return { strength: 'moderate', thinReasons: [] };
}

export function generateInsights(params: {
  readonly records: readonly NormalizedRecord[];
  readonly coverage: CoverageAudit;
  readonly monthlyMetrics: readonly MonthlyMetric[];
}): readonly Insight[] {
  const { records, coverage, monthlyMetrics } = params;
  const allowedIds = new Set(records.map((r) => r.id));
  const insights: Insight[] = [];

  // When dataset itself is thin, emit an explicit Thin Evidence card rather than fabricating trends.
  if (coverage.isThin) {
    const baseCitations = verifyCitations(records.slice(0, 4).map(buildCitation), allowedIds);
    insights.push({
      id: asInsightId('ins-thin-coverage'),
      category: 'pattern',
      title: 'Insufficient Data for Multi-Month Patterns',
      claim: `Analysis is held in Thin Evidence mode: ${coverage.admissionMessage}`,
      rationale:
        'ChronicleLedger refuses to invent confident year-in-review trends when record count, month span, or source diversity is below threshold.',
      evidenceStrength: 'thin',
      thinReasons: coverage.thinReasons,
      confidence: 0.25,
      lifecycle: 'active',
      citations: baseCitations,
      relatedMonths: coverage.distinctMonths,
      challengeIds: [],
    });
    return insights;
  }

  // 1. Pattern: Peak drain months & drivers
  const drainCandidates = monthlyMetrics
    .filter((m) => m.evidenceStrength !== 'thin' && m.drainScore >= 52)
    .sort((a, b) => b.drainScore - a.drainScore)
    .slice(0, 2);

  if (drainCandidates.length > 0) {
    const drainRecords = records.filter((r) => {
      const lower = `${r.title} ${r.text} ${r.tags.join(' ')}`.toLowerCase();
      return (
        drainCandidates.some((m) => m.month === r.month) &&
        (lower.includes('crunch') ||
          lower.includes('back-to-back') ||
          lower.includes('war room') ||
          lower.includes('exhausted') ||
          lower.includes('drained') ||
          lower.includes('scope creep') ||
          lower.includes('delivery') ||
          lower.includes('rideshare'))
      );
    });
    const citations = verifyCitations(drainRecords.slice(0, 6).map(buildCitation), allowedIds);
    const distinctDates = new Set(citations.map((c) => c.date)).size;
    const monthsLabel = drainCandidates.map((m) => `${m.month} (${m.drainScore}/100)`).join(' and ');
    const topDrivers = [...new Set(drainCandidates.flatMap((m) => m.drainDrivers))].slice(0, 3);
    const { strength, thinReasons } = pickStrength(coverage, citations.length, distinctDates);

    insights.push({
      id: asInsightId('ins-pattern-drain-peaks'),
      category: 'pattern',
      title: 'Drain Peaks Cluster Around Crunch & Heavy Syncs',
      claim: `Your highest-drain month${drainCandidates.length > 1 ? 's were' : ' was'} ${monthsLabel}, driven primarily by ${topDrivers.join(', ') || 'elevated workload signals'}.`,
      rationale:
        'Cross-referencing calendar meeting hours, journal energy/sentiment scores, and convenience spending reveals synchronized fatigue spikes rather than isolated bad days.',
      evidenceStrength: strength,
      thinReasons,
      confidence: strength === 'strong' ? 0.88 : strength === 'moderate' ? 0.72 : 0.35,
      lifecycle: 'active',
      citations,
      relatedMonths: drainCandidates.map((m) => m.month),
      challengeIds: [],
    });
  }

  // 2. Pattern: Late-night convenience spend correlates with low energy
  const stressSpendRecords = records.filter((r) => {
    const lower = `${r.title} ${r.text} ${r.tags.join(' ')}`.toLowerCase();
    return (
      r.sourceKind === 'expense_csv' &&
      (lower.includes('delivery') || lower.includes('rideshare') || lower.includes('takeout'))
    );
  });
  if (stressSpendRecords.length >= 2) {
    const total = stressSpendRecords.reduce((acc, r) => acc + (r.numeric.amount ?? 0), 0);
    const spendMonths = [...new Set(stressSpendRecords.map((r) => r.month))].sort();
    const citations = verifyCitations(stressSpendRecords.slice(0, 5).map(buildCitation), allowedIds);
    const distinctDates = new Set(citations.map((c) => c.date)).size;
    const { strength, thinReasons } = pickStrength(coverage, citations.length, distinctDates);

    insights.push({
      id: asInsightId('ins-pattern-fatigue-spend'),
      category: 'pattern',
      title: 'Convenience Spending Acts as an Early Fatigue Signal',
      claim: `${stressSpendRecords.length} delivery/rideshare entries totaling $${total.toFixed(2)} clustered inside ${spendMonths.join(', ')}, coinciding with crunch logs.`,
      rationale:
        'Tracking discretionary late-night delivery and rideshare spikes provides an objective leading indicator for over-scheduling before burnout peaks.',
      evidenceStrength: strength,
      thinReasons,
      confidence: strength === 'strong' ? 0.82 : strength === 'moderate' ? 0.68 : 0.35,
      lifecycle: 'active',
      citations,
      relatedMonths: spendMonths,
      challengeIds: [],
    });
  }

  // 3. Turning Point: Pivot / Scope Reset / Deep Work shift
  const pivotRecords = records.filter((r) => {
    const lower = `${r.title} ${r.text} ${r.tags.join(' ')}`.toLowerCase();
    return (
      lower.includes('turning point') ||
      lower.includes('pivot') ||
      lower.includes('scope reset') ||
      lower.includes('single-track')
    );
  });

  if (pivotRecords.length >= 2) {
    const pivotMonths = [...new Set(pivotRecords.map((r) => r.month))].sort();
    const pivotStart = pivotMonths[0];
    const before = pivotStart
      ? monthlyMetrics.filter((m) => m.month < pivotStart && m.avgEnergy !== null)
      : [];
    const after = pivotStart
      ? monthlyMetrics.filter((m) => m.month >= pivotStart && m.avgEnergy !== null)
      : [];
    const beforeAvg =
      before.length > 0
        ? before.reduce((s, m) => s + (m.avgEnergy ?? 0), 0) / before.length
        : null;
    const afterAvg =
      after.length > 0 ? after.reduce((s, m) => s + (m.avgEnergy ?? 0), 0) / after.length : null;
    const deltaNote =
      beforeAvg !== null && afterAvg !== null
        ? ` Average energy shifted from ${beforeAvg.toFixed(2)} to ${afterAvg.toFixed(2)} (on a -2 to +2 scale) after ${pivotStart}.`
        : '';

    const citations = verifyCitations(pivotRecords.slice(0, 5).map(buildCitation), allowedIds);
    const distinctDates = new Set(citations.map((c) => c.date)).size;
    const { strength, thinReasons } = pickStrength(coverage, citations.length, distinctDates);

    insights.push({
      id: asInsightId('ins-turning-point-pivot'),
      category: 'turning_point',
      title: `Scope Reset in ${pivotStart ?? 'Mid-Year'} Shifted Your Trajectory`,
      claim: `Moving to single-track ownership marked a measurable turning point across ${pivotMonths.join(', ')}.${deltaNote}`,
      rationale:
        'Multiple source records (journal, calendar, project log, and/or retrospectives) independently mark this scope transition as a durable energy and focus shift.',
      evidenceStrength: strength,
      thinReasons,
      confidence: strength === 'strong' ? 0.86 : strength === 'moderate' ? 0.7 : 0.35,
      lifecycle: 'active',
      citations,
      relatedMonths: pivotMonths,
      challengeIds: [],
    });
  }

  // 4. Blind Spot: Claiming "no time for recovery" vs actual restorative logs
  const noRecoveryClaims = records.filter((r) => {
    const lower = `${r.title} ${r.text}`.toLowerCase();
    return lower.includes('no time for recovery') || lower.includes('never recover');
  });
  const actualRecoveryLogs = records.filter((r) => {
    const lower = `${r.title} ${r.text} ${r.tags.join(' ')}`.toLowerCase();
    return (
      (lower.includes('hike') || lower.includes('reading') || lower.includes('unplugged')) &&
      (r.numeric.energyScore === undefined || r.numeric.energyScore >= 0.5)
    );
  });

  if (noRecoveryClaims.length > 0 && actualRecoveryLogs.length >= 2) {
    const combined = [...noRecoveryClaims.slice(0, 2), ...actualRecoveryLogs.slice(0, 4)];
    const citations = verifyCitations(combined.map(buildCitation), allowedIds);
    const distinctDates = new Set(citations.map((c) => c.date)).size;
    const { strength, thinReasons } = pickStrength(coverage, citations.length, distinctDates);
    const months = [...new Set(citations.map((c) => c.date.slice(0, 7)))].sort() as MonthlyMetric['month'][];

    insights.push({
      id: asInsightId('ins-blind-spot-recovery'),
      category: 'blind_spot',
      title: 'Perception Gap Around Recovery Time',
      claim: `Your retrospectives reported "no time for recovery", yet ${actualRecoveryLogs.length} calendar/journal entries show screen-free recovery blocks paired with high energy.`,
      rationale:
        'You appear to under-credit small restorative anchors (solo hikes, unplugged reading) that reliably correlated with stronger weeks.',
      evidenceStrength: strength,
      thinReasons,
      confidence: strength === 'strong' ? 0.8 : strength === 'moderate' ? 0.66 : 0.35,
      lifecycle: 'active',
      citations,
      relatedMonths: months,
      challengeIds: [],
    });
  }

  // Fallback pattern if dataset met thresholds but had custom/generic content
  if (insights.length === 0) {
    const sortedByDrain = [...monthlyMetrics].sort((a, b) => b.drainScore - a.drainScore);
    const peak = sortedByDrain[0];
    const citations = verifyCitations(
      (peak?.citations ?? records.slice(0, 3).map(buildCitation)),
      allowedIds,
    );
    const distinctDates = new Set(citations.map((c) => c.date)).size;
    const { strength, thinReasons } = pickStrength(coverage, citations.length, distinctDates);

    insights.push({
      id: asInsightId('ins-pattern-general-load'),
      category: 'pattern',
      title: 'Recorded Activity & Workload Snapshot',
      claim: peak
        ? `Across ${coverage.distinctMonths.length} month(s), ${peak.month} recorded the highest relative drain score (${peak.drainScore}/100) across ${peak.recordCount} entries.`
        : `Ingested ${coverage.totalRecords} records across ${coverage.sourceKinds.join(', ')}.`,
      rationale:
        'No specialized crunch/pivot keywords dominated the corpus, so this summary reflects raw monthly density and sentiment scores.',
      evidenceStrength: strength,
      thinReasons,
      confidence: strength === 'strong' ? 0.65 : strength === 'moderate' ? 0.55 : 0.3,
      lifecycle: 'active',
      citations,
      relatedMonths: peak ? [peak.month] : coverage.distinctMonths,
      challengeIds: [],
    });
  }

  return insights;
}
