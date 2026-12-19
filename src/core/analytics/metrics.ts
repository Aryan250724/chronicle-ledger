import type {
  ChallengeAdjustment,
  EvidenceStrength,
  MonthKey,
  MonthlyMetric,
  NormalizedRecord,
  SourceId,
  SourceKind,
} from '../types';
import { buildCitation, THIN_THRESHOLDS } from './evidence';

const DRAIN_KEYWORDS = [
  'exhausted',
  'drained',
  'burnout',
  'crunch',
  'churn',
  'context-switch',
  'context switch',
  'back-to-back',
  'late night',
  'scope creep',
  'war room',
  'war-room',
  'stressed',
  'overwhelmed',
  'fatigue',
  'fragmented',
];

const RECOVERY_KEYWORDS = ['hike', 'recovery', 'rested', 'reading', 'recharge', 'unplugged', 'deep work'];
const STRESS_SPEND_CATEGORIES = ['delivery', 'rideshare', 'takeout'];

export function extractChallengeFilters(challenges: readonly ChallengeAdjustment[]): {
  readonly excludedSourceIds: Set<SourceId>;
  readonly recordWeights: Map<string, number>;
  readonly monthDrainDeltas: Map<MonthKey, number>;
} {
  const excludedSourceIds = new Set<SourceId>();
  const recordWeights = new Map<string, number>();
  const monthDrainDeltas = new Map<MonthKey, number>();

  for (const ch of challenges) {
    if (ch.action.type === 'exclude_source') {
      excludedSourceIds.add(ch.action.sourceId);
    } else if (ch.action.type === 'reweight_record') {
      recordWeights.set(ch.action.recordId, ch.action.weight);
    } else if (
      ch.action.type === 'reframe' &&
      ch.targetMonth &&
      ch.action.drainDelta !== undefined
    ) {
      const prev = monthDrainDeltas.get(ch.targetMonth) ?? 0;
      monthDrainDeltas.set(ch.targetMonth, prev + ch.action.drainDelta);
    }
  }

  return { excludedSourceIds, recordWeights, monthDrainDeltas };
}

export function computeMonthlyMetrics(
  records: readonly NormalizedRecord[],
  challenges: readonly ChallengeAdjustment[] = [],
): readonly MonthlyMetric[] {
  const { excludedSourceIds, recordWeights, monthDrainDeltas } = extractChallengeFilters(challenges);

  const buckets = new Map<MonthKey, NormalizedRecord[]>();
  for (const rec of records) {
    if (excludedSourceIds.has(rec.sourceId)) continue;
    const weight = recordWeights.get(rec.id) ?? 1;
    if (weight === 0) continue;
    const list = buckets.get(rec.month);
    if (list) {
      list.push(rec);
    } else {
      buckets.set(rec.month, [rec]);
    }
  }

  const months = [...buckets.keys()].sort() as MonthKey[];
  const metrics: MonthlyMetric[] = [];

  for (const month of months) {
    const monthRecords = buckets.get(month) ?? [];
    const sourceKinds = [...new Set(monthRecords.map((r) => r.sourceKind))].sort() as SourceKind[];

    let meetingMinutes = 0;
    let recoveryMinutes = 0;
    let totalSpend = 0;
    let stressSpendCount = 0;
    let energySum = 0;
    let energyWeightSum = 0;
    let sentimentSum = 0;
    let sentimentWeightSum = 0;
    let drainHitWeight = 0;
    let challengeAdjusted = false;
    const driverCounts = new Map<string, number>();

    const bumpDriver = (label: string, w: number): void => {
      driverCounts.set(label, (driverCounts.get(label) ?? 0) + w);
    };

    for (const rec of monthRecords) {
      const weight = recordWeights.get(rec.id) ?? 1;
      if (weight !== 1) challengeAdjusted = true;
      const lower = `${rec.title} ${rec.text} ${rec.tags.join(' ')}`.toLowerCase();

      if (rec.numeric.durationMinutes !== undefined) {
        const isRecovery = RECOVERY_KEYWORDS.some((kw) => lower.includes(kw));
        if (rec.sourceKind === 'calendar' && isRecovery) {
          recoveryMinutes += rec.numeric.durationMinutes * weight;
        } else if (rec.sourceKind === 'calendar' && !lower.includes('deep work')) {
          meetingMinutes += rec.numeric.durationMinutes * weight;
          if (rec.numeric.durationMinutes >= 150) {
            bumpDriver('Heavy meeting blocks', weight);
          }
        } else if (rec.tags.includes('crunch') || rec.tags.includes('churn')) {
          meetingMinutes += rec.numeric.durationMinutes * 0.5 * weight;
        }
      }

      if (rec.numeric.amount !== undefined) {
        totalSpend += rec.numeric.amount * weight;
        if (STRESS_SPEND_CATEGORIES.some((cat) => lower.includes(cat))) {
          stressSpendCount += weight;
          bumpDriver('Late-night delivery / rideshare', weight);
        }
      }

      if (rec.numeric.energyScore !== undefined) {
        energySum += rec.numeric.energyScore * weight;
        energyWeightSum += weight;
        if (rec.numeric.energyScore <= -0.8) {
          bumpDriver('Low logged energy', weight);
        }
      }

      if (rec.numeric.sentiment !== undefined) {
        sentimentSum += rec.numeric.sentiment * weight;
        sentimentWeightSum += weight;
      }

      const matchedDrain = DRAIN_KEYWORDS.filter((kw) => lower.includes(kw));
      if (matchedDrain.length > 0) {
        drainHitWeight += Math.min(3, matchedDrain.length) * weight;
        if (lower.includes('scope creep') || lower.includes('churn')) {
          bumpDriver('Scope creep / project churn', weight);
        }
        if (lower.includes('back-to-back') || lower.includes('war room') || lower.includes('war-room')) {
          bumpDriver('Back-to-back status calls', weight);
        }
        if (lower.includes('late night') || lower.includes('crunch')) {
          bumpDriver('Sprint / launch crunch', weight);
        }
      }
    }

    const meetingHours = Number((meetingMinutes / 60).toFixed(1));
    const recoveryHours = Number((recoveryMinutes / 60).toFixed(1));
    const avgEnergy = energyWeightSum > 0 ? Number((energySum / energyWeightSum).toFixed(2)) : null;
    const avgSentiment =
      sentimentWeightSum > 0 ? Number((sentimentSum / sentimentWeightSum).toFixed(2)) : null;

    // Transparent deterministic 0..100 drain formula
    let rawDrain = 22;
    rawDrain += Math.min(28, meetingHours * 2.5);
    rawDrain += Math.min(26, drainHitWeight * 3.8);
    rawDrain += Math.min(14, stressSpendCount * 4.5);
    if (avgEnergy !== null) {
      rawDrain += (-avgEnergy) * 10; // energy -2 -> +20, +2 -> -20
    }
    if (avgSentiment !== null) {
      rawDrain += (-avgSentiment) * 12;
    }
    rawDrain -= Math.min(16, recoveryHours * 3.5);

    const baseDrain = Math.max(0, Math.min(100, Math.round(rawDrain)));
    const monthDelta = monthDrainDeltas.get(month) ?? 0;
    if (monthDelta !== 0) {
      challengeAdjusted = true;
    }

    // Apply user challenge delta after base clamping so a -25 adjustment visibly subtracts 25 pts.
    const drainScore = Math.max(0, Math.min(100, baseDrain + monthDelta));
    const drainDrivers = [...driverCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([label]) => label);

    let evidenceStrength: EvidenceStrength;
    if (monthRecords.length < THIN_THRESHOLDS.minRecordsPerMonth) {
      evidenceStrength = 'thin';
    } else if (monthRecords.length >= 4 && sourceKinds.length >= 2) {
      evidenceStrength = 'strong';
    } else {
      evidenceStrength = 'moderate';
    }

    // Prioritize most informative records for citations
    const prioritized = [...monthRecords].sort((a, b) => {
      const aScore = (a.numeric.energyScore !== undefined ? 2 : 0) + (DRAIN_KEYWORDS.some((k) => a.text.toLowerCase().includes(k)) ? 3 : 0);
      const bScore = (b.numeric.energyScore !== undefined ? 2 : 0) + (DRAIN_KEYWORDS.some((k) => b.text.toLowerCase().includes(k)) ? 3 : 0);
      return bScore - aScore;
    });

    metrics.push({
      month,
      recordCount: monthRecords.length,
      sourceKinds,
      drainScore,
      drainDrivers,
      meetingHours,
      recoveryHours,
      totalSpend: Number(totalSpend.toFixed(2)),
      avgEnergy,
      avgSentiment,
      evidenceStrength,
      citations: prioritized.slice(0, 5).map(buildCitation),
      challengeAdjusted,
    });
  }

  return metrics;
}
