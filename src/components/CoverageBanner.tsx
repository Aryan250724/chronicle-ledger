import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { CoverageAudit } from '../core/types';

interface CoverageBannerProps {
  readonly coverage: CoverageAudit;
  readonly onGoToIngest?: () => void;
}

export function CoverageBanner({ coverage, onGoToIngest }: CoverageBannerProps) {
  const cls = coverage.evidenceStrength;
  const Icon =
    cls === 'thin' ? AlertTriangle : cls === 'strong' ? CheckCircle2 : Info;

  return (
    <section
      className={`coverage-banner ${cls}`}
      aria-label={`Evidence coverage: ${coverage.evidenceStrength}`}
      role={cls === 'thin' ? 'alert' : 'status'}
    >
      <div style={{ flex: 1, minWidth: 260 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
          <Icon size={18} aria-hidden="true" />
          <span>
            {cls === 'thin'
              ? 'Thin Evidence Mode Active'
              : cls === 'strong'
                ? 'Strong Evidence Coverage'
                : 'Moderate Evidence Coverage'}
          </span>
          <span className={`badge badge-${cls}`}>
            {coverage.totalRecords} records · {coverage.distinctMonths.length} months ·{' '}
            {coverage.sourceKinds.length} source kinds
          </span>
        </div>
        <p>{coverage.admissionMessage}</p>
        {coverage.recommendedUploads.length > 0 && (
          <ul>
            {coverage.recommendedUploads.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        )}
      </div>

      {coverage.isThin && onGoToIngest && (
        <button type="button" className="btn btn-sm" onClick={onGoToIngest}>
          Add More Sources
        </button>
      )}
    </section>
  );
}
