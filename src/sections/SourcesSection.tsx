import type { ManifestData } from '../types/data';
import { formatDateShort } from '../utils/format';

interface SourcesSectionProps {
  manifest: ManifestData;
}

export function SourcesSection({ manifest }: SourcesSectionProps) {
  return (
    <section id="sources" className="section">
      <div className="section-header">
        <div>
          <div className="section-kicker">05 · Provenance &amp; Open Data</div>
          <h2 className="section-title">Sources, methodology &amp; raw snapshots</h2>
        </div>
        <p className="section-summary">
          Every figure on this dashboard is compiled automatically from publicly accessible datasets
          into static JSON files—no proprietary scraping, no backend server, and full attribution.
        </p>
      </div>

      <div className="sources-card">
        <div className="methodology-note">
          <div className="method-item">
            <h3>Zero-Backend Refresh</h3>
            <p>
              A scheduled GitHub Actions workflow runs <code>npm run fetch-data</code>, normalizes
              all {manifest.sourceCount} upstream sources into static JSON under{' '}
              <code>public/data/</code>, and republishes the static bundle automatically.
            </p>
          </div>
          <div className="method-item">
            <h3>Verifiable Provenance</h3>
            <p>
              Each chart links directly to its originating organization and dataset page. Last full
              pipeline sync completed on <strong>{formatDateShort(manifest.generatedAt)}</strong>.
            </p>
          </div>
          <div className="method-item">
            <h3>Open Reuse</h3>
            <p>
              Dashboard code is MIT-licensed. Underlying datasets remain subject to their respective
              publishers’ licenses (primarily CC BY 4.0 and public APIs).
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Dataset</th>
                <th>Publisher</th>
                <th>License</th>
                <th>Latest Period</th>
                <th className="num-col">Records</th>
                <th className="num-col">Snapshot</th>
              </tr>
            </thead>
            <tbody>
              {manifest.sources.map((src) => (
                <tr key={src.id}>
                  <td>
                    <a href={src.url} target="_blank" rel="noopener noreferrer">
                      <strong>{src.name}</strong>
                    </a>
                  </td>
                  <td>{src.publisher}</td>
                  <td>
                    <span className="tag">{src.license}</span>
                  </td>
                  <td className="tabular">{src.latestPeriod || '—'}</td>
                  <td className="num-col">{src.records.toLocaleString('en-US')}</td>
                  <td className="num-col">
                    <a href={`./data/${src.outputFile}`} download={src.outputFile}>
                      {src.outputFile} ↓
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
