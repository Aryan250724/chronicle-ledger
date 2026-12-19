import { useState } from 'react';
import { Table } from 'lucide-react';
import type { Citation, MonthlyMetric } from '../core/types';

interface MonthlyDrainChartProps {
  readonly metrics: readonly MonthlyMetric[];
  readonly onInspectCitation: (citation: Citation) => void;
}

export function MonthlyDrainChart({ metrics, onInspectCitation }: MonthlyDrainChartProps) {
  const [showTable, setShowTable] = useState(false);

  if (metrics.length === 0) {
    return (
      <div className="card">
        <p className="muted">No monthly metrics available yet. Ingest sources to visualize drain scores.</p>
      </div>
    );
  }

  const chartHeight = 200;
  const barWidth = 44;
  const gap = 16;
  const padLeft = 36;
  const padBottom = 34;
  const chartWidth = Math.max(420, padLeft + metrics.length * (barWidth + gap) + 20);

  return (
    <figure className="card" aria-label="Monthly drain score chart">
      <div className="card-header">
        <div>
          <h3 className="card-title">Monthly Drain Score (0–100)</h3>
          <p className="muted" style={{ margin: '2px 0 0' }}>
            Combines meeting hours, logged energy/sentiment, crunch tags, and late-night spend. Hatched bars denote Thin Evidence (&lt;2 records).
          </p>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setShowTable((prev) => !prev)}
          aria-expanded={showTable}
        >
          <Table size={14} aria-hidden="true" />
          {showTable ? 'Hide Data Table' : 'Show Data Table'}
        </button>
      </div>

      <div className="chart-wrap">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight + padBottom}`}
          width="100%"
          style={{ maxWidth: chartWidth, display: 'block' }}
          role="img"
          aria-label={`Bar chart of monthly drain scores across ${metrics.length} months`}
        >
          <defs>
            <pattern
              id="thin-hatch"
              width="8"
              height="8"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <rect width="8" height="8" fill="#fdf1da" />
              <line x1="0" y1="0" x2="0" y2="8" stroke="#c88c28" strokeWidth="2.5" />
            </pattern>
          </defs>

          {[0, 50, 100].map((tick) => {
            const y = chartHeight - (tick / 100) * (chartHeight - 24) - 8;
            return (
              <g key={tick}>
                <line x1={padLeft} x2={chartWidth - 10} y1={y} y2={y} stroke="#e3ddd0" strokeDasharray={tick === 50 ? '4 4' : undefined} />
                <text x={padLeft - 6} y={y + 4} textAnchor="end" fontSize="11" fill="#5a6370">
                  {tick}
                </text>
              </g>
            );
          })}

          {metrics.map((m, idx) => {
            const x = padLeft + idx * (barWidth + gap) + 6;
            const barHeight = Math.max(4, (m.drainScore / 100) * (chartHeight - 24));
            const y = chartHeight - barHeight - 8;
            const isThin = m.evidenceStrength === 'thin';
            const fill = isThin
              ? 'url(#thin-hatch)'
              : m.drainScore >= 60
                ? '#a62639'
                : m.drainScore >= 40
                  ? '#1b4d78'
                  : '#0f5c49';
            const stroke = isThin ? '#c88c28' : m.challengeAdjusted ? '#181b1f' : 'none';
            const firstCite = m.citations[0];

            return (
              <g
                key={m.month}
                tabIndex={firstCite ? 0 : -1}
                role={firstCite ? 'button' : undefined}
                aria-label={`${m.month}: drain score ${m.drainScore} out of 100, ${m.recordCount} records${isThin ? ', thin evidence' : ''}${m.challengeAdjusted ? ', adjusted by challenge' : ''}`}
                style={{ cursor: firstCite ? 'pointer' : 'default' }}
                onClick={() => firstCite && onInspectCitation(firstCite)}
                onKeyDown={(e) => {
                  if (firstCite && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onInspectCitation(firstCite);
                  }
                }}
              >
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={5}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={m.challengeAdjusted ? 2 : 1.5}
                />
                <text
                  x={x + barWidth / 2}
                  y={y - 5}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="#181b1f"
                >
                  {m.drainScore}
                </text>
                <text
                  x={x + barWidth / 2}
                  y={chartHeight + 14}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#434b56"
                >
                  {m.month.slice(5)}/{m.month.slice(2, 4)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {showTable && (
        <table className="data-table">
          <caption className="sr-only">Monthly drain scores and drivers</caption>
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col">Drain</th>
              <th scope="col">Evidence</th>
              <th scope="col">Meetings (h)</th>
              <th scope="col">Spend</th>
              <th scope="col">Drivers</th>
            </tr>
          </thead>
          <tbody>
            {metrics.map((m) => (
              <tr key={m.month}>
                <td>{m.month}{m.challengeAdjusted ? ' *' : ''}</td>
                <td>{m.drainScore}/100</td>
                <td>
                  <span className={`badge badge-${m.evidenceStrength}`}>
                    {m.evidenceStrength} ({m.recordCount})
                  </span>
                </td>
                <td>{m.meetingHours}</td>
                <td>${m.totalSpend.toFixed(2)}</td>
                <td>{m.drainDrivers.join(', ') || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </figure>
  );
}
