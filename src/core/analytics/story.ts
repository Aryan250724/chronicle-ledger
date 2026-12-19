import { RedactionGate } from '../privacy/redactionGate';
import type {
  ChallengeAdjustment,
  NormalizedRecord,
  ShareableProjection,
  ShareableStory,
  StoryChapter,
} from '../types';
import { evaluateCoverage } from './evidence';
import { generateInsights } from './insights';
import { computeMonthlyMetrics } from './metrics';
import { buildNextYearPlan } from './planner';
import { reshapeInsights } from './reshape';

/**
 * Generates a Shareable Year-in-Review Story strictly from the public-only
 * projection produced by RedactionGate.
 *
 * Anti-inference guarantee:
 * - Private records are physically dropped BEFORE coverage, metrics, insights,
 *   or plan summaries are computed.
 * - Story text NEVER mentions how many private items were hidden.
 * - Final rendered output is scanned by RedactionGate.verifyLeak (fail-closed).
 */
export function buildShareableStory(params: {
  readonly allRecords: readonly NormalizedRecord[];
  readonly challenges: readonly ChallengeAdjustment[];
  readonly revision: number;
}): ShareableStory {
  const effectiveRecords = RedactionGate.applyPrivacyChallenges(
    params.allRecords,
    params.challenges,
  );
  const publicRecords = effectiveRecords.filter((r) => r.privacy === 'public');

  // Recompute EVERY metric and insight strictly from publicRecords only!
  const publicCoverage = evaluateCoverage(publicRecords);
  const publicMonthlyMetrics = computeMonthlyMetrics(publicRecords, params.challenges);
  const rawPublicInsights = generateInsights({
    records: publicRecords,
    coverage: publicCoverage,
    monthlyMetrics: publicMonthlyMetrics,
  });
  // Only apply insight-targeted challenges whose target insight actually exists in the public set
  const publicInsightIds = new Set(rawPublicInsights.map((i) => i.id));
  const publicChallenges = params.challenges.filter((ch) => {
    if (ch.action.type === 'mark_private') return false;
    if (ch.targetInsightId && !publicInsightIds.has(ch.targetInsightId)) return false;
    return true;
  });
  const publicInsights = reshapeInsights(rawPublicInsights, publicChallenges).filter(
    (i) => i.lifecycle !== 'disputed',
  );
  const publicPlan = buildNextYearPlan({
    coverage: publicCoverage,
    insights: publicInsights,
    revision: params.revision,
  });

  const projection: ShareableProjection = {
    kind: 'shareable_projection_v1',
    publicRecordCount: publicCoverage.totalRecords,
    publicMonths: publicCoverage.distinctMonths,
    publicSourceKinds: publicCoverage.sourceKinds,
    publicMonthlyMetrics: RedactionGate.toPublicMonthlySummaries(publicMonthlyMetrics),
    publicInsights,
    publicPlanSummary: publicPlan.actions.map((a) => ({
      bucket: a.bucket,
      title: a.title,
      targetWindow: a.targetWindow,
      exploratoryOnly: a.exploratoryOnly,
    })),
    evidenceStrength: publicCoverage.evidenceStrength,
    admissionMessage: publicCoverage.admissionMessage,
  };

  const yearLabel = projection.publicMonths[0]?.slice(0, 4) ?? '2026';
  const headline = publicCoverage.isThin
    ? `My ${yearLabel} Snapshot (Early Draft — Thin Evidence)`
    : `My ${yearLabel} in Review: Patterns, Shifts & Focus`;

  const chapters: StoryChapter[] = [];

  if (publicCoverage.isThin) {
    chapters.push({
      title: 'Where Things Stand',
      body: `This summary draws from ${projection.publicRecordCount} shareable record${projection.publicRecordCount === 1 ? '' : 's'} across ${projection.publicMonths.length} month${projection.publicMonths.length === 1 ? '' : 's'}. Because coverage is still thin, cross-month trends are intentionally held back until more public entries are added.`,
      citationLabels: [],
    });
  } else {
    const peakDrain = [...projection.publicMonthlyMetrics]
      .filter((m) => m.evidenceStrength !== 'thin')
      .sort((a, b) => b.drainScore - a.drainScore)[0];
    const calmest = [...projection.publicMonthlyMetrics]
      .filter((m) => m.evidenceStrength !== 'thin')
      .sort((a, b) => a.drainScore - b.drainScore)[0];

    chapters.push({
      title: 'The Rhythm of the Year',
      body:
        peakDrain && calmest
          ? `Across ${projection.publicMonths.length} months and ${projection.publicRecordCount} shareable entries, energy dipped most during ${peakDrain.month} (${peakDrain.drainScore}/100 drain score) and steadied noticeably in ${calmest.month} (${calmest.drainScore}/100).`
          : `This story summarizes ${projection.publicRecordCount} shareable entries spanning ${projection.publicMonths.length} months.`,
      citationLabels: peakDrain
        ? [`${peakDrain.month} summary`, ...(calmest && calmest.month !== peakDrain.month ? [`${calmest.month} summary`] : [])]
        : [],
    });

    for (const insight of projection.publicInsights) {
      chapters.push({
        title: insight.title,
        body: insight.claim,
        citationLabels: insight.citations
          .slice(0, 3)
          .map((c) => `${c.date} (${c.locationRef})`),
      });
    }
  }

  const serializedStory = JSON.stringify({
    headline,
    chapters,
    publicPlanSummary: projection.publicPlanSummary,
    publicMonthlyMetrics: projection.publicMonthlyMetrics,
  });

  // Defense-in-depth leak scanner runs against ALL effective records (public + private)
  const leakCheck = RedactionGate.verifyLeak(serializedStory, effectiveRecords);

  return {
    projection,
    headline,
    chapters,
    leakCheck,
    exportAllowed: leakCheck.passed,
  };
}
