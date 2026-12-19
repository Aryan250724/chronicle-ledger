import { useState } from 'react';
import type { AnalysisBundle, Citation, Insight, InsightCategory } from '../core/types';
import { InsightCard } from './InsightCard';
import { MonthlyDrainChart } from './MonthlyDrainChart';

interface InsightsViewProps {
  readonly analysis: AnalysisBundle;
  readonly onInspectCitation: (citation: Citation) => void;
  readonly onChallenge: (insight: Insight) => void;
}

export function InsightsView({ analysis, onInspectCitation, onChallenge }: InsightsViewProps) {
  const [filter, setFilter] = useState<'all' | InsightCategory>('all');

  const visible =
    filter === 'all'
      ? analysis.insights
      : analysis.insights.filter((i) => i.category === filter);

  return (
    <div className="stack">
      <MonthlyDrainChart
        metrics={analysis.monthlyMetrics}
        onInspectCitation={onInspectCitation}
      />

      <section aria-labelledby="insights-heading">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 12,
          }}
        >
          <h2 id="insights-heading" className="section-title" style={{ margin: 0 }}>
            Evidence-Backed Insights ({visible.length})
          </h2>
          <div className="row-actions" role="group" aria-label="Filter insights by category">
            {(['all', 'pattern', 'turning_point', 'blind_spot'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                className={`btn btn-sm ${filter === cat ? 'btn-primary' : ''}`}
                aria-pressed={filter === cat}
                onClick={() => setFilter(cat)}
              >
                {cat === 'all'
                  ? 'All'
                  : cat === 'pattern'
                    ? 'Patterns'
                    : cat === 'turning_point'
                      ? 'Turning Points'
                      : 'Blind Spots'}
              </button>
            ))}
          </div>
        </div>

        <div className="stack">
          {visible.length === 0 ? (
            <div className="card">
              <p className="muted" style={{ margin: 0 }}>
                No insights in this category for the current dataset.
              </p>
            </div>
          ) : (
            visible.map((ins) => (
              <InsightCard
                key={ins.id}
                insight={ins}
                onInspectCitation={onInspectCitation}
                onChallenge={onChallenge}
              />
            ))
          )}
        </div>
      </section>
    </div>
  );
}
