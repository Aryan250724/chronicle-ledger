import { useEffect, useMemo, useReducer, useState } from 'react';
import { runAnalysisPipeline } from '../core/analytics/pipeline';
import { answerQuestionLocally } from '../core/analytics/qa';
import { RedactionGate } from '../core/privacy/redactionGate';
import {
  clearPersistedState,
  initialLedgerState,
  ledgerReducer,
  loadRedactedStateFromStorage,
  saveRedactedStateToStorage,
} from '../core/store/ledgerReducer';
import type { QaTurn } from '../core/types';
import { loadFixture, type FixtureDefinition } from '../fixtures';

export function useLedger() {
  const [state, dispatch] = useReducer(ledgerReducer, initialLedgerState);
  const [announcement, setAnnouncement] = useState('');
  const [proxyMode, setProxyMode] = useState<'checking' | 'gemini_ready' | 'local_fallback_only'>(
    'local_fallback_only',
  );

  // Check optional backend health cleanly (silently degrades to local mode)
  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { mode?: string } | null) => {
        if (!active || !data) return;
        if (data.mode === 'gemini_ready') {
          setProxyMode('gemini_ready');
        } else {
          setProxyMode('local_fallback_only');
        }
      })
      .catch(() => {
        if (active) setProxyMode('local_fallback_only');
      });
    return () => {
      active = false;
    };
  }, []);

  // Load initial fixture ("Full Year") unless redacted data exists in localStorage
  useEffect(() => {
    const restored = loadRedactedStateFromStorage();
    if (restored && restored.records.length > 0) {
      dispatch({ type: 'SET_PERSISTENCE', enabled: true });
      dispatch({ type: 'HYDRATE_REDACTED', state: restored });
      setAnnouncement('Restored public-only data from local browser storage.');
    } else {
      const results = loadFixture('full-year');
      dispatch({ type: 'LOAD_FIXTURE', fixtureId: 'full-year', results });
    }
  }, []);

  // Enforce RedactionGate on optional localStorage opt-in persistence
  useEffect(() => {
    if (state.persistenceEnabled) {
      saveRedactedStateToStorage(state);
    }
  }, [state]);

  const analysis = useMemo(
    () =>
      runAnalysisPipeline({
        records: state.records,
        challenges: state.challenges,
        revision: state.revision,
      }),
    [state.records, state.challenges, state.revision],
  );

  const privateCount = useMemo(
    () =>
      RedactionGate.applyPrivacyChallenges(state.records, state.challenges).filter(
        (r) => r.privacy === 'private',
      ).length,
    [state.records, state.challenges],
  );

  const heuristicWarningCount = useMemo(
    () => state.records.filter((r) => r.privacy === 'public' && r.heuristicWarnings.length > 0).length,
    [state.records],
  );

  const selectFixture = (id: FixtureDefinition['id']): void => {
    const results = loadFixture(id);
    dispatch({ type: 'LOAD_FIXTURE', fixtureId: id, results });
    setAnnouncement(`Loaded "${id}" sample dataset with ${results.reduce((s, r) => s + r.records.length, 0)} records.`);
  };

  const togglePersistence = (enabled: boolean): void => {
    dispatch({ type: 'SET_PERSISTENCE', enabled });
    if (!enabled) {
      clearPersistedState();
      setAnnouncement('Switched to in-memory only. Cleared saved browser data.');
    } else {
      setAnnouncement('Enabled optional localStorage persistence (public records only via RedactionGate).');
    }
  };

  const askQuestion = async (question: string, preferCloud: boolean): Promise<QaTurn> => {
    const trimmed = question.trim();
    if (preferCloud && proxyMode === 'gemini_ready') {
      try {
        const publicSnippets = RedactionGate.redactForLlm({
          records: state.records,
          challenges: state.challenges,
          maxSnippets: 20,
        });
        const monthlyDigest = analysis.shareableStory.projection.publicMonthlyMetrics.map((m) => ({
          month: m.month,
          recordCount: m.recordCount,
          drainScore: m.drainScore,
          meetingHours: m.meetingHours,
          totalSpend: m.totalSpend,
          drivers: [...m.drainDrivers],
        }));

        const res = await fetch('/api/qa', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: trimmed,
            evidenceStrength: analysis.shareableStory.projection.evidenceStrength,
            admissionMessage: analysis.shareableStory.projection.admissionMessage,
            challengeCount: state.challenges.length,
            publicSnippets,
            monthlyDigest,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            fallback?: boolean;
            result?: {
              answer: string;
              citedRecordIds: string[];
              evidenceStrength: QaTurn['evidenceStrength'];
              thinAdmission?: string;
            };
          };
          if (!data.fallback && data.result) {
            const publicRecords = RedactionGate.filterPublicRecords(state.records, state.challenges);
            const recordMap = new Map(publicRecords.map((r) => [r.id as string, r]));
            const citations = data.result.citedRecordIds
              .map((id) => recordMap.get(id))
              .filter((r): r is NonNullable<typeof r> => r !== undefined)
              .map((rec) => ({
                recordId: rec.id,
                sourceId: rec.sourceId,
                fileName: rec.fileName,
                date: rec.date,
                locationRef: rec.location.ref,
                excerpt: rec.text.slice(0, 155),
              }));

            const turn: QaTurn = {
              id: `qa-${Date.now().toString(36)}`,
              question: trimmed,
              answer: data.result.answer,
              evidenceStrength: citations.length === 0 ? 'thin' : data.result.evidenceStrength,
              ...(data.result.thinAdmission ? { thinAdmission: data.result.thinAdmission } : {}),
              citations,
              referencedInsightIds: [],
              derivedFromChallengeCount: state.challenges.length,
              engine: 'gemini_verified',
            };
            dispatch({ type: 'ADD_QA_TURN', turn });
            setAnnouncement('Answered question via verified cloud assist (public records only).');
            return turn;
          }
        }
      } catch {
        // Gracefully fall back to local deterministic engine below
      }
    }

    const turn = answerQuestionLocally({
      question: trimmed,
      records: state.records,
      analysis,
      challengeCount: state.challenges.length,
    });
    dispatch({ type: 'ADD_QA_TURN', turn });
    setAnnouncement(`Answered question locally with ${turn.evidenceStrength} evidence.`);
    return turn;
  };

  return {
    state,
    dispatch,
    analysis,
    privateCount,
    heuristicWarningCount,
    proxyMode,
    announcement,
    setAnnouncement,
    selectFixture,
    togglePersistence,
    askQuestion,
  };
}
