import type { ThemeMode } from '../types/data';

interface HeaderProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  activeSection: string;
}

const NAV_ITEMS = [
  { id: 'usage', label: 'Usage' },
  { id: 'models', label: 'Models & Compute' },
  { id: 'infrastructure', label: 'Infrastructure' },
  { id: 'research', label: 'Research & Open' },
  { id: 'sources', label: 'Sources' },
];

export function Header({ theme, onToggleTheme, activeSection }: HeaderProps) {
  return (
    <header className="masthead">
      <div className="container masthead-inner">
        <a href="#top" className="brand" id="nav-brand">
          <span className="brand-wordmark">state-of-ai</span>
          <span className="brand-domain">state-of-ai.app</span>
        </a>

        <nav className="nav-links" aria-label="Dashboard sections">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              id={`nav-link-${item.id}`}
              href={`#${item.id}`}
              className={`nav-link${activeSection === item.id ? ' active' : ''}`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="masthead-actions">
          <button
            id="theme-toggle-btn"
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>
            <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>

          <a
            id="github-repo-link"
            href="https://github.com/K1REBEL/state-of-ai"
            target="_blank"
            rel="noopener noreferrer"
            className="icon-btn"
          >
            <span>GitHub</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </header>
  );
}
