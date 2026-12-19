import { AlertTriangle, FileText, GitCommitHorizontal, RefreshCw, ShieldAlert } from 'lucide-react';
import type { Citation, Insight } from '../core/types';

interface InsightCardProps {
  readonly insight: Insight;
  readonly onInspectCitation: (citation: Citation) => void;
  readonly onChallenge: (insight: Insight) => void;
}

const CATEGORY_LABEL: Record<Insight['category'], string> = {
  pattern: 'Pattern',
  turning_point: 'Turning Point',
  blind_spot: 'Blind Spot',
};

export function InsightCard({ insight, onInspectCitation, onChallenge }: InsightCardProps) {
  const isThin = insight.evidenceStrength === 'thin';
  const isDisputed = insight.lifecycle === 'disputed';
  const isReshaped = insight.lifecycle === 'reshaped';

  const cardClass = [
    'card',
    isThin ? 'card-thin' : '',
    isDisputed ? 'card-disputed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article className={cardClass} aria-labelledby={`ins-title-${insight.id}`}>
      <div className="card-header">
        <div>
          <div className="row-actions" style={{ marginBottom: 6 }}>
            <span className="badge badge-neutral">
              <GitCommitHorizontal size={12} aria-hidden="true" />
              {CATEGORY_LABEL[insight.category]}
            </span>
            <span className={`badge badge-${insight.evidenceStrength}`}>
              {isThin && <AlertTriangle size={12} aria-hidden="true" />}
              {insight.evidenceStrength.toUpperCase()} ({Math.round(insight.confidence * 100)}%)
            </span>
            {isReshaped && (
              <span className="badge badge-moderate">
                <RefreshCw size={12} aria-hidden="true" />
                Reshaped by You
              </span>
            )}
            {isDisputed && (
              <span className="badge badge-danger">
                <ShieldAlert size={12} aria-hidden="true" />
                Disputed
              </span>
            )}
          </div>
          <h3 id={`ins-title-${insight.id}`} className="card-title">
            {insight.title}
          </h3>
        </div>

        <button
          type="button"
          className="btn btn-sm"
          onClick={() => onChallenge(insight)}
          aria-label={`Challenge or reshape conclusion: ${insight.title}`}
        >
          <RefreshCw size={14} aria-hidden="true" />
          Challenge / Reshape
        </button>
      </div>

      <p className={isDisputed ? 'strikethrough' : undefined} style={{ margin: '0 0 8px' }}>
        {insight.claim}
      </p>
      <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
        {insight.rationale}
      </p>

      {(insight.originalClaim || insight.reshapedSummary) && (
        <div className="diff-box">
          {insight.reshapedSummary && (
            <div style={{ fontWeight: 700, marginBottom: 2 }}>{insight.reshapedSummary}</div>
          )}
          {insight.originalClaim && insight.lifecycle === 'reshaped' && (
            <div className="muted">
              Original claim: <span className="strikethrough">{insight.originalClaim}</span>
            </div>
          )}
        </div>
      )}

      {insight.thinReasons.length > 0 && (
        <div style={{ marginTop: 10, fontSize: '0.85rem', color: 'var(--status-thin-fg)' }}>
          <strong>Why evidence is thin:</strong> {insight.thinReasons.join(' ')}
        </div>
      )}

      <div className="citation-list" aria-label={`Citations for ${insight.title}`}>
        {insight.citations.length === 0 ? (
          <span className="badge badge-thin">No verified citations</span>
        ) : (
          insight.citations.map((cite) => (
            <button
              key={cite.recordId}
              type="button"
              className="citation-chip"
              onClick={() => onInspectCitation(cite)}
              title={`Inspect ${cite.fileName} (${cite.locationRef})`}
            >
              <FileText size={12} aria-hidden="true" />
              {cite.fileName} · {cite.date} · {cite.locationRef}
            </button>
          ))
        )}
      </div>
    </article>
  );
}
