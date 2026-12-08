import { useMemo, useState } from 'react';
import type { EChartsCoreOption } from 'echarts/core';
import { ChartCard } from '../components/ChartCard';
import { EChart } from '../components/EChart';
import type { ThemeMode, UsageData } from '../types/data';
import { baseAxisText, baseTooltip, getChartPalette } from '../utils/chartTheme';
import {
  escapeHtml,
  formatCompactNumber,
  formatContextTokens,
} from '../utils/format';

interface UsageSectionProps {
  usage: UsageData;
  theme: ThemeMode;
}

export function UsageSection({ usage, theme }: UsageSectionProps) {
  const palette = useMemo(() => getChartPalette(theme), [theme]);

  const [adoptionView, setAdoptionView] = useState<'top' | 'gdp'>('top');
  const [regionFilter, setRegionFilter] = useState<string>('All');
  const [orFilter, setOrFilter] = useState<'all' | 'open' | 'closed'>('all');
  const [taxiScale, setTaxiScale] = useState<'value' | 'log'>('value');

  const regions = useMemo(() => {
    const set = new Set(usage.genaiAdoption.countries.map((c) => c.region).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [usage.genaiAdoption.countries]);

  // FIG 01: Global Generative AI Adoption (Top countries bar OR GDP scatter)
  const adoptionOption = useMemo<EChartsCoreOption>(() => {
    if (adoptionView === 'top') {
      const filtered = usage.genaiAdoption.countries
        .filter((c) => regionFilter === 'All' || c.region === regionFilter)
        .slice(0, 15)
        .reverse();

      return {
        animationDuration: 450,
        grid: { left: 136, right: 44, top: 14, bottom: 26 },
        tooltip: {
          ...baseTooltip(palette),
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          formatter: (params: unknown) => {
            const arr = Array.isArray(params) ? params : [params];
            const item = arr[0] as { dataIndex?: number };
            const row = filtered[item?.dataIndex ?? 0];
            if (!row) return '';
            return [
              `<strong>${escapeHtml(row.country)}</strong> <span style="opacity:.65">(${escapeHtml(row.region)})</span>`,
              `Working-age GenAI use: <strong>${row.share.toFixed(1)}%</strong>`,
              row.gdpPerCapita
                ? `GDP per capita (PPP): <strong>$${row.gdpPerCapita.toLocaleString('en-US')}</strong>`
                : '',
            ]
              .filter(Boolean)
              .join('<br/>');
          },
        },
        xAxis: {
          type: 'value',
          max: (val: { max: number }) => Math.min(100, Math.ceil((val.max + 6) / 20) * 20),
          axisLabel: { ...baseAxisText(palette), formatter: '{value}%', hideOverlap: true },
          splitLine: { lineStyle: { color: palette.gridLine } },
        },
        yAxis: {
          type: 'category',
          data: filtered.map((c) => c.country),
          axisLine: { lineStyle: { color: palette.axisLine } },
          axisTick: { show: false },
          axisLabel: {
            color: palette.inkSecondary,
            fontFamily: "'Inter', sans-serif",
            fontSize: 11.5,
            width: 124,
            overflow: 'truncate',
          },
        },
        series: [
          {
            type: 'bar',
            data: filtered.map((c) => c.share),
            barMaxWidth: 15,
            itemStyle: {
              color: palette.teal,
              borderRadius: [0, 3, 3, 0],
            },
            label: {
              show: true,
              position: 'right',
              formatter: '{c}%',
              color: palette.inkMuted,
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 10.5,
            },
          },
        ],
      };
    }

    // Scatter: Adoption vs GDP per Capita (log x-axis)
    const regionColors: Record<string, string> = {
      Europe: palette.cobalt,
      Asia: palette.teal,
      'North America': palette.vermilion,
      'South America': palette.ochre,
      Africa: palette.sage,
      Oceania: palette.slate,
    };

    const grouped = new Map<string, Array<[number, number, string]>>();
    for (const c of usage.genaiAdoption.countries) {
      if (!c.gdpPerCapita || c.gdpPerCapita <= 0) continue;
      if (regionFilter !== 'All' && c.region !== regionFilter) continue;
      const list = grouped.get(c.region) || [];
      list.push([c.gdpPerCapita, c.share, c.country]);
      grouped.set(c.region, list);
    }

    return {
      animationDuration: 450,
      grid: { left: 48, right: 20, top: 38, bottom: 42 },
      legend: {
        top: 0,
        left: 0,
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: palette.inkSecondary, fontSize: 11 },
      },
      tooltip: {
        ...baseTooltip(palette),
        trigger: 'item',
        formatter: (param: unknown) => {
          const p = param as { value?: [number, number, string]; seriesName?: string };
          if (!p.value) return '';
          return [
            `<strong>${escapeHtml(p.value[2])}</strong> <span style="opacity:.65">(${escapeHtml(p.seriesName || '')})</span>`,
            `GenAI adoption: <strong>${p.value[1].toFixed(1)}%</strong>`,
            `GDP per capita: <strong>$${p.value[0].toLocaleString('en-US')}</strong>`,
          ].join('<br/>');
        },
      },
      xAxis: {
        type: 'log',
        name: 'GDP per capita (USD, log scale)',
        nameLocation: 'middle',
        nameGap: 26,
        nameTextStyle: { color: palette.inkMuted, fontSize: 11 },
        axisLabel: {
          ...baseAxisText(palette),
          formatter: (v: number) => `$${formatCompactNumber(v)}`,
        },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      yAxis: {
        type: 'value',
        axisLabel: { ...baseAxisText(palette), formatter: '{value}%' },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      series: Array.from(grouped.entries()).map(([reg, pts]) => ({
        name: reg,
        type: 'scatter',
        symbolSize: 8,
        itemStyle: {
          color: regionColors[reg] || palette.slate,
          opacity: 0.82,
        },
        data: pts,
      })),
    };
  }, [adoptionView, regionFilter, usage.genaiAdoption.countries, palette]);

  // FIG 02: Enterprise AI adoption by region
  const enterpriseOption = useMemo<EChartsCoreOption>(() => {
    const order = [
      'All geographies',
      'North America',
      'Europe',
      'Asia-Pacific',
      'Greater China',
      'Developing markets',
    ];
    const years = Array.from(
      new Set(
        Object.values(usage.enterpriseAdoption.byRegion)
          .flat()
          .map((d) => d.year)
      )
    ).sort((a, b) => a - b);

    const colors = [
      palette.ink,
      palette.teal,
      palette.cobalt,
      palette.vermilion,
      palette.ochre,
      palette.sage,
    ];

    return {
      animationDuration: 450,
      grid: { left: 46, right: 20, top: 44, bottom: 28 },
      legend: {
        top: 0,
        left: 0,
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: palette.inkSecondary, fontSize: 11 },
      },
      tooltip: {
        ...baseTooltip(palette),
        trigger: 'axis',
        valueFormatter: (val: unknown) => (val === null || val === undefined ? '—' : `${val}%`),
      },
      xAxis: {
        type: 'category',
        data: years.map(String),
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: baseAxisText(palette),
      },
      yAxis: {
        type: 'value',
        min: 30,
        max: 100,
        axisLabel: { ...baseAxisText(palette), formatter: '{value}%' },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      series: order
        .filter((key) => usage.enterpriseAdoption.byRegion[key])
        .map((key, idx) => {
          const map = new Map(usage.enterpriseAdoption.byRegion[key].map((d) => [d.year, d.share]));
          const isGlobal = key === 'All geographies';
          return {
            name: isGlobal ? 'Global average' : key,
            type: 'line',
            smooth: 0.15,
            symbol: 'circle',
            symbolSize: isGlobal ? 7 : 5,
            lineStyle: {
              width: isGlobal ? 3 : 1.8,
              type: isGlobal ? 'solid' : 'solid',
            },
            itemStyle: { color: colors[idx % colors.length] },
            data: years.map((y) => map.get(y) ?? null),
          };
        }),
    };
  }, [usage.enterpriseAdoption.byRegion, palette]);

  // FIG 03: Live LLM API Market — Price vs Context Length
  const openrouterOption = useMemo<EChartsCoreOption>(() => {
    const models = usage.openrouter.models.filter((m) => {
      if (orFilter === 'open') return m.isOpenWeight;
      if (orFilter === 'closed') return !m.isOpenWeight;
      return true;
    });

    const openPts = models
      .filter((m) => m.isOpenWeight && m.blendedPerM > 0)
      .map((m) => [m.contextLength, m.blendedPerM, m.name, m.promptPerM, m.completionPerM, m.provider]);
    const closedPts = models
      .filter((m) => !m.isOpenWeight && m.blendedPerM > 0)
      .map((m) => [m.contextLength, m.blendedPerM, m.name, m.promptPerM, m.completionPerM, m.provider]);

    const series = [];
    if (orFilter !== 'open') {
      series.push({
        name: 'Proprietary',
        type: 'scatter',
        symbolSize: 7,
        itemStyle: { color: palette.vermilion, opacity: 0.72 },
        data: closedPts,
      });
    }
    if (orFilter !== 'closed') {
      series.push({
        name: 'Open Weight',
        type: 'scatter',
        symbolSize: 7,
        itemStyle: { color: palette.teal, opacity: 0.78 },
        data: openPts,
      });
    }

    return {
      animationDuration: 450,
      grid: { left: 66, right: 20, top: 38, bottom: 42 },
      legend: {
        type: 'scroll',
        top: 0,
        left: 0,
        textStyle: { color: palette.inkSecondary, fontSize: 11 },
      },
      tooltip: {
        ...baseTooltip(palette),
        trigger: 'item',
        formatter: (param: unknown) => {
          const p = param as {
            value?: [number, number, string, number, number, string];
            seriesName?: string;
          };
          if (!p.value) return '';
          return [
            `<strong>${escapeHtml(p.value[2])}</strong>`,
            `Type: ${escapeHtml(p.seriesName || '')} · Provider: ${escapeHtml(p.value[5])}`,
            `Context window: <strong>${formatContextTokens(p.value[0])} tokens</strong>`,
            `Input: <strong>$${p.value[3].toFixed(2)}</strong> / 1M · Output: <strong>$${p.value[4].toFixed(2)}</strong> / 1M`,
          ].join('<br/>');
        },
      },
      xAxis: {
        type: 'log',
        name: 'Context window (tokens, log)',
        nameLocation: 'middle',
        nameGap: 26,
        nameTextStyle: { color: palette.inkMuted, fontSize: 11 },
        axisLabel: {
          ...baseAxisText(palette),
          hideOverlap: true,
          formatter: (v: number) => formatContextTokens(v),
        },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      yAxis: {
        type: 'log',
        name: 'Blended $/1M tok',
        nameLocation: 'middle',
        nameGap: 44,
        nameTextStyle: { color: palette.inkMuted, fontSize: 11 },
        axisLabel: {
          ...baseAxisText(palette),
          formatter: (v: number) => (v < 1 ? `$${v}` : `$${Math.round(v)}`),
        },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      series,
    };
  }, [usage.openrouter.models, orFilter, palette]);

  // FIG 04: Physical AI — California Robotaxis
  const robotaxiOption = useMemo<EChartsCoreOption>(() => {
    const series = usage.robotaxis.series;
    return {
      animationDuration: 450,
      grid: { left: 58, right: 18, top: 20, bottom: 28 },
      tooltip: {
        ...baseTooltip(palette),
        trigger: 'axis',
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [params];
          const p = arr[0] as { name?: string; value?: number };
          if (!p || p.value === undefined) return '';
          return [
            `<strong>${escapeHtml(p.name || '')}</strong>`,
            `Passenger distance: <strong>${(p.value / 1e6).toFixed(2)}M km</strong>`,
            `<span style="opacity:.7">(${p.value.toLocaleString('en-US')} km)</span>`,
          ].join('<br/>');
        },
      },
      xAxis: {
        type: 'category',
        data: series.map((d) => d.month),
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: {
          ...baseAxisText(palette),
          interval: Math.max(1, Math.floor(series.length / 6)),
        },
      },
      yAxis: {
        type: taxiScale,
        axisLabel: {
          ...baseAxisText(palette),
          formatter: (v: number) => `${formatCompactNumber(v)} km`,
        },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      series: [
        {
          name: 'California robotaxis',
          type: 'line',
          showSymbol: false,
          smooth: 0.2,
          lineStyle: { color: palette.cobalt, width: 2.5 },
          itemStyle: { color: palette.cobalt },
          areaStyle:
            taxiScale === 'value'
              ? {
                  color: theme === 'dark' ? 'rgba(98, 163, 230, 0.16)' : 'rgba(38, 97, 174, 0.12)',
                }
              : undefined,
          data: series.map((d) => d.km),
        },
      ],
    };
  }, [usage.robotaxis.series, taxiScale, palette, theme]);

  return (
    <section id="usage" className="section">
      <div className="section-header">
        <div>
          <div className="section-kicker">01 · Usage &amp; Adoption</div>
          <h2 className="section-title">How widely AI is actually used</h2>
        </div>
        <p className="section-summary">
          Real-world diffusion across working-age populations, enterprise workflows, commercial API
          pricing tiers, and autonomous physical deployments.
        </p>
      </div>

      <div className="chart-grid">
        <ChartCard
          id="fig-genai-adoption"
          figureNumber="FIG 01"
          eyebrow="Global Diffusion"
          title="Generative AI adoption closely tracks national income"
          subtitle={`Estimated share of working-age adults using generative AI across ${usage.genaiAdoption.countryCount} countries.`}
          sourceLabel="Our World in Data / Microsoft AI Economy Institute"
          sourceUrl="https://ourworldindata.org/grapher/estimated-share-people-generative-ai"
          dataFile="usage.json"
          period={usage.genaiAdoption.latestDate}
          controls={
            <>
              <div className="segmented" role="group" aria-label="Adoption chart mode">
                <button
                  id="btn-adoption-top"
                  type="button"
                  className={`seg-btn${adoptionView === 'top' ? ' active' : ''}`}
                  onClick={() => setAdoptionView('top')}
                >
                  Top 15 Countries
                </button>
                <button
                  id="btn-adoption-gdp"
                  type="button"
                  className={`seg-btn${adoptionView === 'gdp' ? ' active' : ''}`}
                  onClick={() => setAdoptionView('gdp')}
                >
                  vs. GDP per Capita
                </button>
              </div>
              <select
                id="select-adoption-region"
                className="control-select"
                aria-label="Filter by world region"
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
              >
                {regions.map((r) => (
                  <option key={r} value={r}>
                    {r === 'All' ? 'All regions' : r}
                  </option>
                ))}
              </select>
            </>
          }
        >
          <EChart
            option={adoptionOption}
            height={340}
            ariaLabel="Global generative AI adoption by country and GDP per capita"
          />
        </ChartCard>

        <ChartCard
          id="fig-enterprise-adoption"
          figureNumber="FIG 02"
          eyebrow="Enterprise"
          title={`Enterprise AI adoption reached ${usage.enterpriseAdoption.globalSharePct ?? '—'}% globally`}
          subtitle="Share of surveyed organizations reporting AI adoption in at least one business function, by region."
          sourceLabel="Our World in Data / McKinsey via Stanford AI Index"
          sourceUrl="https://ourworldindata.org/grapher/share-companies-using-artificial-intelligence"
          dataFile="usage.json"
          period={String(usage.enterpriseAdoption.latestYear)}
        >
          <EChart
            option={enterpriseOption}
            height={340}
            ariaLabel="Enterprise AI adoption by world region from 2021 to 2025"
          />
        </ChartCard>

        <ChartCard
          id="fig-openrouter-pricing"
          figureNumber="FIG 03"
          eyebrow="API Economics"
          title="Open-weight models cluster at the low-cost frontier of live APIs"
          subtitle={`Blended API pricing (3:1 input:output per 1M tokens) vs. context length across ${usage.openrouter.models.length} priced models.`}
          sourceLabel="OpenRouter Public Models API"
          sourceUrl="https://openrouter.ai/models"
          dataFile="usage.json"
          period="Live catalog"
          controls={
            <div className="segmented" role="group" aria-label="Filter API model licensing">
              <button
                id="btn-or-all"
                type="button"
                className={`seg-btn${orFilter === 'all' ? ' active' : ''}`}
                onClick={() => setOrFilter('all')}
              >
                All ({usage.openrouter.models.length})
              </button>
              <button
                id="btn-or-open"
                type="button"
                className={`seg-btn${orFilter === 'open' ? ' active' : ''}`}
                onClick={() => setOrFilter('open')}
              >
                Open Weight
              </button>
              <button
                id="btn-or-closed"
                type="button"
                className={`seg-btn${orFilter === 'closed' ? ' active' : ''}`}
                onClick={() => setOrFilter('closed')}
              >
                Proprietary
              </button>
            </div>
          }
        >
          <EChart
            option={openrouterOption}
            height={320}
            ariaLabel="Scatter plot of live LLM API price versus context window length"
          />
        </ChartCard>

        <ChartCard
          id="fig-robotaxis"
          figureNumber="FIG 04"
          eyebrow="Physical AI"
          title="Autonomous taxis now log millions of passenger kilometers monthly"
          subtitle="Monthly passenger distance traveled in driverless robotaxis reported to the California Public Utilities Commission."
          sourceLabel="Our World in Data / California PUC"
          sourceUrl="https://ourworldindata.org/grapher/passenger-kilometers-traveled-self-driving-taxis"
          dataFile="usage.json"
          period={usage.robotaxis.latestMonth || undefined}
          controls={
            <div className="segmented" role="group" aria-label="Robotaxi chart scale">
              <button
                id="btn-taxi-linear"
                type="button"
                className={`seg-btn${taxiScale === 'value' ? ' active' : ''}`}
                onClick={() => setTaxiScale('value')}
              >
                Linear
              </button>
              <button
                id="btn-taxi-log"
                type="button"
                className={`seg-btn${taxiScale === 'log' ? ' active' : ''}`}
                onClick={() => setTaxiScale('log')}
              >
                Log scale
              </button>
            </div>
          }
        >
          <EChart
            option={robotaxiOption}
            height={320}
            ariaLabel="Monthly distance traveled by California robotaxi passengers"
          />
        </ChartCard>
      </div>
    </section>
  );
}
