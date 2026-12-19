import { useState } from 'react';
import { Check, Copy, Download, Printer, ShieldAlert, ShieldCheck } from 'lucide-react';
import { serializeSafeCsv } from '../core/export/csvSafe';
import { exportStoryToMarkdown } from '../core/export/markdown';
import type { ShareableStory } from '../core/types';

interface ShareableStoryViewProps {
  readonly story: ShareableStory;
  readonly onAnnounce: (msg: string) => void;
}

export function ShareableStoryView({ story, onAnnounce }: ShareableStoryViewProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyMarkdown = async (): Promise<void> => {
    if (!story.exportAllowed) return;
    try {
      const md = exportStoryToMarkdown(story);
      await navigator.clipboard.writeText(md);
      setCopied(true);
      onAnnounce('Copied privacy-verified story as Markdown.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onAnnounce('Could not access clipboard. Use Download Markdown instead.');
    }
  };

  const handleDownloadMarkdown = (): void => {
    if (!story.exportAllowed) return;
    const md = exportStoryToMarkdown(story);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'chronicle-ledger-shareable-story.md';
    a.click();
    URL.revokeObjectURL(url);
    onAnnounce('Downloaded Shareable Story Markdown.');
  };

  const handleDownloadSafeCsv = (): void => {
    if (!story.exportAllowed) return;
    const csv = serializeSafeCsv(
      ['month', 'public_record_count', 'drain_score', 'meeting_hours', 'spend_usd', 'evidence_strength', 'drivers'],
      story.projection.publicMonthlyMetrics.map((m) => [
        m.month,
        m.recordCount,
        m.drainScore,
        m.meetingHours,
        m.totalSpend.toFixed(2),
        m.evidenceStrength,
        m.drainDrivers.join('; '),
      ]),
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'chronicle-ledger-public-summary.csv';
    a.click();
    URL.revokeObjectURL(url);
    onAnnounce('Downloaded formula-safe public CSV summary.');
  };

  return (
    <div className="stack">
      <section className="card no-print">
        <div className="card-header">
          <div>
            <div className="row-actions" style={{ marginBottom: 6 }}>
              {story.exportAllowed ? (
                <span className="badge badge-strong">
                  <ShieldCheck size={13} aria-hidden="true" />
                  RedactionGate Verified — Public Only
                </span>
              ) : (
                <span className="badge badge-danger">
                  <ShieldAlert size={13} aria-hidden="true" />
                  Export Blocked — Leak Check Failed
                </span>
              )}
              <span className={`badge badge-${story.projection.evidenceStrength}`}>
                {story.projection.evidenceStrength.toUpperCase()} evidence
              </span>
            </div>
            <h2 className="section-title" style={{ margin: 0 }}>
              Shareable Year-in-Review Story
            </h2>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              Built strictly from an allowlisted public projection. Private items are physically excluded before aggregation and never hinted at in copy or exports.
            </p>
          </div>

          <div className="row-actions">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => void handleCopyMarkdown()}
              disabled={!story.exportAllowed}
            >
              {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy MD'}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleDownloadMarkdown}
              disabled={!story.exportAllowed}
            >
              <Download size={14} aria-hidden="true" />
              Export Story (.md)
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={handleDownloadSafeCsv}
              disabled={!story.exportAllowed}
            >
              <Download size={14} aria-hidden="true" />
              Public CSV
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => window.print()}
              disabled={!story.exportAllowed}
            >
              <Printer size={14} aria-hidden="true" />
              Print
            </button>
          </div>
        </div>

        {!story.exportAllowed && (
          <div className="coverage-banner thin" role="alert">
            <div>
              <strong>Export blocked by post-generation leak scanner.</strong>
              <ul>
                {story.leakCheck.violations.map((v, idx) => (
                  <li key={`${v.rule}-${idx}`}>{v.detail}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>

      <article className="story-paper" aria-label="Shareable story preview">
        <div className="row-actions" style={{ marginBottom: 10 }}>
          <span className="badge badge-neutral">
            {story.projection.publicRecordCount} public entries
          </span>
          <span className="badge badge-neutral">
            {story.projection.publicMonths.length} months
          </span>
        </div>
        <h2>{story.headline}</h2>
        <p className="muted">{story.projection.admissionMessage}</p>

        {story.chapters.map((chapter) => (
          <section key={chapter.title} className="story-chapter">
            <h3>{chapter.title}</h3>
            <p style={{ margin: '0 0 8px' }}>{chapter.body}</p>
            {chapter.citationLabels.length > 0 && (
              <p className="muted" style={{ fontSize: '0.8rem', margin: 0 }}>
                Sources: {chapter.citationLabels.join(' · ')}
              </p>
            )}
          </section>
        ))}

        {story.projection.publicPlanSummary.length > 0 && (
          <section className="story-chapter">
            <h3>Looking Ahead</h3>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {story.projection.publicPlanSummary.map((item) => (
                <li key={`${item.bucket}-${item.title}`} style={{ marginBottom: 4 }}>
                  <strong>[{item.bucket.toUpperCase()}]</strong> {item.title}{' '}
                  <span className="muted">({item.targetWindow}{item.exploratoryOnly ? ', exploratory' : ''})</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </div>
  );
}
