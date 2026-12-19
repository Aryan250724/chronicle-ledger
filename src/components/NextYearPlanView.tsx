import { Download, FileText, AlertTriangle } from 'lucide-react';
import { exportPlanToMarkdown } from '../core/export/markdown';
import type { Citation, NextYearPlan, PlanBucket } from '../core/types';

interface NextYearPlanViewProps {
  readonly plan: NextYearPlan;
  readonly onInspectCitation: (citation: Citation) => void;
  readonly onAnnounce: (msg: string) => void;
}

const BUCKET_META: readonly { key: PlanBucket; label: string; badgeClass: string }[] = [
  { key: 'stop', label: 'Stop', badgeClass: 'badge-danger' },
  { key: 'keep', label: 'Keep', badgeClass: 'badge-strong' },
  { key: 'guardrail', label: 'Guardrails', badgeClass: 'badge-moderate' },
  { key: 'experiment', label: 'Experiments', badgeClass: 'badge-thin' },
];

export function NextYearPlanView({ plan, onInspectCitation, onAnnounce }: NextYearPlanViewProps) {
  const handleDownload = (): void => {
    const md = exportPlanToMarkdown(plan);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'chronicle-ledger-next-year-plan.md';
    a.click();
    URL.revokeObjectURL(url);
    onAnnounce('Downloaded Next-Year Plan as Markdown.');
  };

  return (
    <div className="stack">
      <section className="card">
        <div className="card-header">
          <div>
            <div className="row-actions" style={{ marginBottom: 6 }}>
              <span className={`badge badge-${plan.evidenceStrength}`}>
                {plan.evidenceStrength === 'thin' && <AlertTriangle size={12} aria-hidden="true" />}
                {plan.evidenceStrength.toUpperCase()} evidence
              </span>
              <span className="badge badge-neutral">Revision {plan.generatedFromRevision}</span>
            </div>
            <h2 className="section-title" style={{ margin: 0 }}>
              Realistic Next-Year Plan
            </h2>
            <p className="muted" style={{ margin: '4px 0 0' }}>
              {plan.summary}
            </p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleDownload}>
            <Download size={14} aria-hidden="true" />
            Export Markdown
          </button>
        </div>

        {plan.droppedDueToChallenges.length > 0 && (
          <div className="diff-box">
            <strong>Updated by your challenges:</strong>
            <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              {plan.droppedDueToChallenges.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <div className="grid-2">
        {BUCKET_META.map((bucket) => {
          const items = plan.actions.filter((a) => a.bucket === bucket.key);
          if (items.length === 0) return null;
          return (
            <section key={bucket.key} className="card" aria-label={`${bucket.label} actions`}>
              <div style={{ marginBottom: 10 }}>
                <span className={`badge ${bucket.badgeClass}`}>{bucket.label}</span>
              </div>
              <div className="stack" style={{ gap: 14 }}>
                {items.map((action) => (
                  <div key={action.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
                      <strong style={{ fontSize: '0.98rem' }}>{action.title}</strong>
                      <span className="badge badge-neutral">{action.targetWindow}</span>
                    </div>
                    <p className="muted" style={{ margin: '4px 0 6px', fontSize: '0.88rem' }}>
                      {action.measurableTarget}
                    </p>
                    {action.exploratoryOnly && (
                      <span className="badge badge-thin" style={{ marginBottom: 6 }}>
                        Exploratory only — thin evidence
                      </span>
                    )}
                    {action.citations.length > 0 && (
                      <div className="citation-list" style={{ marginTop: 4 }}>
                        {action.citations.map((cite) => (
                          <button
                            key={cite.recordId}
                            type="button"
                            className="citation-chip"
                            onClick={() => onInspectCitation(cite)}
                          >
                            <FileText size={12} aria-hidden="true" />
                            {cite.date} · {cite.locationRef}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
