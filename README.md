# state-of-ai

**Live target domain:** `state-of-ai.app` (initially hosted on GitHub Pages)

A zero-backend, static dashboard consolidating meaningful statistics on artificial intelligence usage, frontier model scaling, compute infrastructure, capital flows, and open-source research—all fetched from verified public datasets.

## Data Pipeline (Zero Backend)

All figures are pulled from open CSVs and public APIs via [`scripts/fetch-data.mjs`](./scripts/fetch-data.mjs) into compact static JSON snapshots under `public/data/`:

- **Epoch AI**: Notable AI Models (`notable_ai_models.csv`) & World's Largest AI Data Centers (`data_centers.csv`)
- **Our World in Data**: Global GenAI adoption, enterprise AI adoption, California robotaxi passenger distance, US monthly data center construction spend, data center electricity demand share, global private AI investment, NVIDIA quarterly revenue by segment, and annual AI scholarly publications
- **OpenRouter**: Live public LLM pricing & context-window catalog
- **Hugging Face Hub**: Live 30-day top downloaded open models & task breakdown

A GitHub Actions workflow ([`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml)) automatically runs `npm run fetch-data`, rebuilds the static bundle, and publishes to GitHub Pages on every push to `main` and weekly on Mondays at 06:00 UTC. If any upstream source is temporarily unavailable, the script retains the last good snapshot.

## Local Development

```bash
npm install
npm run fetch-data   # Refresh public/data/*.json from live public sources
npm run dev          # Start Vite dev server
```

## Production Build & Hosting

```bash
npm run build        # Outputs static site to dist/
npm run preview      # Preview production bundle locally
```

The Vite config uses relative paths (`base: './'`), so the exact same static `dist/` output works both on GitHub Pages (`https://k1rebel.github.io/state-of-ai/`) and at the root of `https://state-of-ai.app/` (via GitHub Pages custom domain or an external static host).

### Enabling GitHub Pages & Custom Domain (`state-of-ai.app`)

1. In GitHub repo **Settings → Pages**, set **Source** to **GitHub Actions**.
2. Push to `main` (or trigger the **Deploy State of AI to GitHub Pages** workflow manually).
3. When ready to connect `state-of-ai.app`, add `public/CNAME` containing `state-of-ai.app` and point your DNS `A`/`ALIAS` records to GitHub Pages (or deploy `dist/` directly to your external host).

## License

MIT License for dashboard code. Underlying datasets remain governed by their publishers' licenses (primarily CC BY 4.0 and public APIs).
