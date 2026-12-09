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
          <h2 className="section-title">Sources &amp; methodology</h2>
        </div>
        <p className="section-summary">
          Every figure on this dashboard is compiled from publicly accessible datasets published by
          independent research groups and institutions, with full source attribution.
        </p>
      </div>

      <div className="sources-card">
        <div className="methodology-note">
          <div className="method-item">
            <h3>Regular Updates</h3>
            <p>
              All {manifest.sourceCount} public datasets are refreshed regularly so figures reflect
              newly published research, industry surveys, and institutional filings.
            </p>
          </div>
          <div className="method-item">
            <h3>Verifiable Provenance</h3>
            <p>
              Each chart links directly to its originating organization and dataset page. Figures
              were last updated on <strong>{formatDateShort(manifest.generatedAt)}</strong>.
            </p>
          </div>
          <div className="method-item">
            <h3>Open Licensing</h3>
            <p>
              Underlying datasets remain governed by their respective publishers’ licenses
              (primarily CC BY 4.0 and public data portals), with direct attribution on every
              figure.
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
