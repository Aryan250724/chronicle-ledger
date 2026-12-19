import type { ChallengeAdjustment, Insight } from '../types';

/**
 * Applies user ChallengeAdjustment entries deterministically to insights.
 * Preserves originalClaim so the UI can show an auditable before/after diff.
 */
export function reshapeInsights(
  baseInsights: readonly Insight[],
  challenges: readonly ChallengeAdjustment[],
): readonly Insight[] {
  if (challenges.length === 0) return baseInsights;

  return baseInsights.map((insight) => {
    const targeted = challenges.filter((ch) => ch.targetInsightId === insight.id);
    if (targeted.length === 0) return insight;

    let current: Insight = insight;
    const appliedIds = [...insight.challengeIds];

    for (const ch of targeted) {
      appliedIds.push(ch.id);

      if (ch.action.type === 'dispute') {
        current = {
          ...current,
          lifecycle: 'disputed',
          confidence: 0.1,
          originalClaim: current.originalClaim ?? current.claim,
          reshapedSummary: `Disputed by you: ${ch.action.reason}`,
          challengeIds: appliedIds,
        };
      } else if (ch.action.type === 'reframe') {
        const original = current.originalClaim ?? current.claim;
        const deltaNote =
          ch.action.drainDelta !== undefined && ch.action.drainDelta !== 0
            ? ` (drain score adjusted ${ch.action.drainDelta > 0 ? '+' : ''}${ch.action.drainDelta} pts)`
            : '';
        current = {
          ...current,
          lifecycle: 'reshaped',
          claim: `${ch.action.newInterpretation}${deltaNote}`,
          rationale: `Updated from your challenge note${ch.userNote ? `: "${ch.userNote}"` : ''}. Original automated conclusion is preserved for transparency.`,
          originalClaim: original,
          reshapedSummary: `Reframed via challenge${deltaNote}`,
          challengeIds: appliedIds,
        };
      }
    }

    return current;
  });
}
