import { useState, type ChangeEvent, type DragEvent } from 'react';
import { FilePlus2, Lock, Trash2, Upload } from 'lucide-react';
import { ingestRawSource } from '../core/ingest';
import type { IngestFileResult, NormalizedRecord, PrivacyLevel, SourceDocument, SourceId, SourceKind } from '../core/types';
import { FIXTURE_REGISTRY, type FixtureDefinition } from '../fixtures';

interface IngestPanelProps {
  readonly sources: readonly SourceDocument[];
  readonly records: readonly NormalizedRecord[];
  readonly activeFixtureId: string | null;
  readonly onSelectFixture: (id: FixtureDefinition['id']) => void;
  readonly onAddSources: (results: readonly IngestFileResult[]) => void;
  readonly onRemoveSource: (sourceId: SourceId) => void;
  readonly onSetSourcePrivacy: (sourceId: SourceId, privacy: PrivacyLevel) => void;
  readonly onAnnounce: (msg: string) => void;
}

export function IngestPanel(props: IngestPanelProps) {
  const [dragging, setDragging] = useState(false);
  const [pasteName, setPasteName] = useState('custom_note.md');
  const [pasteKind, setPasteKind] = useState<SourceKind>('journal');
  const [pastePrivacy, setPastePrivacy] = useState<PrivacyLevel>('public');
  const [pasteText, setPasteText] = useState('');
  const [uploadWarnings, setUploadWarnings] = useState<readonly string[]>([]);

  const handleFiles = async (fileList: FileList | null): Promise<void> => {
    if (!fileList || fileList.length === 0) return;
    const results: IngestFileResult[] = [];
    const warnings: string[] = [];

    for (const file of [...fileList]) {
      const text = await file.text();
      const ingested = ingestRawSource({ fileName: file.name, content: text });
      results.push(ingested);
      warnings.push(...ingested.warnings);
    }

    setUploadWarnings(warnings);
    props.onAddSources(results);
    const total = results.reduce((s, r) => s + r.records.length, 0);
    props.onAnnounce(`Ingested ${results.length} file(s), extracting ${total} records.`);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    setDragging(false);
    void handleFiles(e.dataTransfer.files);
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>): void => {
    void handleFiles(e.target.files);
    e.target.value = '';
  };

  const handlePasteSubmit = (e: React.FormEvent): void => {
    e.preventDefault();
    if (!pasteText.trim()) return;
    const ingested = ingestRawSource({
      fileName: pasteName.trim() || 'pasted_note.md',
      content: pasteText,
      defaultPrivacy: pastePrivacy,
      kindHint: pasteKind,
    });
    setUploadWarnings(ingested.warnings);
    props.onAddSources([ingested]);
    setPasteText('');
    props.onAnnounce(`Added "${ingested.source.fileName}" with ${ingested.records.length} record(s).`);
  };

  return (
    <div className="stack">
      <section className="card" aria-labelledby="fixture-heading">
        <h2 id="fixture-heading" className="section-title">Quick-Start Sample Datasets</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Switch between a full 12-month year, a sparse thin-evidence bundle, and a privacy-edge stress test.
        </p>
        <div className="grid-3" style={{ marginTop: 12 }}>
          {FIXTURE_REGISTRY.map((fx) => {
            const active = props.activeFixtureId === fx.id;
            return (
              <div
                key={fx.id}
                className="card"
                style={{
                  padding: 14,
                  borderColor: active ? 'var(--accent-primary)' : undefined,
                  background: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: 4 }}>{fx.label}</div>
                <p className="muted" style={{ fontSize: '0.84rem', margin: '0 0 10px' }}>
                  {fx.description}
                </p>
                <button
                  type="button"
                  className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
                  onClick={() => props.onSelectFixture(fx.id)}
                  aria-pressed={active}
                >
                  {active ? 'Loaded' : `Load ${fx.label}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid-2">
        <section className="card" aria-labelledby="upload-heading">
          <h2 id="upload-heading" className="section-title">Upload Heterogeneous Files</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            Supports <span className="code-inline">.md</span>, <span className="code-inline">.txt</span>,{' '}
            <span className="code-inline">.csv</span>, <span className="code-inline">.ics</span>, and{' '}
            <span className="code-inline">.json</span> (max 5 MB / 10,000 rows per file).
          </p>

          <div
            className={`dropzone ${dragging ? 'active' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
          >
            <Upload size={22} aria-hidden="true" style={{ color: 'var(--accent-primary)' }} />
            <p style={{ margin: '8px 0 10px', fontWeight: 600 }}>Drop files here or browse from disk</p>
            <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
              Choose Files
              <input
                type="file"
                accept=".md,.txt,.csv,.ics,.json"
                multiple
                onChange={handleFileInput}
                className="sr-only"
              />
            </label>
          </div>

          {uploadWarnings.length > 0 && (
            <div className="coverage-banner thin" role="alert" style={{ marginTop: 12 }}>
              <ul>
                {uploadWarnings.map((w, i) => (
                  <li key={`${w}-${i}`}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="card" aria-labelledby="paste-heading">
          <h2 id="paste-heading" className="section-title">Paste Raw Entry</h2>
          <form onSubmit={handlePasteSubmit} className="stack" style={{ gap: 10 }}>
            <div className="grid-3" style={{ gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <div className="field">
                <label htmlFor="paste-filename">Filename</label>
                <input
                  id="paste-filename"
                  className="input"
                  value={pasteName}
                  onChange={(e) => setPasteName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="paste-kind">Kind</label>
                <select
                  id="paste-kind"
                  className="select"
                  value={pasteKind}
                  onChange={(e) => setPasteKind(e.target.value as SourceKind)}
                >
                  <option value="journal">Journal</option>
                  <option value="retrospective">Retrospective</option>
                  <option value="expense_csv">Expense CSV</option>
                  <option value="activity_csv">Activity CSV</option>
                  <option value="calendar">Calendar (.ics)</option>
                  <option value="project_log">Project Log (.json)</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="paste-privacy">Default Privacy</label>
                <select
                  id="paste-privacy"
                  className="select"
                  value={pastePrivacy}
                  onChange={(e) => setPastePrivacy(e.target.value as PrivacyLevel)}
                >
                  <option value="public">Public</option>
                  <option value="private">Private</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="paste-content">Content (use [private]...[/private] or #private to mark sensitive blocks)</label>
              <textarea
                id="paste-content"
                className="textarea"
                placeholder="## 2026-08-14 - Deep Work Win&#10;energy: 5/5&#10;Great focus morning..."
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
              />
            </div>
            <div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={!pasteText.trim()}>
                <FilePlus2 size={15} aria-hidden="true" />
                Ingest Entry
              </button>
            </div>
          </form>
        </section>
      </div>

      <section className="card" aria-labelledby="sources-list-heading">
        <h2 id="sources-list-heading" className="section-title">
          Ingested Sources ({props.sources.length})
        </h2>
        {props.sources.length === 0 ? (
          <p className="muted">No sources ingested yet.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">File</th>
                <th scope="col">Kind</th>
                <th scope="col">Records</th>
                <th scope="col">Private</th>
                <th scope="col">Default Privacy</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {props.sources.map((src) => {
                const srcRecords = props.records.filter((r) => r.sourceId === src.id);
                const privCount = srcRecords.filter((r) => r.privacy === 'private').length;
                return (
                  <tr key={src.id}>
                    <td>
                      <span className="code-inline">{src.fileName}</span>
                    </td>
                    <td>{src.kind}</td>
                    <td>{srcRecords.length}</td>
                    <td>
                      {privCount > 0 ? (
                        <span className="badge badge-private">
                          <Lock size={12} aria-hidden="true" /> {privCount}
                        </span>
                      ) : (
                        '0'
                      )}
                    </td>
                    <td>
                      <select
                        className="select"
                        style={{ width: 'auto', padding: '4px 8px' }}
                        aria-label={`Default privacy for ${src.fileName}`}
                        value={src.defaultPrivacy}
                        onChange={(e) =>
                          props.onSetSourcePrivacy(src.id, e.target.value as PrivacyLevel)
                        }
                      >
                        <option value="public">Public</option>
                        <option value="private">Private</option>
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => props.onRemoveSource(src.id)}
                        aria-label={`Remove ${src.fileName}`}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
