import { describe, expect, it } from 'vitest';
import { runAnalysisPipeline } from '../src/core/analytics/pipeline';
import { answerQuestionLocally } from '../src/core/analytics/qa';
import { createChallengeId } from '../src/core/store/ledgerReducer';
import type { ChallengeAdjustment } from '../src/core/types';
import { loadFixture } from '../src/fixtures';

describe('Challenge / Reshape downstream propagation', () => {
  it('updates insight claim, monthly drain score, Q&A, and story when reframed', () => {
    const records = loadFixture('full-year').flatMap((r) => r.records);
    const base = runAnalysisPipeline({ records, challenges: [], revision: 1 });
    const drainInsight = base.insights.find((i) => i.id === 'ins-pattern-drain-peaks')!;
    const marchBefore = base.monthlyMetrics.find((m) => m.month === '2026-03')!;

    const challenge: ChallengeAdjustment = {
      id: createChallengeId(),
      targetInsightId: drainInsight.id,
      targetMonth: '2026-03',
      createdAt: new Date().toISOString(),
      action: {
        type: 'reframe',
        newInterpretation: 'March was a one-time billing migration push, not a systemic meeting issue.',
        drainDelta: -25,
      },
      userNote: 'One-off migration',
    };

    const updated = runAnalysisPipeline({ records, challenges: [challenge], revision: 2 });
    const updatedInsight = updated.insights.find((i) => i.id === drainInsight.id)!;
    const marchAfter = updated.monthlyMetrics.find((m) => m.month === '2026-03')!;

    expect(updatedInsight.lifecycle).toBe('reshaped');
    expect(updatedInsight.claim).toContain('one-time billing migration');
    // Recomputed ranking updates dynamically before preserving the prior automated claim
    expect(updatedInsight.originalClaim).toContain('2026-10 (90/100) and 2026-03 (75/100)');
    expect(marchAfter.drainScore).toBe(Math.max(0, marchBefore.drainScore - 25));
    expect(marchAfter.challengeAdjusted).toBe(true);

    const qa = answerQuestionLocally({
      question: 'Which months drained me most, and why?',
      records,
      analysis: updated,
      challengeCount: 1,
    });
    expect(qa.derivedFromChallengeCount).toBe(1);
    expect(qa.answer).toContain('one-time billing migration');
  });

  it('drops linked Next-Year Plan actions when an insight is disputed', () => {
    const records = loadFixture('full-year').flatMap((r) => r.records);
    const base = runAnalysisPipeline({ records, challenges: [], revision: 1 });
    const drainInsight = base.insights.find((i) => i.id === 'ins-pattern-drain-peaks')!;
    expect(base.plan.actions.some((a) => a.id === 'plan-stop-marathon-syncs')).toBe(true);

    const challenge: ChallengeAdjustment = {
      id: createChallengeId(),
      targetInsightId: drainInsight.id,
      createdAt: new Date().toISOString(),
      action: { type: 'dispute', reason: 'That quarter was intentionally front-loaded.' },
      userNote: 'Disputed',
    };

    const updated = runAnalysisPipeline({ records, challenges: [challenge], revision: 2 });
    expect(updated.plan.actions.some((a) => a.id === 'plan-stop-marathon-syncs')).toBe(false);
    expect(updated.plan.droppedDueToChallenges.length).toBe(1);
    expect(
      updated.shareableStory.projection.publicInsights.some((i) => i.id === drainInsight.id),
    ).toBe(false);
  });
});
