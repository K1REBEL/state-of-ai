import type { ReactNode } from 'react';

interface ChartCardProps {
  id: string;
  figureNumber: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  sourceLabel: string;
  sourceUrl: string;
  period?: string;
  spanFull?: boolean;
  tall?: boolean;
  controls?: ReactNode;
  children: ReactNode;
}

export function ChartCard({
  id,
  figureNumber,
  eyebrow,
  title,
  subtitle,
  sourceLabel,
  sourceUrl,
  period,
  spanFull = false,
  tall = false,
  controls,
  children,
}: ChartCardProps) {
  return (
    <article id={id} className={`chart-card${spanFull ? ' span-2' : ''}`}>
      <header className="chart-card-head">
        <div className="chart-card-eyebrow-row">
          <span className="chart-card-eyebrow">
            {figureNumber} · {eyebrow}
          </span>
        </div>
        <h3 className="chart-card-title">{title}</h3>
        <p className="chart-card-subtitle">{subtitle}</p>
      </header>

      {controls && <div className="chart-controls">{controls}</div>}

      <div className={`chart-body${tall ? ' chart-body-tall' : ''}`}>{children}</div>

      <footer className="chart-card-foot">
        <span>
          Source:{' '}
          <a
            href={sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="chart-source-link"
          >
            {sourceLabel}
          </a>
        </span>
        {period && (
          <span className="chart-foot-meta">
            <span>Latest: {period}</span>
          </span>
        )}
      </footer>
    </article>
  );
}
