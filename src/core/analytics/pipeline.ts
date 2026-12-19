import { RedactionGate } from '../privacy/redactionGate';
import type { AnalysisBundle, ChallengeAdjustment, NormalizedRecord } from '../types';
import { evaluateCoverage } from './evidence';
import { generateInsights } from './insights';
import { computeMonthlyMetrics, extractChallengeFilters } from './metrics';
import { buildNextYearPlan } from './planner';
import { reshapeInsights } from './reshape';
import { buildShareableStory } from './story';

export function runAnalysisPipeline(params: {
  readonly records: readonly NormalizedRecord[];
  readonly challenges: readonly ChallengeAdjustment[];
  readonly revision: number;
}): AnalysisBundle {
  const effectiveRecords = RedactionGate.applyPrivacyChallenges(
    params.records,
    params.challenges,
  );
  const { excludedSourceIds } = extractChallengeFilters(params.challenges);
  const activeRecords = effectiveRecords.filter((r) => !excludedSourceIds.has(r.sourceId));

  const coverage = evaluateCoverage(activeRecords);
  const monthlyMetrics = computeMonthlyMetrics(effectiveRecords, params.challenges);
  const baseInsights = generateInsights({
    records: activeRecords,
    coverage,
    monthlyMetrics,
  });
  const insights = reshapeInsights(baseInsights, params.challenges);
  const plan = buildNextYearPlan({
    coverage,
    insights,
    revision: params.revision,
  });
  const shareableStory = buildShareableStory({
    allRecords: params.records,
    challenges: params.challenges,
    revision: params.revision,
  });

  return {
    revision: params.revision,
    coverage,
    monthlyMetrics,
    insights,
    plan,
    shareableStory,
    excludedSourceIds: [...excludedSourceIds],
  };
}
