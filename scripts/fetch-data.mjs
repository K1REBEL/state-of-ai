#!/usr/bin/env node
/**
 * state-of-ai automated public data pipeline.
 * Fetches open CSVs and public APIs, validates and aggregates them into compact
 * static JSON files under public/data/ for zero-backend static hosting.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '..', 'public', 'data');

const USER_AGENT = 'state-of-ai-dashboard/0.1 (+https://state-of-ai.app)';

const EUROPEAN_COUNTRIES = new Set([
  'United Kingdom', 'France', 'Germany', 'Switzerland', 'Italy', 'Spain',
  'Netherlands', 'Sweden', 'Finland', 'Poland', 'Belgium', 'Austria',
  'Denmark', 'Norway', 'Ireland', 'Czechia', 'Portugal', 'Greece',
  'Romania', 'Hungary', 'Estonia', 'Ukraine', 'Luxembourg', 'Iceland',
  'Multinational (EU)',
]);

/**
 * Full RFC-4180 CSV parser supporting quoted fields, escaped quotes, and multiline cells.
 */
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let i = 0;

  // Strip UTF-8 BOM if present
  if (text.charCodeAt(0) === 0xfeff) i = 1;

  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
        } else {
          inQuotes = false;
          i += 1;
        }
      } else {
        field += ch;
        i += 1;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
        i += 1;
      } else if (ch === ',') {
        row.push(field);
        field = '';
        i += 1;
      } else if (ch === '\r') {
        if (text[i + 1] === '\n') i += 1;
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i += 1;
      } else if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i += 1;
      } else {
        field += ch;
        i += 1;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length === 0) return [];

  const headers = rows[0].map((h) => h.trim());
  const out = [];
  for (let r = 1; r < rows.length; r += 1) {
    const cols = rows[r];
    if (cols.length === 1 && cols[0].trim() === '') continue;
    const obj = {};
    for (let c = 0; c < headers.length; c += 1) {
      obj[headers[c]] = (cols[c] ?? '').trim();
    }
    out.push(obj);
  }
  return out;
}

async function fetchText(url, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/csv, application/json, */*' },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJSON(url, timeoutMs = 20000) {
  const text = await fetchText(url, timeoutMs);
  return JSON.parse(text);
}

async function writeJSON(filename, data) {
  const target = path.join(OUT_DIR, filename);
  await fs.writeFile(target, JSON.stringify(data, null, 2) + '\n', 'utf8');
  return target;
}

async function readExistingJSON(filename) {
  try {
    const raw = await fs.readFile(path.join(OUT_DIR, filename), 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function toNum(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

function cleanConfidenceTag(str) {
  if (!str) return '';
  return str
    .replace(/#[a-zA-Z0-9_-]+/g, '')
    .replace(/\s+,/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractFirstUrl(str) {
  if (!str) return '';
  const match = str.match(/https?:\/\/[^\s,]+/);
  if (!match) return '';
  let url = match[0];
  // Handle directly concatenated URLs like "https://a.com/xhttps://b.com/y"
  const secondProto = url.indexOf('http', 8);
  if (secondProto !== -1) {
    url = url.slice(0, secondProto);
  }
  return url.replace(/[)\].,;]+$/, '');
}

function classifyRegion(countryStr) {
  if (!countryStr) return 'Other';
  const parts = countryStr.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.some((p) => p.includes('United States'))) return 'United States';
  if (parts.some((p) => p === 'China' || p.includes('Hong Kong'))) return 'China';
  if (parts.some((p) => EUROPEAN_COUNTRIES.has(p))) return 'Europe';
  return 'Rest of World';
}

function classifyDomain(domainStr) {
  const d = (domainStr || '').toLowerCase();
  if (d.includes('multimodal')) return 'Multimodal';
  if (d.includes('language')) return 'Language';
  if (d.includes('vision') || d.includes('image') || d.includes('video')) return 'Vision & Video';
  if (d.includes('game')) return 'Games';
  if (d.includes('biology') || d.includes('science') || d.includes('protein') || d.includes('weather')) return 'Science';
  if (d.includes('speech') || d.includes('audio')) return 'Audio';
  return 'Other';
}

function classifyOpenWeight(row) {
  const openCol = (row['Open model weights?'] || '').toLowerCase();
  const acc = (row['Model accessibility'] || '').toLowerCase();
  if (openCol === 'true' || openCol === 'yes' || acc.includes('open weights')) return 'open';
  if (openCol === 'false' || openCol === 'no' || acc.includes('api') || acc.includes('unreleased') || acc.includes('hosted')) return 'closed';
  return 'unknown';
}

function classifyOrgType(catStr) {
  const c = (catStr || '').toLowerCase();
  const hasInd = c.includes('industry');
  const hasAcad = c.includes('academia');
  if (hasInd && hasAcad) return 'collaboration';
  if (hasInd) return 'industry';
  if (hasAcad) return 'academia';
  return 'other';
}

/* ============================================================================
 * 1. MODELS (Epoch AI Notable AI Models)
 * ========================================================================== */
async function buildModelsDataset() {
  const url = 'https://epoch.ai/data/notable_ai_models.csv';
  const csvText = await fetchText(url, 30000);
  const rows = parseCSV(csvText);

  const computePoints = [];
  const yearRegionMap = new Map();
  const yearAccessMap = new Map();
  const recentCandidates = [];

  let latestDate = '';
  let frontierCount = 0;

  for (const r of rows) {
    const name = r['Model'];
    const date = r['Publication date'];
    if (!name || !date || !/^\d{4}/.test(date)) continue;

    const year = Number(date.slice(0, 4));
    if (!Number.isFinite(year) || year < 1950 || year > 2030) continue;
    if (date > latestDate) latestDate = date;

    const flop = toNum(r['Training compute (FLOP)']);
    const params = toNum(r['Parameters']);
    const org = r['Organization'] || 'Unknown';
    const domain = classifyDomain(r['Domain']);
    const region = classifyRegion(r['Country (of organization)']);
    const access = classifyOpenWeight(r);
    const orgType = classifyOrgType(r['Organization categorization']);
    const isFrontier = (r['Frontier model'] || '').toLowerCase() === 'true' ||
      (r['Frontier model'] || '').toLowerCase() === 'yes' ||
      (r['Notability criteria'] || '').toLowerCase().includes('frontier');
    const link = extractFirstUrl(r['Link']);

    if (isFrontier) frontierCount += 1;

    if (flop !== null && flop > 0) {
      computePoints.push({
        name,
        org: org.split(',')[0].trim(),
        date,
        year,
        flop,
        params,
        domain,
        region,
        access,
        orgType,
        frontier: isFrontier,
        link,
      });
    }

    if (year >= 2014) {
      if (!yearRegionMap.has(year)) {
        yearRegionMap.set(year, { year, 'United States': 0, China: 0, Europe: 0, 'Rest of World': 0 });
      }
      const yrObj = yearRegionMap.get(year);
      if (yrObj[region] !== undefined) yrObj[region] += 1;
      else yrObj['Rest of World'] += 1;
    }

    if (year >= 2016) {
      if (!yearAccessMap.has(year)) {
        yearAccessMap.set(year, { year, open: 0, closed: 0, unknown: 0, industry: 0, academia: 0, collaboration: 0 });
      }
      const yaObj = yearAccessMap.get(year);
      yaObj[access] += 1;
      if (yaObj[orgType] !== undefined) yaObj[orgType] += 1;
    }

    if (year >= 2025) {
      recentCandidates.push({
        name,
        org: org.split(',')[0].trim(),
        date,
        domain,
        region,
        access,
        flop,
        params,
        frontier: isFrontier,
        link,
      });
    }
  }

  // Compute frontier envelope points (cumulative max FLOP per year from 2012+)
  const maxByYear = new Map();
  for (const pt of computePoints) {
    if (pt.year < 2010) continue;
    const prev = maxByYear.get(pt.year);
    if (!prev || pt.flop > prev.flop) {
      maxByYear.set(pt.year, pt);
    }
  }
  const frontierEnvelope = [];
  let runningMax = 0;
  for (const year of [...maxByYear.keys()].sort((a, b) => a - b)) {
    const pt = maxByYear.get(year);
    if (pt.flop >= runningMax) {
      runningMax = pt.flop;
      frontierEnvelope.push({ year, date: pt.date, name: pt.name, flop: pt.flop });
    }
  }

  recentCandidates.sort((a, b) => b.date.localeCompare(a.date));
  const recentModels = recentCandidates.slice(0, 14);

  // Recent open-weights share (last 2 complete/current years with known access)
  const latestYears = [...yearAccessMap.keys()].sort((a, b) => b - a).slice(0, 2);
  let openRecent = 0;
  let knownRecent = 0;
  for (const y of latestYears) {
    const e = yearAccessMap.get(y);
    openRecent += e.open;
    knownRecent += e.open + e.closed;
  }

  return {
    data: {
      totalModels: rows.length,
      modelsWithCompute: computePoints.length,
      frontierCount,
      latestDate,
      recentOpenWeightSharePct: knownRecent > 0 ? Math.round((openRecent / knownRecent) * 1000) / 10 : null,
      computePoints: computePoints.sort((a, b) => a.date.localeCompare(b.date)),
      frontierEnvelope,
      byYearRegion: [...yearRegionMap.values()].sort((a, b) => a.year - b.year),
      byYearAccess: [...yearAccessMap.values()].sort((a, b) => a.year - b.year),
      recentModels,
    },
    meta: {
      id: 'epoch-notable-models',
      name: 'Epoch AI — Notable AI Models',
      publisher: 'Epoch AI',
      url: 'https://epoch.ai/data/ai-models',
      rawUrl: url,
      license: 'CC BY 4.0',
      records: rows.length,
      latestPeriod: latestDate,
      outputFile: 'models.json',
    },
  };
}

/* ============================================================================
 * 2. USAGE (OWID GenAI Adoption, Enterprise Adoption, Robotaxis, OpenRouter)
 * ========================================================================== */
async function buildUsageDataset() {
  const [genaiCsv, entCsv, taxiCsv, openrouterJson] = await Promise.all([
    fetchText('https://ourworldindata.org/grapher/estimated-share-people-generative-ai.csv'),
    fetchText('https://ourworldindata.org/grapher/share-companies-using-artificial-intelligence.csv'),
    fetchText('https://ourworldindata.org/grapher/passenger-kilometers-traveled-self-driving-taxis.csv'),
    fetchJSON('https://openrouter.ai/api/v1/models'),
  ]);

  // 2a. Country GenAI adoption (latest snapshot per country)
  const genaiRows = parseCSV(genaiCsv);
  const latestByCountry = new Map();
  let genaiLatestDate = '';
  for (const r of genaiRows) {
    const share = toNum(r['Estimated share of working-age adults who use generative AI']);
    const day = r['Day'];
    if (share === null || !day) continue;
    if (day > genaiLatestDate) genaiLatestDate = day;
    const prev = latestByCountry.get(r['Entity']);
    if (!prev || day > prev.date) {
      latestByCountry.set(r['Entity'], {
        country: r['Entity'],
        code: r['Code'],
        date: day,
        share: Math.round(share * 10) / 10,
        gdpPerCapita: toNum(r['GDP per capita']) ? Math.round(toNum(r['GDP per capita'])) : null,
        region: r['World region according to OWID'] || 'Other',
      });
    }
  }
  const genaiCountries = [...latestByCountry.values()].sort((a, b) => b.share - a.share);
  const genaiMedian = median(genaiCountries.map((c) => c.share));

  // 2b. Enterprise adoption
  const entRows = parseCSV(entCsv);
  const entByRegion = {};
  let entLatestYear = 0;
  let entGlobalLatest = null;
  for (const r of entRows) {
    const entity = r['Entity'];
    const year = toNum(r['Year']);
    const val = toNum(r['Organizations reporting having adopted AI']);
    if (!entity || year === null || val === null) continue;
    if (!entByRegion[entity]) entByRegion[entity] = [];
    entByRegion[entity].push({ year, share: val });
    if (year > entLatestYear) entLatestYear = year;
    if (entity === 'All geographies' && year >= entLatestYear) {
      entGlobalLatest = { year, share: val };
    }
  }
  for (const k of Object.keys(entByRegion)) {
    entByRegion[k].sort((a, b) => a.year - b.year);
  }
  // Ensure entGlobalLatest picks the actual latest year of All geographies
  if (entByRegion['All geographies']?.length) {
    entGlobalLatest = entByRegion['All geographies'][entByRegion['All geographies'].length - 1];
  }

  // 2c. Robotaxis
  const taxiRows = parseCSV(taxiCsv);
  const robotaxis = taxiRows
    .map((r) => ({
      month: r['Month'],
      km: toNum(r['Monthly distance traveled by robotaxi passengers']),
    }))
    .filter((r) => r.month && r.km !== null)
    .sort((a, b) => a.month.localeCompare(b.month));

  // 2d. OpenRouter models catalog
  const orRaw = Array.isArray(openrouterJson?.data) ? openrouterJson.data : [];
  let openWeightCount = 0;
  let proprietaryCount = 0;
  const providerCounts = new Map();
  const promptPrices = [];
  const completionPrices = [];
  const orModels = [];
  let maxContext = 0;

  for (const m of orRaw) {
    const id = m.id || '';
    const provider = id.includes('/') ? id.split('/')[0] : 'other';
    providerCounts.set(provider, (providerCounts.get(provider) || 0) + 1);

    const isOpen = Boolean(m.is_open_weight);
    if (isOpen) openWeightCount += 1;
    else proprietaryCount += 1;

    const ctx = toNum(m.context_length);
    if (ctx && ctx > maxContext) maxContext = ctx;

    const promptTok = toNum(m.pricing?.prompt);
    const completionTok = toNum(m.pricing?.completion);

    // Filter to priced models (> 0 and reasonable < $500 / 1M tokens)
    const promptPerM = promptTok !== null && promptTok >= 0 ? promptTok * 1_000_000 : null;
    const completionPerM = completionTok !== null && completionTok >= 0 ? completionTok * 1_000_000 : null;

    if (promptPerM !== null && promptPerM > 0 && promptPerM < 500) promptPrices.push(promptPerM);
    if (completionPerM !== null && completionPerM > 0 && completionPerM < 500) completionPrices.push(completionPerM);

    if (ctx && ctx >= 4096 && promptPerM !== null && completionPerM !== null && (promptPerM > 0 || completionPerM > 0) && completionPerM < 300) {
      // Standard 3:1 input:output blended price per 1M tokens
      const blendedPerM = Math.round(((promptPerM * 3 + completionPerM) / 4) * 1000) / 1000;
      orModels.push({
        id,
        name: m.name || id,
        provider,
        contextLength: ctx,
        promptPerM: Math.round(promptPerM * 1000) / 1000,
        completionPerM: Math.round(completionPerM * 1000) / 1000,
        blendedPerM,
        isOpenWeight: isOpen,
        modality: m.architecture?.modality || 'text->text',
      });
    }
  }

  const byProvider = [...providerCounts.entries()]
    .map(([provider, count]) => ({ provider, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  return {
    data: {
      genaiAdoption: {
        latestDate: genaiLatestDate,
        countryCount: genaiCountries.length,
        medianSharePct: genaiMedian !== null ? Math.round(genaiMedian * 10) / 10 : null,
        topCountry: genaiCountries[0] || null,
        countries: genaiCountries,
      },
      enterpriseAdoption: {
        latestYear: entGlobalLatest?.year || entLatestYear,
        globalSharePct: entGlobalLatest?.share ?? null,
        byRegion: entByRegion,
      },
      robotaxis: {
        latestMonth: robotaxis.length ? robotaxis[robotaxis.length - 1].month : null,
        latestKm: robotaxis.length ? Math.round(robotaxis[robotaxis.length - 1].km) : null,
        series: robotaxis.map((r) => ({ month: r.month, km: Math.round(r.km) })),
      },
      openrouter: {
        totalModels: orRaw.length,
        openWeightCount,
        proprietaryCount,
        medianInputPricePerM: promptPrices.length ? Math.round(median(promptPrices) * 100) / 100 : null,
        medianOutputPricePerM: completionPrices.length ? Math.round(median(completionPrices) * 100) / 100 : null,
        maxContextLength: maxContext,
        models: orModels,
        byProvider,
      },
    },
    metas: [
      {
        id: 'owid-genai-adoption',
        name: 'Global Generative AI Adoption (Working-Age Adults)',
        publisher: 'Our World in Data / Microsoft AI Economy Institute',
        url: 'https://ourworldindata.org/grapher/estimated-share-people-generative-ai',
        rawUrl: 'https://ourworldindata.org/grapher/estimated-share-people-generative-ai.csv',
        license: 'CC BY 4.0',
        records: genaiCountries.length,
        latestPeriod: genaiLatestDate,
        outputFile: 'usage.json',
      },
      {
        id: 'owid-enterprise-adoption',
        name: 'Organizations Reporting Having Adopted AI',
        publisher: 'Our World in Data / McKinsey via Stanford AI Index',
        url: 'https://ourworldindata.org/grapher/share-companies-using-artificial-intelligence',
        rawUrl: 'https://ourworldindata.org/grapher/share-companies-using-artificial-intelligence.csv',
        license: 'CC BY 4.0',
        records: entRows.length,
        latestPeriod: String(entGlobalLatest?.year || entLatestYear),
        outputFile: 'usage.json',
      },
      {
        id: 'owid-robotaxis',
        name: 'Monthly Distance Traveled by Robotaxi Passengers (California)',
        publisher: 'Our World in Data / California Public Utilities Commission',
        url: 'https://ourworldindata.org/grapher/passenger-kilometers-traveled-self-driving-taxis',
        rawUrl: 'https://ourworldindata.org/grapher/passenger-kilometers-traveled-self-driving-taxis.csv',
        license: 'CC BY 4.0',
        records: robotaxis.length,
        latestPeriod: robotaxis.length ? robotaxis[robotaxis.length - 1].month : '',
        outputFile: 'usage.json',
      },
      {
        id: 'openrouter-models',
        name: 'OpenRouter Public Model Pricing & Context Catalog',
        publisher: 'OpenRouter',
        url: 'https://openrouter.ai/models',
        rawUrl: 'https://openrouter.ai/api/v1/models',
        license: 'Public API',
        records: orRaw.length,
        latestPeriod: new Date().toISOString().slice(0, 10),
        outputFile: 'usage.json',
      },
    ],
  };
}

/* ============================================================================
 * 3. INFRASTRUCTURE & CAPITAL (Epoch Data Centers + OWID Infra/Investment/NVIDIA)
 * ========================================================================== */
async function buildInfrastructureDataset() {
  const [dcCsv, usSpendCsv, elecCsv, investCsv, nvdaCsv] = await Promise.all([
    fetchText('https://epoch.ai/data/data_centers/data_centers.csv'),
    fetchText('https://ourworldindata.org/grapher/monthly-spending-data-center-us.csv'),
    fetchText('https://ourworldindata.org/grapher/data-centers-share-electricity-demand.csv'),
    fetchText('https://ourworldindata.org/grapher/private-investment-in-artificial-intelligence.csv'),
    fetchText('https://ourworldindata.org/grapher/nvidia-quarterly-revenue-segment.csv'),
  ]);

  // 3a. Epoch AI Data Centers
  const dcRows = parseCSV(dcCsv);
  let totalPowerMW = 0;
  let totalH100Eq = 0;
  let totalCapexB = 0;
  const facilities = [];

  for (const r of dcRows) {
    const name = r['Name'];
    const powerMW = toNum(r['Current power (MW)']);
    const h100Eq = toNum(r['Current H100 equivalents']);
    const capexB = toNum(r['Current total capital cost (2025 USD billions)']);
    if (!name) continue;
    if (powerMW !== null && powerMW > 0) totalPowerMW += powerMW;
    if (h100Eq !== null && h100Eq > 0) totalH100Eq += h100Eq;
    if (capexB !== null && capexB > 0) totalCapexB += capexB;

    if (powerMW !== null && powerMW > 0) {
      facilities.push({
        name: cleanConfidenceTag(name),
        owner: cleanConfidenceTag(r['Owner']) || 'Undisclosed',
        country: cleanConfidenceTag(r['Country']) || 'Unknown',
        powerMW: Math.round(powerMW),
        h100Eq: h100Eq !== null ? Math.round(h100Eq) : null,
        capexB: capexB !== null ? Math.round(capexB * 100) / 100 : null,
      });
    }
  }
  facilities.sort((a, b) => b.powerMW - a.powerMW);

  // 3b. US monthly data center construction spend
  const usSpendRows = parseCSV(usSpendCsv);
  const usConstruction = usSpendRows
    .map((r) => ({
      month: r['Month'],
      usdMillions: toNum(r['Data center construction']) !== null
        ? Math.round((toNum(r['Data center construction']) / 1e6) * 10) / 10
        : null,
    }))
    .filter((r) => r.month && r.usdMillions !== null)
    .sort((a, b) => a.month.localeCompare(b.month));

  // 3c. Electricity share
  const elecRows = parseCSV(elecCsv);
  const elecByRegion = {};
  let elecLatestYear = 0;
  for (const r of elecRows) {
    const entity = r['Entity'];
    const year = toNum(r['Year']);
    const share = toNum(r['Share of total electricity demand coming from data centers']);
    if (!entity || year === null || share === null) continue;
    if (!elecByRegion[entity]) elecByRegion[entity] = [];
    elecByRegion[entity].push({ year, share: Math.round(share * 100) / 100 });
    if (year > elecLatestYear) elecLatestYear = year;
  }
  for (const k of Object.keys(elecByRegion)) {
    elecByRegion[k].sort((a, b) => a.year - b.year);
  }

  // 3d. Private investment in AI
  const investRows = parseCSV(investCsv);
  const investByRegion = {};
  let investLatestYear = 0;
  for (const r of investRows) {
    const entity = r['Entity'];
    const year = toNum(r['Year']);
    const usd = toNum(r['Private investment in AI by region']);
    if (!entity || year === null || usd === null) continue;
    if (!investByRegion[entity]) investByRegion[entity] = [];
    investByRegion[entity].push({ year, usdBillions: Math.round((usd / 1e9) * 100) / 100 });
    if (year > investLatestYear) investLatestYear = year;
  }
  for (const k of Object.keys(investByRegion)) {
    investByRegion[k].sort((a, b) => a.year - b.year);
  }
  const worldInvestSeries = investByRegion['World'] || [];
  const latestWorldInvest = worldInvestSeries.length ? worldInvestSeries[worldInvestSeries.length - 1] : null;
  const prevWorldInvest = worldInvestSeries.length > 1 ? worldInvestSeries[worldInvestSeries.length - 2] : null;
  const worldInvestYoYPct =
    latestWorldInvest && prevWorldInvest && prevWorldInvest.usdBillions > 0
      ? Math.round(((latestWorldInvest.usdBillions - prevWorldInvest.usdBillions) / prevWorldInvest.usdBillions) * 1000) / 10
      : null;

  // 3e. NVIDIA quarterly revenue by segment
  const nvdaRows = parseCSV(nvdaCsv);
  const nvdaBySegment = {};
  for (const r of nvdaRows) {
    const entity = r['Entity'];
    const quarter = r['Quarter'];
    // Header uses curly apostrophe in OWID CSV
    const revKey = Object.keys(r).find((k) => k.toLowerCase().includes('revenue'));
    const usd = revKey ? toNum(r[revKey]) : null;
    if (!entity || !quarter || usd === null) continue;
    if (!nvdaBySegment[entity]) nvdaBySegment[entity] = [];
    nvdaBySegment[entity].push({ quarter, usdBillions: Math.round((usd / 1e9) * 100) / 100 });
  }
  for (const k of Object.keys(nvdaBySegment)) {
    nvdaBySegment[k].sort((a, b) => a.quarter.localeCompare(b.quarter));
  }
  const nvdaDcSeries = nvdaBySegment['Data centers and AI'] || [];
  const nvdaLatest = nvdaDcSeries.length ? nvdaDcSeries[nvdaDcSeries.length - 1] : null;

  return {
    data: {
      dataCenters: {
        facilityCount: dcRows.length,
        activeWithPowerCount: facilities.length,
        totalPowerGW: Math.round((totalPowerMW / 1000) * 100) / 100,
        totalH100Millions: Math.round((totalH100Eq / 1e6) * 100) / 100,
        totalCapexBillions: Math.round(totalCapexB * 10) / 10,
        topFacilities: facilities.slice(0, 16),
      },
      usConstruction: {
        latestMonth: usConstruction.length ? usConstruction[usConstruction.length - 1].month : null,
        latestUsdMillions: usConstruction.length ? usConstruction[usConstruction.length - 1].usdMillions : null,
        series: usConstruction,
      },
      electricityShare: {
        latestYear: elecLatestYear,
        byRegion: elecByRegion,
      },
      privateInvestment: {
        latestYear: latestWorldInvest?.year || investLatestYear,
        latestWorldBillions: latestWorldInvest?.usdBillions ?? null,
        worldYoYPct: worldInvestYoYPct,
        byRegion: investByRegion,
      },
      nvidiaRevenue: {
        latestQuarter: nvdaLatest?.quarter || null,
        latestDataCenterBillions: nvdaLatest?.usdBillions ?? null,
        bySegment: nvdaBySegment,
      },
    },
    metas: [
      {
        id: 'epoch-data-centers',
        name: 'Epoch AI — World’s Largest AI Data Centers',
        publisher: 'Epoch AI',
        url: 'https://epoch.ai/data/ai-data-centers',
        rawUrl: 'https://epoch.ai/data/data_centers/data_centers.csv',
        license: 'CC BY 4.0',
        records: dcRows.length,
        latestPeriod: new Date().toISOString().slice(0, 10),
        outputFile: 'infrastructure.json',
      },
      {
        id: 'owid-us-dc-spend',
        name: 'Monthly Spending on Data Center Construction (US)',
        publisher: 'Our World in Data / US Census Bureau',
        url: 'https://ourworldindata.org/grapher/monthly-spending-data-center-us',
        rawUrl: 'https://ourworldindata.org/grapher/monthly-spending-data-center-us.csv',
        license: 'CC BY 4.0',
        records: usConstruction.length,
        latestPeriod: usConstruction.length ? usConstruction[usConstruction.length - 1].month : '',
        outputFile: 'infrastructure.json',
      },
      {
        id: 'owid-dc-electricity',
        name: 'Share of Electricity Demand Used by Data Centers',
        publisher: 'Our World in Data / IEA & Ember',
        url: 'https://ourworldindata.org/grapher/data-centers-share-electricity-demand',
        rawUrl: 'https://ourworldindata.org/grapher/data-centers-share-electricity-demand.csv',
        license: 'CC BY 4.0',
        records: elecRows.length,
        latestPeriod: String(elecLatestYear),
        outputFile: 'infrastructure.json',
      },
      {
        id: 'owid-private-investment',
        name: 'Private Investment in Artificial Intelligence by Region',
        publisher: 'Our World in Data / Quid via Stanford AI Index',
        url: 'https://ourworldindata.org/grapher/private-investment-in-artificial-intelligence',
        rawUrl: 'https://ourworldindata.org/grapher/private-investment-in-artificial-intelligence.csv',
        license: 'CC BY 4.0',
        records: investRows.length,
        latestPeriod: String(latestWorldInvest?.year || investLatestYear),
        outputFile: 'infrastructure.json',
      },
      {
        id: 'owid-nvidia-revenue',
        name: 'NVIDIA Quarterly Revenue by Market Segment',
        publisher: 'Our World in Data / NVIDIA SEC Filings',
        url: 'https://ourworldindata.org/grapher/nvidia-quarterly-revenue-segment',
        rawUrl: 'https://ourworldindata.org/grapher/nvidia-quarterly-revenue-segment.csv',
        license: 'CC BY 4.0',
        records: nvdaRows.length,
        latestPeriod: nvdaLatest?.quarter || '',
        outputFile: 'infrastructure.json',
      },
    ],
  };
}

/* ============================================================================
 * 4. RESEARCH & OPEN SOURCE (OWID Scholarly Publications + Hugging Face Hub)
 * ========================================================================== */
async function buildResearchDataset() {
  const [pubCsv, hfModels] = await Promise.all([
    fetchText('https://ourworldindata.org/grapher/annual-scholarly-publications-on-artificial-intelligence.csv'),
    fetchJSON('https://huggingface.co/api/models?sort=downloads&direction=-1&limit=100'),
  ]);

  // 4a. Scholarly publications
  const pubRows = parseCSV(pubCsv);
  const trackedEntities = [
    'World',
    'China',
    'European Union (CSET)',
    'India',
    'United States',
    'United Kingdom',
  ];
  const pubByRegion = {};
  let pubLatestYear = 0;

  for (const r of pubRows) {
    const entity = r['Entity'];
    if (!trackedEntities.includes(entity)) continue;
    const year = toNum(r['Year']);
    const count = toNum(r['AI scholarly publications - Field: All']);
    if (year === null || count === null) continue;
    const label = entity === 'European Union (CSET)' ? 'European Union' : entity;
    if (!pubByRegion[label]) pubByRegion[label] = [];
    pubByRegion[label].push({ year, count: Math.round(count) });
    if (year > pubLatestYear) pubLatestYear = year;
  }
  for (const k of Object.keys(pubByRegion)) {
    pubByRegion[k].sort((a, b) => a.year - b.year);
  }
  const worldPubs = pubByRegion['World'] || [];
  const latestWorldPubs = worldPubs.length ? worldPubs[worldPubs.length - 1] : null;

  // 4b. Hugging Face top 100 downloaded open models & task breakdown
  const hfArr = Array.isArray(hfModels) ? hfModels : [];
  const topModels = hfArr.slice(0, 16).map((m) => ({
    id: m.id,
    downloads: m.downloads || 0,
    likes: m.likes || 0,
    pipelineTag: m.pipeline_tag || 'other',
    libraryName: m.library_name || null,
    url: `https://huggingface.co/${m.id}`,
  }));

  const taskTotals = new Map();
  let top100DownloadsSum = 0;
  for (const m of hfArr) {
    const dl = m.downloads || 0;
    top100DownloadsSum += dl;
    const tag = m.pipeline_tag || 'unspecified';
    taskTotals.set(tag, (taskTotals.get(tag) || 0) + dl);
  }
  const byTask = [...taskTotals.entries()]
    .map(([task, downloads]) => ({ task, downloads }))
    .sort((a, b) => b.downloads - a.downloads)
    .slice(0, 10);

  return {
    data: {
      publications: {
        latestYear: latestWorldPubs?.year || pubLatestYear,
        latestWorldCount: latestWorldPubs?.count ?? null,
        byRegion: pubByRegion,
      },
      huggingface: {
        top100MonthlyDownloads: top100DownloadsSum,
        topModels,
        byTask,
      },
    },
    metas: [
      {
        id: 'owid-ai-publications',
        name: 'Annual Scholarly Publications on Artificial Intelligence',
        publisher: 'Our World in Data / Georgetown CSET',
        url: 'https://ourworldindata.org/grapher/annual-scholarly-publications-on-artificial-intelligence',
        rawUrl: 'https://ourworldindata.org/grapher/annual-scholarly-publications-on-artificial-intelligence.csv',
        license: 'CC BY 4.0',
        records: pubRows.length,
        latestPeriod: String(latestWorldPubs?.year || pubLatestYear),
        outputFile: 'research.json',
      },
      {
        id: 'huggingface-hub-top',
        name: 'Hugging Face Hub — Top Downloaded Open Models (30-Day)',
        publisher: 'Hugging Face',
        url: 'https://huggingface.co/models?sort=downloads',
        rawUrl: 'https://huggingface.co/api/models?sort=downloads&direction=-1&limit=100',
        license: 'Public API',
        records: hfArr.length,
        latestPeriod: new Date().toISOString().slice(0, 10),
        outputFile: 'research.json',
      },
    ],
  };
}

async function runStep(label, filename, builder) {
  try {
    console.log(`Fetching ${label}...`);
    const result = await builder();
    await writeJSON(filename, result.data);
    console.log(`  ✓ Wrote public/data/${filename}`);
    return result;
  } catch (err) {
    console.warn(`  ! Failed to refresh ${label}: ${err.message}`);
    const existing = await readExistingJSON(filename);
    if (existing) {
      console.warn(`  → Keeping existing snapshot public/data/${filename}`);
      return { data: existing, meta: null, metas: [] };
    }
    throw err;
  }
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const generatedAt = new Date().toISOString();

  const [modelsRes, usageRes, infraRes, researchRes] = await Promise.all([
    runStep('Models (Epoch AI)', 'models.json', buildModelsDataset),
    runStep('Usage & Adoption (OWID + OpenRouter)', 'usage.json', buildUsageDataset),
    runStep('Infrastructure & Capital (Epoch AI + OWID)', 'infrastructure.json', buildInfrastructureDataset),
    runStep('Research & Open Source (OWID + Hugging Face)', 'research.json', buildResearchDataset),
  ]);

  const sources = [
    ...(modelsRes.meta ? [modelsRes.meta] : []),
    ...(usageRes.metas || []),
    ...(infraRes.metas || []),
    ...(researchRes.metas || []),
  ];

  const manifest = {
    generatedAt,
    domain: 'state-of-ai.app',
    repository: 'https://github.com/K1REBEL/state-of-ai',
    sourceCount: sources.length,
    kpis: {
      notableModels: {
        value: modelsRes.data.totalModels,
        sublabel: `${modelsRes.data.recentOpenWeightSharePct ?? '—'}% open-weight (recent)`,
        period: modelsRes.data.latestDate,
      },
      genaiAdoption: {
        medianPct: usageRes.data.genaiAdoption.medianSharePct,
        topCountry: usageRes.data.genaiAdoption.topCountry,
        countryCount: usageRes.data.genaiAdoption.countryCount,
        period: usageRes.data.genaiAdoption.latestDate,
      },
      enterpriseAdoption: {
        sharePct: usageRes.data.enterpriseAdoption.globalSharePct,
        period: String(usageRes.data.enterpriseAdoption.latestYear),
      },
      privateInvestment: {
        worldBillions: infraRes.data.privateInvestment.latestWorldBillions,
        yoyPct: infraRes.data.privateInvestment.worldYoYPct,
        period: String(infraRes.data.privateInvestment.latestYear),
      },
      dataCenterPower: {
        totalGW: infraRes.data.dataCenters.totalPowerGW,
        facilityCount: infraRes.data.dataCenters.activeWithPowerCount,
        totalCapexBillions: infraRes.data.dataCenters.totalCapexBillions,
      },
      liveApiModels: {
        totalModels: usageRes.data.openrouter.totalModels,
        medianOutputPricePerM: usageRes.data.openrouter.medianOutputPricePerM,
        openWeightCount: usageRes.data.openrouter.openWeightCount,
      },
    },
    sources,
  };

  await writeJSON('manifest.json', manifest);
  console.log(`\n✓ Built manifest.json (${sources.length} live public sources) at ${generatedAt}`);
}

main().catch((err) => {
  console.error('Data pipeline failed:', err);
  process.exit(1);
});
