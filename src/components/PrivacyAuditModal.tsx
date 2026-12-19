import { AlertTriangle, Lock, Unlock, X } from 'lucide-react';
import type { NormalizedRecord, RecordId } from '../core/types';
import { useFocusTrap } from '../hooks/useFocusTrap';

interface PrivacyAuditModalProps {
  readonly isOpen: boolean;
  readonly records: readonly NormalizedRecord[];
  readonly onClose: () => void;
  readonly onToggleRecordPrivacy: (recordId: RecordId) => void;
}

export function PrivacyAuditModal({
  isOpen,
  records,
  onClose,
  onToggleRecordPrivacy,
}: PrivacyAuditModalProps) {
  const ref = useFocusTrap<HTMLDivElement>(isOpen, onClose);

  if (!isOpen) return null;

  const flagged = [...records].sort((a, b) => {
    const aScore = (a.privacy === 'private' ? 2 : 0) + (a.heuristicWarnings.length > 0 ? 1 : 0);
    const bScore = (b.privacy === 'private' ? 2 : 0) + (b.heuristicWarnings.length > 0 ? 1 : 0);
    return bScore - aScore;
  });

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
        style={{ maxWidth: 720 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-modal-title"
      >
        <div className="card-header">
          <div>
            <h2 id="privacy-modal-title" className="card-title">
              Privacy Audit &amp; RedactionGate Controls
            </h2>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              Items marked <strong>Private</strong> are physically excluded from Shareable Story, localStorage opt-in persistence, and outbound LLM prompts.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={onClose}
            aria-label="Close privacy audit modal"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Entry</th>
              <th scope="col">Status</th>
              <th scope="col">Flags / Reasons</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {flagged.map((rec) => (
              <tr key={rec.id}>
                <td>
                  <div style={{ fontWeight: 600 }}>{rec.title}</div>
                  <div className="muted" style={{ fontSize: '0.78rem' }}>
                    {rec.fileName} · {rec.date} · {rec.location.ref}
                  </div>
                </td>
                <td>
                  <span
                    className={`badge ${rec.privacy === 'private' ? 'badge-private' : 'badge-strong'}`}
                  >
                    {rec.privacy === 'private' ? (
                      <Lock size={11} aria-hidden="true" />
                    ) : (
                      <Unlock size={11} aria-hidden="true" />
                    )}
                    {rec.privacy}
                  </span>
                </td>
                <td style={{ fontSize: '0.8rem' }}>
                  {rec.privacyReasons.map((r) => (
                    <span key={r} className="badge badge-neutral" style={{ marginRight: 4, marginBottom: 2 }}>
                      {r}
                    </span>
                  ))}
                  {rec.heuristicWarnings.map((w) => (
                    <span key={w} className="badge badge-thin" style={{ marginRight: 4, marginBottom: 2 }}>
                      <AlertTriangle size={10} aria-hidden="true" /> {w}
                    </span>
                  ))}
                  {rec.privacyReasons.length === 0 && rec.heuristicWarnings.length === 0 && '—'}
                </td>
                <td>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onToggleRecordPrivacy(rec.id)}
                  >
                    {rec.privacy === 'private' ? 'Make Public' : 'Mark Private'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
