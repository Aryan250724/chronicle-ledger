import type {
  AnalysisBundle,
  Citation,
  InsightId,
  NormalizedRecord,
  QaTurn,
} from '../types';
import { buildCitation, verifyCitations } from './evidence';

export const SUGGESTED_QUESTIONS: readonly string[] = [
  'Which months drained me most, and why?',
  'What was my biggest turning point this year?',
  'What blind spots did my logs contradict?',
  'What helped me recover energy?',
  'How did late-night spending connect to fatigue?',
];

function makeQaId(): string {
  return `qa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function answerQuestionLocally(params: {
  readonly question: string;
  readonly records: readonly NormalizedRecord[];
  readonly analysis: AnalysisBundle;
  readonly challengeCount: number;
}): QaTurn {
  const { question, records, analysis, challengeCount } = params;
  const q = question.trim().toLowerCase();
  const allowedIds = new Set(
    records
      .filter((r) => !analysis.excludedSourceIds.includes(r.sourceId))
      .map((r) => r.id),
  );
  const challengeNote =
    challengeCount > 0
      ? ` (Reflects ${challengeCount} active challenge adjustment${challengeCount === 1 ? '' : 's'}.)`
      : '';

  // Thin evidence guard: honest abstention instead of fabricated rankings
  if (analysis.coverage.isThin) {
    const sampleCites = verifyCitations(records.slice(0, 3).map(buildCitation), allowedIds);
    return {
      id: makeQaId(),
      question,
      answer: `I cannot answer "${question}" confidently yet. ${analysis.coverage.admissionMessage} Try adding: ${analysis.coverage.recommendedUploads.join(' ')}${challengeNote}`,
      evidenceStrength: 'thin',
      thinAdmission: analysis.coverage.admissionMessage,
      citations: sampleCites,
      referencedInsightIds: analysis.insights.map((i) => i.id),
      derivedFromChallengeCount: challengeCount,
      engine: 'local_deterministic',
    };
  }

  // 1. Drain question ("which months drained me most, and why?")
  if (/\b(drain|drained|draining|burnout|exhaust|tired|hardest|worst month)\b/.test(q)) {
    const ranked = [...analysis.monthlyMetrics]
      .filter((m) => m.evidenceStrength !== 'thin')
      .sort((a, b) => b.drainScore - a.drainScore)
      .slice(0, 2);

    if (ranked.length === 0) {
      return {
        id: makeQaId(),
        question,
        answer: `No single month had enough records (minimum 2 per month) to rank drain scores reliably.${challengeNote}`,
        evidenceStrength: 'thin',
        thinAdmission: 'Individual months fall below the minimum record threshold.',
        citations: [],
        referencedInsightIds: [],
        derivedFromChallengeCount: challengeCount,
        engine: 'local_deterministic',
      };
    }

    const lines = ranked.map((m, idx) => {
      const driverText = m.drainDrivers.length > 0 ? m.drainDrivers.join(', ') : 'elevated workload tags';
      const adjText = m.challengeAdjusted ? ' [adjusted by your challenge]' : '';
      return `${idx + 1}. **${m.month}** — drain score ${m.drainScore}/100${adjText} (${m.meetingHours}h meetings, $${m.totalSpend.toFixed(0)} spend). Main drivers: ${driverText}.`;
    });

    const drainInsight = analysis.insights.find((i) => i.id === 'ins-pattern-drain-peaks');
    const insightNote =
      drainInsight && drainInsight.lifecycle === 'disputed'
        ? ' Note: You disputed the automated drain-peak insight, so treat this raw monthly ranking as provisional.'
        : drainInsight && drainInsight.lifecycle === 'reshaped'
          ? ` Updated insight framing: ${drainInsight.claim}`
          : '';

    const citations = verifyCitations(
      ranked.flatMap((m) => m.citations).slice(0, 6),
      allowedIds,
    );
    const strength = ranked.every((m) => m.evidenceStrength === 'strong') ? 'strong' : 'moderate';

    return {
      id: makeQaId(),
      question,
      answer: `Your most draining months were:\n${lines.join('\n')}${insightNote}${challengeNote}`,
      evidenceStrength: strength,
      citations,
      referencedInsightIds: drainInsight ? [drainInsight.id] : [],
      derivedFromChallengeCount: challengeCount,
      engine: 'local_deterministic',
    };
  }

  // 2. Turning point / pivot question
  if (/\b(turning point|pivot|shift|change|inflection|improved)\b/.test(q)) {
    const insight = analysis.insights.find((i) => i.category === 'turning_point');
    if (insight) {
      return {
        id: makeQaId(),
        question,
        answer: `${insight.lifecycle === 'disputed' ? '[Disputed by you] ' : ''}${insight.claim} ${insight.rationale}${challengeNote}`,
        evidenceStrength: insight.evidenceStrength,
        ...(insight.thinReasons.length > 0 ? { thinAdmission: insight.thinReasons.join(' ') } : {}),
        citations: verifyCitations(insight.citations, allowedIds),
        referencedInsightIds: [insight.id],
        derivedFromChallengeCount: challengeCount,
        engine: 'local_deterministic',
      };
    }
  }

  // 3. Blind spot question
  if (/\b(blind spot|contradict|miss|underestimat|perception|gap)\b/.test(q)) {
    const insight = analysis.insights.find((i) => i.category === 'blind_spot');
    if (insight) {
      return {
        id: makeQaId(),
        question,
        answer: `${insight.lifecycle === 'disputed' ? '[Disputed by you] ' : ''}${insight.claim} ${insight.rationale}${challengeNote}`,
        evidenceStrength: insight.evidenceStrength,
        ...(insight.thinReasons.length > 0 ? { thinAdmission: insight.thinReasons.join(' ') } : {}),
        citations: verifyCitations(insight.citations, allowedIds),
        referencedInsightIds: [insight.id],
        derivedFromChallengeCount: challengeCount,
        engine: 'local_deterministic',
      };
    }
  }

  // 4. Recovery / high energy question
  if (/\b(recover|recovery|energiz|best month|recharg|hike|rest|calm|flow)\b/.test(q)) {
    const recRecords = records.filter((r) => {
      if (!allowedIds.has(r.id)) return false;
      const lower = `${r.title} ${r.text} ${r.tags.join(' ')}`.toLowerCase();
      return (
        lower.includes('hike') ||
        lower.includes('deep work') ||
        lower.includes('recharged') ||
        lower.includes('rested') ||
        lower.includes('reading') ||
        (r.numeric.energyScore !== undefined && r.numeric.energyScore >= 1.5)
      );
    });
    if (recRecords.length >= 2) {
      const months = [...new Set(recRecords.map((r) => r.month))].sort();
      const citations = verifyCitations(recRecords.slice(0, 5).map(buildCitation), allowedIds);
      return {
        id: makeQaId(),
        question,
        answer: `Your strongest recovery signals clustered in ${months.join(', ')}: solo hikes, unplugged reading blocks, and protected deep-work mornings repeatedly lined up with higher energy scores.${challengeNote}`,
        evidenceStrength: citations.length >= 4 ? 'strong' : 'moderate',
        citations,
        referencedInsightIds: analysis.insights
          .filter((i) => i.category === 'blind_spot' || i.category === 'turning_point')
          .map((i) => i.id),
        derivedFromChallengeCount: challengeCount,
        engine: 'local_deterministic',
      };
    }
  }

  // 5. Spending question
  if (/\b(spend|spending|expense|money|cost|delivery|rideshare|takeout)\b/.test(q)) {
    const spendInsight = analysis.insights.find((i) => i.id === 'ins-pattern-fatigue-spend');
    if (spendInsight) {
      return {
        id: makeQaId(),
        question,
        answer: `${spendInsight.lifecycle === 'disputed' ? '[Disputed by you] ' : ''}${spendInsight.claim}${challengeNote}`,
        evidenceStrength: spendInsight.evidenceStrength,
        citations: verifyCitations(spendInsight.citations, allowedIds),
        referencedInsightIds: [spendInsight.id],
        derivedFromChallengeCount: challengeCount,
        engine: 'local_deterministic',
      };
    }
  }

  // 6. General keyword-overlap retrieval fallback
  const terms = q
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !['the', 'and', 'for', 'what', 'which', 'how', 'did', 'was', 'most', 'why', 'year'].includes(t));

  const scored = records
    .filter((r) => allowedIds.has(r.id))
    .map((r) => {
      const hay = `${r.title} ${r.text} ${r.tags.join(' ')} ${r.month}`.toLowerCase();
      const hits = terms.reduce((count, term) => count + (hay.includes(term) ? 1 : 0), 0);
      return { rec: r, hits };
    })
    .filter((item) => item.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 4);

  if (scored.length === 0) {
    return {
      id: makeQaId(),
      question,
      answer: `I found no direct evidence matching "${question}" in your active records. Try asking about your highest-drain months, turning points, recovery habits, or spending spikes.${challengeNote}`,
      evidenceStrength: 'thin',
      thinAdmission: 'No records matched the keywords in your question.',
      citations: [],
      referencedInsightIds: [],
      derivedFromChallengeCount: challengeCount,
      engine: 'local_deterministic',
    };
  }

  const citations: readonly Citation[] = verifyCitations(
    scored.map((s) => buildCitation(s.rec)),
    allowedIds,
  );
  const topLines = scored
    .slice(0, 3)
    .map((s) => `- **${s.rec.date}** (${s.rec.fileName}, ${s.rec.location.ref}): ${s.rec.title}`);
  const refIds: InsightId[] = [];

  return {
    id: makeQaId(),
    question,
    answer: `Based on ${scored.length} matching record${scored.length === 1 ? '' : 's'}:\n${topLines.join('\n')}${challengeNote}`,
    evidenceStrength: scored.length >= 2 ? 'moderate' : 'thin',
    ...(scored.length < 2 ? { thinAdmission: 'Only one record matched this question.' } : {}),
    citations,
    referencedInsightIds: refIds,
    derivedFromChallengeCount: challengeCount,
    engine: 'local_deterministic',
  };
}
