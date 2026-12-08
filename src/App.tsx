import { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { KpiStrip } from './components/KpiStrip';
import { useDashboardData } from './hooks/useDashboardData';
import { InfraSection } from './sections/InfraSection';
import { ModelsSection } from './sections/ModelsSection';
import { ResearchSection } from './sections/ResearchSection';
import { SourcesSection } from './sections/SourcesSection';
import { UsageSection } from './sections/UsageSection';
import type { ThemeMode } from './types/data';
import { formatDateShort } from './utils/format';

function getInitialTheme(): ThemeMode {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'dark' || attr === 'light') return attr;
  }
  return 'light';
}

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [activeSection, setActiveSection] = useState<string>('usage');
  const { data, loading, error } = useDashboardData();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('state-of-ai-theme', theme);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [theme]);

  useEffect(() => {
    if (!data) return;
    const sectionIds = ['usage', 'models', 'infrastructure', 'research', 'sources'];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
            break;
          }
        }
      },
      { rootMargin: '-18% 0px -65% 0px', threshold: 0 }
    );

    for (const id of sectionIds) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [data]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <>
      <Header theme={theme} onToggleTheme={toggleTheme} activeSection={activeSection} />

      <main id="top" className="container">
        <section className="hero" aria-label="Introduction">
          <div className="hero-top-rule">
            <div className="hero-meta-group">
              <span>Open Public Data Index</span>
              <span className="hero-meta-sep" aria-hidden="true">/</span>
              <span>
                {data ? `${data.manifest.sourceCount} Verified Sources` : 'Loading public sources'}
              </span>
              <span className="hero-meta-sep" aria-hidden="true">/</span>
              <span>100% Static · Zero Backend</span>
            </div>
            <div>
              {data ? `Last synced: ${formatDateShort(data.manifest.generatedAt)}` : 'Syncing snapshot…'}
            </div>
          </div>

          <div className="hero-grid">
            <h1 className="hero-title">
              The State of AI, <em>measured in open data.</em>
            </h1>
            <p className="hero-deck">
              A clear, continuously refreshed dashboard consolidating public statistics on AI
              adoption, frontier model scaling, compute infrastructure, capital flows, and
              open-source research.
            </p>
          </div>
        </section>

        {loading && (
          <div aria-busy="true" aria-label="Loading datasets">
            <div className="skeleton-grid">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="skeleton-box" />
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="state-screen" role="alert">
            <h2 className="state-title">Unable to load dashboard datasets</h2>
            <p className="state-text">{error}</p>
            <p className="state-text">
              If running locally, execute <code>npm run fetch-data</code> to populate{' '}
              <code>public/data/</code>.
            </p>
          </div>
        )}

        {data && (
          <>
            <KpiStrip kpis={data.manifest.kpis} />
            <UsageSection usage={data.usage} theme={theme} />
            <ModelsSection models={data.models} theme={theme} />
            <InfraSection infrastructure={data.infrastructure} theme={theme} />
            <ResearchSection research={data.research} theme={theme} />
            <SourcesSection manifest={data.manifest} />
          </>
        )}
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            <strong>state-of-ai.app</strong> — Open statistics on artificial intelligence usage and
            development.
          </div>
          <div className="footer-links">
            <a href="#sources">Data Sources</a>
            <a href="./data/manifest.json" download="manifest.json">
              Manifest JSON
            </a>
            <a
              href="https://github.com/K1REBEL/state-of-ai"
              target="_blank"
              rel="noopener noreferrer"
            >
              Source on GitHub ↗
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}

export default App;
