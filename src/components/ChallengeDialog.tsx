import { useState } from 'react';
import { X } from 'lucide-react';
import { createChallengeId } from '../core/store/ledgerReducer';
import type { ChallengeAdjustment, Insight } from '../core/types';
import { useFocusTrap } from '../hooks/useFocusTrap';

interface ChallengeDialogProps {
  readonly insight: Insight | null;
  readonly onClose: () => void;
  readonly onApply: (challenge: ChallengeAdjustment) => void;
}

export function ChallengeDialog({ insight, onClose, onApply }: ChallengeDialogProps) {
  const [mode, setMode] = useState<'reframe' | 'dispute' | 'exclude_source'>('reframe');
  const [text, setText] = useState('');
  const [drainDelta, setDrainDelta] = useState(-15);
  const [selectedSourceId, setSelectedSourceId] = useState('');
  const ref = useFocusTrap<HTMLDivElement>(insight !== null, onClose);

  if (!insight) return null;

  const uniqueSources = [
    ...new Map(insight.citations.map((c) => [c.sourceId, c.fileName])).entries(),
  ];
  const activeSourceId = selectedSourceId || uniqueSources[0]?.[0] || '';

  const handleSubmit = (e: React.FormEvent): void => {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned) return;

    const targetMonth = insight.relatedMonths[0];
    let action: ChallengeAdjustment['action'];
    if (mode === 'dispute') {
      action = { type: 'dispute', reason: cleaned };
    } else if (mode === 'exclude_source' && activeSourceId) {
      action = {
        type: 'exclude_source',
        sourceId: activeSourceId as NonNullable<ChallengeAdjustment['action'] & { type: 'exclude_source' }>['sourceId'],
        reason: cleaned,
      };
    } else {
      action = {
        type: 'reframe',
        newInterpretation: cleaned,
        ...(targetMonth ? { drainDelta } : {}),
      };
    }

    onApply({
      id: createChallengeId(),
      targetInsightId: insight.id,
      ...(targetMonth ? { targetMonth } : {}),
      createdAt: new Date().toISOString(),
      action,
      userNote: cleaned,
    });
    setText('');
    onClose();
  };

  return (
    <div
      className="backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="challenge-dialog-title"
      >
        <div className="card-header">
          <h2 id="challenge-dialog-title" className="card-title">
            Challenge / Reshape Conclusion
          </h2>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onClose} aria-label="Close challenge dialog">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <p className="muted" style={{ marginTop: 0 }}>
          Updating <strong>{insight.title}</strong> deterministically recomputes downstream insights, monthly drain scores, Q&amp;A answers, Next-Year Plan goals, and the Shareable Story.
        </p>

        <form onSubmit={handleSubmit} className="stack" style={{ gap: 12 }}>
          <div className="field">
            <label htmlFor="challenge-mode">Adjustment Type</label>
            <select
              id="challenge-mode"
              className="select"
              value={mode}
              onChange={(e) => setMode(e.target.value as typeof mode)}
            >
              <option value="reframe">Reframe interpretation (update claim &amp; drain score)</option>
              <option value="dispute">Dispute conclusion (remove dependent plan goals)</option>
              <option value="exclude_source" disabled={uniqueSources.length === 0}>
                Exclude a source file from analysis
              </option>
            </select>
          </div>

          {mode === 'reframe' && insight.relatedMonths[0] && (
            <div className="field">
              <label htmlFor="drain-delta">
                Optional drain score adjustment for {insight.relatedMonths[0]} ({drainDelta > 0 ? `+${drainDelta}` : drainDelta} pts)
              </label>
              <input
                id="drain-delta"
                type="range"
                min={-40}
                max={40}
                step={5}
                value={drainDelta}
                onChange={(e) => setDrainDelta(Number(e.target.value))}
              />
            </div>
          )}

          {mode === 'exclude_source' && uniqueSources.length > 0 && (
            <div className="field">
              <label htmlFor="exclude-src">Source to exclude</label>
              <select
                id="exclude-src"
                className="select"
                value={activeSourceId}
                onChange={(e) => setSelectedSourceId(e.target.value)}
              >
                {uniqueSources.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="field">
            <label htmlFor="challenge-note">
              {mode === 'reframe'
                ? 'Your updated interpretation'
                : mode === 'dispute'
                  ? 'Why is this conclusion inaccurate?'
                  : 'Reason for excluding this source'}
            </label>
            <textarea
              id="challenge-note"
              className="textarea"
              required
              minLength={3}
              placeholder={
                mode === 'reframe'
                  ? 'e.g., March was intense due to one-time billing migration, not an ongoing meeting problem.'
                  : 'Explain the missing context...'
              }
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>

          <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={text.trim().length < 3}>
              Apply &amp; Recompute
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
