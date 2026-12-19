import { Lock, Unlock, X } from 'lucide-react';
import type { Citation, NormalizedRecord, RecordId } from '../core/types';
import { useFocusTrap } from '../hooks/useFocusTrap';

interface SourceDrawerProps {
  readonly citation: Citation | null;
  readonly record: NormalizedRecord | undefined;
  readonly onClose: () => void;
  readonly onTogglePrivacy: (recordId: RecordId) => void;
}

export function SourceDrawer({
  citation,
  record,
  onClose,
  onTogglePrivacy,
}: SourceDrawerProps) {
  const ref = useFocusTrap<HTMLDivElement>(citation !== null, onClose);

  if (!citation) return null;

  return (
    <div
      className="backdrop backdrop-drawer"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        ref={ref}
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="source-drawer-title"
      >
        <div className="card-header">
          <div>
            <span className="badge badge-neutral">{citation.locationRef}</span>
            <h2 id="source-drawer-title" className="card-title" style={{ marginTop: 6 }}>
              {citation.fileName}
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onClose}
            aria-label="Close source citation drawer"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <dl style={{ display: 'grid', gridTemplateColumns: '110px 1fr', gap: '8px 12px', fontSize: '0.88rem' }}>
          <dt className="muted">Source ID</dt>
          <dd style={{ margin: 0 }}>
            <span className="code-inline">{citation.sourceId}</span>
          </dd>
          <dt className="muted">Record ID</dt>
          <dd style={{ margin: 0 }}>
            <span className="code-inline">{citation.recordId}</span>
          </dd>
          <dt className="muted">Date</dt>
          <dd style={{ margin: 0 }}>{citation.date}</dd>
          {record && (
            <>
              <dt className="muted">Privacy</dt>
              <dd style={{ margin: 0 }}>
                <span className={`badge ${record.privacy === 'private' ? 'badge-private' : 'badge-strong'}`}>
                  {record.privacy === 'private' ? (
                    <Lock size={12} aria-hidden="true" />
                  ) : (
                    <Unlock size={12} aria-hidden="true" />
                  )}
                  {record.privacy}
                </span>
              </dd>
            </>
          )}
        </dl>

        <div className="diff-box" style={{ marginTop: 16 }}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>
            {record?.title ?? 'Cited Excerpt'}
          </div>
          <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
            {record?.text ?? citation.excerpt}
          </p>
        </div>

        {record && (
          <div style={{ marginTop: 16 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onTogglePrivacy(record.id)}
            >
              {record.privacy === 'private' ? (
                <>
                  <Unlock size={14} aria-hidden="true" /> Mark as Public
                </>
              ) : (
                <>
                  <Lock size={14} aria-hidden="true" /> Mark as Private (Exclude from Share)
                </>
              )}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
