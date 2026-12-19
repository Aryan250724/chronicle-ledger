import { BookOpen, Shield, ShieldAlert, Undo2 } from 'lucide-react';

interface HeaderProps {
  readonly proxyMode: 'checking' | 'gemini_ready' | 'local_fallback_only';
  readonly privateCount: number;
  readonly heuristicWarningCount: number;
  readonly challengeCount: number;
  readonly persistenceEnabled: boolean;
  readonly onOpenPrivacyAudit: () => void;
  readonly onUndoChallenge: () => void;
  readonly onTogglePersistence: (enabled: boolean) => void;
}

export function Header(props: HeaderProps) {
  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <BookOpen size={20} />
          </div>
          <div>
            <h1 className="brand-title">ChronicleLedger</h1>
            <p className="brand-subtitle">Evidence-backed Year-in-Review Analyst</p>
          </div>
        </div>

        <div className="header-controls">
          <span className="badge badge-neutral" title="Active analysis engine">
            {props.proxyMode === 'gemini_ready' ? 'Gemini Proxy Ready' : 'Offline Deterministic Engine'}
          </span>

          <button
            type="button"
            className={`btn btn-sm ${props.heuristicWarningCount > 0 ? 'btn-danger' : ''}`}
            onClick={props.onOpenPrivacyAudit}
            aria-label={`Open Privacy Audit. ${props.privateCount} private records excluded, ${props.heuristicWarningCount} sensitive warnings.`}
          >
            {props.heuristicWarningCount > 0 ? (
              <ShieldAlert size={15} aria-hidden="true" />
            ) : (
              <Shield size={15} aria-hidden="true" />
            )}
            Privacy ({props.privateCount} private
            {props.heuristicWarningCount > 0 ? `, ${props.heuristicWarningCount} flag` : ''})
          </button>

          {props.challengeCount > 0 && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={props.onUndoChallenge}
              aria-label={`Undo last challenge (${props.challengeCount} active)`}
            >
              <Undo2 size={15} aria-hidden="true" />
              Undo ({props.challengeCount})
            </button>
          )}

          <label className="badge badge-neutral" style={{ cursor: 'pointer', gap: 6 }}>
            <input
              type="checkbox"
              checked={props.persistenceEnabled}
              onChange={(e) => props.onTogglePersistence(e.target.checked)}
              aria-label="Save public-only data in browser localStorage"
            />
            {props.persistenceEnabled ? 'Saved Locally (Public Only)' : 'In-Memory Only'}
          </label>
        </div>
      </div>
    </header>
  );
}
