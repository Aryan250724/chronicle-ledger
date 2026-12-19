import type {
  ChallengeAdjustment,
  LeakCheckResult,
  NormalizedRecord,
  PublicMonthlySummary,
  RedactedPersistencePayload,
  ShareableProjection,
  SourceDocument,
} from '../types';
import { verifyNoPrivateLeak } from './leakScanner';

/**
 * RedactionGate — fail-closed, allowlist-based privacy boundary.
 *
 * Guarantees:
 * 1. Only records with privacy === 'public' cross the gate.
 * 2. Records marked private by any challenge ('mark_private') are excluded even if
 *    their original parsed flag was 'public'.
 * 3. Neither localStorage opt-in persistence, outbound LLM payloads, nor the
 *    Shareable Story ever receive private records or private-derived counts.
 */
export const RedactionGate = {
  /** Compute the effective record privacy after applying user challenges. */
  applyPrivacyChallenges(
    records: readonly NormalizedRecord[],
    challenges: readonly ChallengeAdjustment[],
  ): readonly NormalizedRecord[] {
    const markedPrivateIds = new Set<string>();
    for (const ch of challenges) {
      if (ch.action.type === 'mark_private') {
        markedPrivateIds.add(ch.action.recordId);
      }
    }
    if (markedPrivateIds.size === 0) return records;

    return records.map((rec) => {
      if (markedPrivateIds.has(rec.id) && rec.privacy !== 'private') {
        return {
          ...rec,
          privacy: 'private' as const,
          privacyReasons: [...rec.privacyReasons, 'user_marked' as const],
        };
      }
      return rec;
    });
  },

  /** Return ONLY public records (physical exclusion before downstream public ops). */
  filterPublicRecords(
    records: readonly NormalizedRecord[],
    challenges: readonly ChallengeAdjustment[] = [],
  ): readonly NormalizedRecord[] {
    const effective = RedactionGate.applyPrivacyChallenges(records, challenges);
    return effective.filter((rec) => rec.privacy === 'public');
  },

  /** Return public-only payload safe for optional localStorage persistence. */
  redactForPersistence(params: {
    readonly sources: readonly SourceDocument[];
    readonly records: readonly NormalizedRecord[];
    readonly challenges: readonly ChallengeAdjustment[];
  }): RedactedPersistencePayload {
    const publicRecords = RedactionGate.filterPublicRecords(params.records, params.challenges);
    const publicSourceIds = new Set(publicRecords.map((r) => r.sourceId));
    // Only persist sources that have at least one public record (never store private-only filenames)
    const publicSources = params.sources.filter(
      (s) => s.defaultPrivacy === 'public' && publicSourceIds.has(s.id),
    );
    // Strip challenges that reference private records so private IDs are not persisted
    const publicRecordIds = new Set(publicRecords.map((r) => r.id));
    const safeChallenges = params.challenges.filter((ch) => {
      if (ch.action.type === 'mark_private') return false;
      if (ch.action.type === 'reweight_record') return publicRecordIds.has(ch.action.recordId);
      if (ch.action.type === 'exclude_source') return publicSourceIds.has(ch.action.sourceId);
      return true;
    });

    return {
      schemaVersion: 1,
      savedAt: new Date().toISOString(),
      sources: publicSources,
      publicRecords,
      challenges: safeChallenges,
    };
  },

  /** Build strict allowlist payload for optional outbound server/LLM calls. */
  redactForLlm(params: {
    readonly records: readonly NormalizedRecord[];
    readonly challenges: readonly ChallengeAdjustment[];
    readonly maxSnippets?: number;
  }): readonly {
    readonly recordId: string;
    readonly sourceId: string;
    readonly fileName: string;
    readonly date: string;
    readonly locationRef: string;
    readonly excerpt: string;
  }[] {
    const maxSnippets = params.maxSnippets ?? 20;
    const publicRecords = RedactionGate.filterPublicRecords(params.records, params.challenges);
    return publicRecords.slice(0, maxSnippets).map((rec) => ({
      recordId: rec.id,
      sourceId: rec.sourceId,
      fileName: rec.fileName,
      date: rec.date,
      locationRef: rec.location.ref,
      excerpt: `${rec.title}: ${rec.text}`.slice(0, 220),
    }));
  },

  /** Strip citations from monthly metrics for allowlist ShareableProjection. */
  toPublicMonthlySummaries(
    metrics: readonly {
      readonly month: PublicMonthlySummary['month'];
      readonly recordCount: number;
      readonly drainScore: number;
      readonly drainDrivers: readonly string[];
      readonly meetingHours: number;
      readonly recoveryHours: number;
      readonly totalSpend: number;
      readonly evidenceStrength: PublicMonthlySummary['evidenceStrength'];
      readonly challengeAdjusted: boolean;
    }[],
  ): readonly PublicMonthlySummary[] {
    return metrics.map((m) => ({
      month: m.month,
      recordCount: m.recordCount,
      drainScore: m.drainScore,
      drainDrivers: [...m.drainDrivers],
      meetingHours: m.meetingHours,
      recoveryHours: m.recoveryHours,
      totalSpend: m.totalSpend,
      evidenceStrength: m.evidenceStrength,
      challengeAdjusted: m.challengeAdjusted,
    }));
  },

  /** Final leak-verification gate before displaying, copying, or exporting public outputs. */
  verifyLeak(
    outputText: string,
    effectiveRecords: readonly NormalizedRecord[],
  ): LeakCheckResult {
    return verifyNoPrivateLeak(outputText, effectiveRecords);
  },

  /** Serialize a ShareableProjection safely for audit/inspection. */
  assertNoPrivateRecordInProjection(
    projection: ShareableProjection,
    effectiveRecords: readonly NormalizedRecord[],
  ): LeakCheckResult {
    return verifyNoPrivateLeak(JSON.stringify(projection), effectiveRecords);
  },
};
