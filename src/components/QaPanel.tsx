import { useState } from 'react';
import { FileText, MessageSquare, RefreshCw, Send, Trash2 } from 'lucide-react';
import { SUGGESTED_QUESTIONS } from '../core/analytics/qa';
import type { Citation, Insight, InsightId, QaTurn } from '../core/types';

interface QaPanelProps {
  readonly qaHistory: readonly QaTurn[];
  readonly insights: readonly Insight[];
  readonly proxyMode: 'checking' | 'gemini_ready' | 'local_fallback_only';
  readonly challengeCount: number;
  readonly onAsk: (question: string, preferCloud: boolean) => Promise<QaTurn>;
  readonly onClearQa: () => void;
  readonly onInspectCitation: (citation: Citation) => void;
  readonly onChallengeInsight: (insight: Insight) => void;
}

export function QaPanel(props: QaPanelProps) {
  const [question, setQuestion] = useState('');
  const [preferCloud, setPreferCloud] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (text: string): Promise<void> => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      await props.onAsk(trimmed, preferCloud);
      setQuestion('');
    } finally {
      setBusy(false);
    }
  };

  const findInsight = (ids: readonly InsightId[]): Insight | undefined =>
    props.insights.find((i) => ids.includes(i.id));

  return (
    <div className="stack">
      <section className="card" aria-labelledby="qa-heading">
        <div className="card-header">
          <div>
            <h2 id="qa-heading" className="section-title" style={{ margin: 0 }}>
              Interactive Year-in-Review Q&amp;A
            </h2>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              Every answer cites exact source files, dates, and row/line references — or explicitly abstains on thin evidence.
            </p>
          </div>
          {props.proxyMode === 'gemini_ready' && (
            <label className="badge badge-moderate" style={{ cursor: 'pointer', gap: 6 }}>
              <input
                type="checkbox"
                checked={preferCloud}
                onChange={(e) => setPreferCloud(e.target.checked)}
              />
              Use Gemini Proxy (public only)
            </label>
          )}
        </div>

        <div className="qa-chips" role="group" aria-label="Suggested questions">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              className="btn btn-sm"
              onClick={() => void submit(q)}
              disabled={busy}
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(question);
          }}
          style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
        >
          <label htmlFor="qa-input" className="sr-only">
            Ask a question about your year
          </label>
          <input
            id="qa-input"
            className="input"
            style={{ flex: 1, minWidth: 240 }}
            placeholder='Ask e.g. "Which months drained me most, and why?"'
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={!question.trim() || busy}>
            <Send size={15} aria-hidden="true" />
            {busy ? 'Analyzing...' : 'Ask'}
          </button>
          {props.qaHistory.length > 0 && (
            <button type="button" className="btn btn-ghost" onClick={props.onClearQa}>
              <Trash2 size={15} aria-hidden="true" />
              Clear
            </button>
          )}
        </form>
      </section>

      <section className="stack" aria-label="Q&A conversation history">
        {props.qaHistory.length === 0 ? (
          <div className="card">
            <p className="muted" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <MessageSquare size={16} aria-hidden="true" />
              Click a suggested prompt above (such as "Which months drained me most, and why?") to inspect a cited answer.
            </p>
          </div>
        ) : (
          [...props.qaHistory].reverse().map((turn) => {
            const linked = findInsight(turn.referencedInsightIds);
            return (
              <article key={turn.id} className={`card ${turn.evidenceStrength === 'thin' ? 'card-thin' : ''}`}>
                <div className="card-header">
                  <div>
                    <div className="row-actions" style={{ marginBottom: 4 }}>
                      <span className={`badge badge-${turn.evidenceStrength}`}>
                        {turn.evidenceStrength.toUpperCase()} evidence
                      </span>
                      <span className="badge badge-neutral">
                        {turn.engine === 'gemini_verified' ? 'Gemini (verified)' : 'Local deterministic'}
                      </span>
                      {turn.derivedFromChallengeCount < props.challengeCount && (
                        <span className="badge badge-thin">
                          Older revision — re-ask to reflect new challenges
                        </span>
                      )}
                    </div>
                    <h3 className="card-title">{turn.question}</h3>
                  </div>

                  {linked && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => props.onChallengeInsight(linked)}
                    >
                      <RefreshCw size={13} aria-hidden="true" />
                      Challenge / Reshape
                    </button>
                  )}
                </div>

                <p className="qa-answer">{turn.answer}</p>

                {turn.thinAdmission && (
                  <p style={{ fontSize: '0.85rem', color: 'var(--status-thin-fg)', marginTop: 8 }}>
                    <strong>Evidence limit:</strong> {turn.thinAdmission}
                  </p>
                )}

                <div className="citation-list">
                  {turn.citations.map((cite) => (
                    <button
                      key={cite.recordId}
                      type="button"
                      className="citation-chip"
                      onClick={() => props.onInspectCitation(cite)}
                    >
                      <FileText size={12} aria-hidden="true" />
                      {cite.fileName} · {cite.date} · {cite.locationRef}
                    </button>
                  ))}
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
