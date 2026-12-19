import { useState, type KeyboardEvent } from 'react';
import {
  Compass,
  FileUp,
  Lightbulb,
  MessageSquareText,
  Share2,
} from 'lucide-react';
import { ChallengeDialog } from './components/ChallengeDialog';
import { CoverageBanner } from './components/CoverageBanner';
import { Header } from './components/Header';
import { IngestPanel } from './components/IngestPanel';
import { InsightsView } from './components/InsightsView';
import { NextYearPlanView } from './components/NextYearPlanView';
import { PrivacyAuditModal } from './components/PrivacyAuditModal';
import { QaPanel } from './components/QaPanel';
import { ShareableStoryView } from './components/ShareableStoryView';
import { SourceDrawer } from './components/SourceDrawer';
import type { ChallengeAdjustment, Citation, Insight } from './core/types';
import { useLedger } from './hooks/useLedger';

type TabId = 'insights' | 'qa' | 'plan' | 'story' | 'ingest';

const TABS: readonly { id: TabId; label: string; icon: typeof Lightbulb }[] = [
  { id: 'insights', label: 'Insights', icon: Lightbulb },
  { id: 'qa', label: 'Q&A', icon: MessageSquareText },
  { id: 'plan', label: 'Next-Year Plan', icon: Compass },
  { id: 'story', label: 'Shareable Story', icon: Share2 },
  { id: 'ingest', label: 'Sources & Fixtures', icon: FileUp },
];

export function App() {
  const {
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
  } = useLedger();

  const [activeTab, setActiveTab] = useState<TabId>('insights');
  const [selectedCitation, setSelectedCitation] = useState<Citation | null>(null);
  const [challengeTarget, setChallengeTarget] = useState<Insight | null>(null);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  const selectedRecord = selectedCitation
    ? state.records.find((r) => r.id === selectedCitation.recordId)
    : undefined;

  const handleTabKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    const idx = TABS.findIndex((t) => t.id === activeTab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = TABS[(idx + 1) % TABS.length];
      if (next) setActiveTab(next.id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = TABS[(idx - 1 + TABS.length) % TABS.length];
      if (prev) setActiveTab(prev.id);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveTab(TABS[0]!.id);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveTab(TABS[TABS.length - 1]!.id);
    }
  };

  const handleApplyChallenge = (challenge: ChallengeAdjustment): void => {
    dispatch({ type: 'ADD_CHALLENGE', challenge });
    setAnnouncement('Challenge applied. Recomputed insights, drain scores, Next-Year Plan, and Shareable Story.');
  };

  return (
    <div className="app-shell">
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>

      <Header
        proxyMode={proxyMode}
        privateCount={privateCount}
        heuristicWarningCount={heuristicWarningCount}
        challengeCount={state.challenges.length}
        persistenceEnabled={state.persistenceEnabled}
        onOpenPrivacyAudit={() => setPrivacyModalOpen(true)}
        onUndoChallenge={() => {
          dispatch({ type: 'UNDO_LAST_CHALLENGE' });
          setAnnouncement('Undid the most recent challenge adjustment.');
        }}
        onTogglePersistence={togglePersistence}
      />

      <nav className="nav-bar" aria-label="Workspace views">
        <div
          className="nav-tabs"
          role="tablist"
          aria-label="ChronicleLedger views"
          onKeyDown={handleTabKeyDown}
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                className="tab-btn"
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={16} aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      <main id="main-content" className="main-content">
        <div className="stack">
          <CoverageBanner
            coverage={analysis.coverage}
            onGoToIngest={() => setActiveTab('ingest')}
          />

          <div
            id={`panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`tab-${activeTab}`}
          >
            {activeTab === 'insights' && (
              <InsightsView
                analysis={analysis}
                onInspectCitation={setSelectedCitation}
                onChallenge={setChallengeTarget}
              />
            )}

            {activeTab === 'qa' && (
              <QaPanel
                qaHistory={state.qaHistory}
                insights={analysis.insights}
                proxyMode={proxyMode}
                challengeCount={state.challenges.length}
                onAsk={askQuestion}
                onClearQa={() => dispatch({ type: 'CLEAR_QA' })}
                onInspectCitation={setSelectedCitation}
                onChallengeInsight={setChallengeTarget}
              />
            )}

            {activeTab === 'plan' && (
              <NextYearPlanView
                plan={analysis.plan}
                onInspectCitation={setSelectedCitation}
                onAnnounce={setAnnouncement}
              />
            )}

            {activeTab === 'story' && (
              <ShareableStoryView
                story={analysis.shareableStory}
                onAnnounce={setAnnouncement}
              />
            )}

            {activeTab === 'ingest' && (
              <IngestPanel
                sources={state.sources}
                records={state.records}
                activeFixtureId={state.activeFixtureId}
                onSelectFixture={(id) => {
                  selectFixture(id);
                  setActiveTab('insights');
                }}
                onAddSources={(results) => dispatch({ type: 'ADD_SOURCES', results })}
                onRemoveSource={(sourceId) => dispatch({ type: 'REMOVE_SOURCE', sourceId })}
                onSetSourcePrivacy={(sourceId, privacy) =>
                  dispatch({ type: 'SET_SOURCE_PRIVACY', sourceId, privacy })
                }
                onAnnounce={setAnnouncement}
              />
            )}
          </div>
        </div>
      </main>

      <footer className="app-footer">
        <div className="footer-inner">
          <span>ChronicleLedger — Local-first, evidence-cited analysis</span>
          <span>
            {state.records.length} total records · {state.challenges.length} active challenge(s) · Rev {state.revision}
          </span>
        </div>
      </footer>

      <SourceDrawer
        citation={selectedCitation}
        record={selectedRecord}
        onClose={() => setSelectedCitation(null)}
        onTogglePrivacy={(recordId) => {
          dispatch({ type: 'TOGGLE_RECORD_PRIVACY', recordId });
          setAnnouncement('Updated record privacy and recomputed Shareable Story.');
        }}
      />

      <ChallengeDialog
        insight={challengeTarget}
        onClose={() => setChallengeTarget(null)}
        onApply={handleApplyChallenge}
      />

      <PrivacyAuditModal
        isOpen={privacyModalOpen}
        records={state.records}
        onClose={() => setPrivacyModalOpen(false)}
        onToggleRecordPrivacy={(recordId) => {
          dispatch({ type: 'TOGGLE_RECORD_PRIVACY', recordId });
          setAnnouncement('Updated record privacy and recomputed Shareable Story.');
        }}
      />
    </div>
  );
}
export default App;
