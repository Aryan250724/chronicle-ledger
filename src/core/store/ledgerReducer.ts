import { RedactionGate } from '../privacy/redactionGate';
import { RedactedPersistencePayloadSchema } from '../schemas';
import type {
  ChallengeAdjustment,
  IngestFileResult,
  LedgerState,
  NormalizedRecord,
  PrivacyLevel,
  QaTurn,
  RecordId,
  SourceId,
} from '../types';
import { asChallengeId, asRecordId, asSourceId } from '../types';

export const PERSISTENCE_KEY = 'chronicle_ledger_public_v1';

export const initialLedgerState: LedgerState = {
  sources: [],
  records: [],
  challenges: [],
  qaHistory: [],
  revision: 0,
  activeFixtureId: null,
  persistenceEnabled: false,
};

export type LedgerAction =
  | { readonly type: 'LOAD_FIXTURE'; readonly fixtureId: string; readonly results: readonly IngestFileResult[] }
  | { readonly type: 'ADD_SOURCES'; readonly results: readonly IngestFileResult[] }
  | { readonly type: 'REMOVE_SOURCE'; readonly sourceId: SourceId }
  | { readonly type: 'SET_SOURCE_PRIVACY'; readonly sourceId: SourceId; readonly privacy: PrivacyLevel }
  | { readonly type: 'TOGGLE_RECORD_PRIVACY'; readonly recordId: RecordId }
  | { readonly type: 'ADD_CHALLENGE'; readonly challenge: ChallengeAdjustment }
  | { readonly type: 'UNDO_LAST_CHALLENGE' }
  | { readonly type: 'RESET_CHALLENGES' }
  | { readonly type: 'ADD_QA_TURN'; readonly turn: QaTurn }
  | { readonly type: 'CLEAR_QA' }
  | { readonly type: 'SET_PERSISTENCE'; readonly enabled: boolean }
  | { readonly type: 'HYDRATE_REDACTED'; readonly state: Pick<LedgerState, 'sources' | 'records' | 'challenges'> }
  | { readonly type: 'CLEAR_ALL' };

export function createChallengeId(): ChallengeAdjustment['id'] {
  return asChallengeId(`chg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
}

export function ledgerReducer(state: LedgerState, action: LedgerAction): LedgerState {
  switch (action.type) {
    case 'LOAD_FIXTURE': {
      const sources = action.results.map((r) => r.source);
      const records = action.results.flatMap((r) => r.records);
      return {
        ...state,
        sources,
        records,
        challenges: [],
        qaHistory: [],
        revision: state.revision + 1,
        activeFixtureId: action.fixtureId,
      };
    }

    case 'ADD_SOURCES': {
      const existingHashes = new Set(state.sources.map((s) => s.contentHash));
      const newResults = action.results.filter((r) => !existingHashes.has(r.source.contentHash));
      if (newResults.length === 0) return state;
      return {
        ...state,
        sources: [...state.sources, ...newResults.map((r) => r.source)],
        records: [...state.records, ...newResults.flatMap((r) => r.records)],
        revision: state.revision + 1,
        activeFixtureId: null,
      };
    }

    case 'REMOVE_SOURCE':
      return {
        ...state,
        sources: state.sources.filter((s) => s.id !== action.sourceId),
        records: state.records.filter((r) => r.sourceId !== action.sourceId),
        challenges: state.challenges.filter(
          (ch) => !(ch.action.type === 'exclude_source' && ch.action.sourceId === action.sourceId),
        ),
        revision: state.revision + 1,
      };

    case 'SET_SOURCE_PRIVACY':
      return {
        ...state,
        sources: state.sources.map((s) =>
          s.id === action.sourceId ? { ...s, defaultPrivacy: action.privacy } : s,
        ),
        records: state.records.map((r) => {
          if (r.sourceId !== action.sourceId) return r;
          const nextReasons =
            action.privacy === 'private'
              ? [...new Set([...r.privacyReasons, 'user_marked' as const])]
              : r.privacyReasons.filter((reason) => reason !== 'file_default' && reason !== 'user_marked');
          return {
            ...r,
            privacy: action.privacy,
            privacyReasons: nextReasons,
          };
        }),
        revision: state.revision + 1,
      };

    case 'TOGGLE_RECORD_PRIVACY':
      return {
        ...state,
        records: state.records.map((r) => {
          if (r.id !== action.recordId) return r;
          const nextPrivacy: PrivacyLevel = r.privacy === 'private' ? 'public' : 'private';
          const nextReasons =
            nextPrivacy === 'private'
              ? [...new Set([...r.privacyReasons, 'user_marked' as const])]
              : [];
          return {
            ...r,
            privacy: nextPrivacy,
            privacyReasons: nextReasons,
          };
        }),
        revision: state.revision + 1,
      };

    case 'ADD_CHALLENGE':
      return {
        ...state,
        challenges: [...state.challenges, action.challenge],
        revision: state.revision + 1,
      };

    case 'UNDO_LAST_CHALLENGE':
      if (state.challenges.length === 0) return state;
      return {
        ...state,
        challenges: state.challenges.slice(0, -1),
        revision: state.revision + 1,
      };

    case 'RESET_CHALLENGES':
      if (state.challenges.length === 0) return state;
      return {
        ...state,
        challenges: [],
        revision: state.revision + 1,
      };

    case 'ADD_QA_TURN':
      return {
        ...state,
        qaHistory: [...state.qaHistory, action.turn],
      };

    case 'CLEAR_QA':
      return {
        ...state,
        qaHistory: [],
      };

    case 'SET_PERSISTENCE':
      return {
        ...state,
        persistenceEnabled: action.enabled,
      };

    case 'HYDRATE_REDACTED':
      return {
        ...state,
        sources: action.state.sources,
        records: action.state.records,
        challenges: action.state.challenges,
        revision: state.revision + 1,
      };

    case 'CLEAR_ALL':
      return {
        ...initialLedgerState,
        persistenceEnabled: state.persistenceEnabled,
        revision: state.revision + 1,
      };
  }
}

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    const storage = window.localStorage;
    if (!storage || typeof storage.getItem !== 'function') return null;
    return storage;
  } catch {
    return null;
  }
}

/** Save ONLY RedactionGate-filtered public data when user opts in to localStorage. */
export function saveRedactedStateToStorage(state: LedgerState): void {
  const storage = getSafeLocalStorage();
  if (!storage || !state.persistenceEnabled) return;
  const payload = RedactionGate.redactForPersistence({
    sources: state.sources,
    records: state.records,
    challenges: state.challenges,
  });
  storage.setItem(PERSISTENCE_KEY, JSON.stringify(payload));
}

export function clearPersistedState(): void {
  const storage = getSafeLocalStorage();
  if (!storage) return;
  storage.removeItem(PERSISTENCE_KEY);
}

export function loadRedactedStateFromStorage(): Pick<
  LedgerState,
  'sources' | 'records' | 'challenges'
> | null {
  const storage = getSafeLocalStorage();
  if (!storage) return null;
  const raw = storage.getItem(PERSISTENCE_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    const validated = RedactedPersistencePayloadSchema.safeParse(parsed);
    if (!validated.success) return null;

    // Defense-in-depth: filter out any record claiming to be private even if tampered in storage
    const publicRecords: NormalizedRecord[] = validated.data.publicRecords
      .filter((r) => r.privacy === 'public')
      .map((r) => ({
        ...r,
        id: asRecordId(r.id),
        sourceId: asSourceId(r.sourceId),
        month: r.month as NormalizedRecord['month'],
        numeric: {
          ...(r.numeric.energyScore !== undefined ? { energyScore: r.numeric.energyScore } : {}),
          ...(r.numeric.durationMinutes !== undefined
            ? { durationMinutes: r.numeric.durationMinutes }
            : {}),
          ...(r.numeric.amount !== undefined ? { amount: r.numeric.amount } : {}),
          ...(r.numeric.currency !== undefined ? { currency: r.numeric.currency } : {}),
          ...(r.numeric.sentiment !== undefined ? { sentiment: r.numeric.sentiment } : {}),
        },
      }));

    return {
      sources: validated.data.sources.map((s) => ({
        ...s,
        id: asSourceId(s.id),
      })),
      records: publicRecords,
      challenges: validated.data.challenges.map((ch) => ({
        id: asChallengeId(ch.id),
        createdAt: ch.createdAt,
        userNote: ch.userNote,
        ...(ch.targetInsightId !== undefined
          ? { targetInsightId: ch.targetInsightId as NonNullable<ChallengeAdjustment['targetInsightId']> }
          : {}),
        ...(ch.targetMonth !== undefined
          ? { targetMonth: ch.targetMonth as NonNullable<ChallengeAdjustment['targetMonth']> }
          : {}),
        action:
          ch.action.type === 'exclude_source'
            ? { type: 'exclude_source', sourceId: asSourceId(ch.action.sourceId), reason: ch.action.reason }
            : ch.action.type === 'reweight_record'
              ? { type: 'reweight_record', recordId: asRecordId(ch.action.recordId), weight: ch.action.weight }
              : ch.action.type === 'mark_private'
                ? { type: 'mark_private', recordId: asRecordId(ch.action.recordId) }
                : ch.action.type === 'reframe'
                  ? {
                      type: 'reframe',
                      newInterpretation: ch.action.newInterpretation,
                      ...(ch.action.drainDelta !== undefined ? { drainDelta: ch.action.drainDelta } : {}),
                    }
                  : ch.action,
      })),
    };
  } catch {
    return null;
  }
}
