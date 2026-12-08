import { useMemo, useState } from 'react';
import type { EChartsCoreOption } from 'echarts/core';
import { ChartCard } from '../components/ChartCard';
import { EChart } from '../components/EChart';
import type { ModelsData, ThemeMode } from '../types/data';
import { baseAxisText, baseTooltip, getChartPalette } from '../utils/chartTheme';
import { escapeHtml, formatFlop, formatParams } from '../utils/format';

interface ModelsSectionProps {
  models: ModelsData;
  theme: ThemeMode;
}

export function ModelsSection({ models, theme }: ModelsSectionProps) {
  const palette = useMemo(() => getChartPalette(theme), [theme]);

  const [era, setEra] = useState<'all' | '2012' | '2020'>('2012');
  const [colorBy, setColorBy] = useState<'domain' | 'access' | 'region'>('domain');
  const [splitView, setSplitView] = useState<'access' | 'org'>('access');

  // FIG 05: Training Compute Trajectory (Epoch AI)
  const computeOption = useMemo<EChartsCoreOption>(() => {
    const minYear = era === 'all' ? 1950 : Number(era);
    const pts = models.computePoints.filter((p) => p.year >= minYear && p.flop > 0);

    const domainColors: Record<string, string> = {
      Language: palette.teal,
      Multimodal: palette.vermilion,
      'Vision & Video': palette.cobalt,
      Games: palette.ochre,
      Science: palette.sage,
      Audio: palette.slate,
      Other: palette.inkMuted,
    };

    const accessColors: Record<string, string> = {
      'Open weights': palette.teal,
      'Closed / API': palette.vermilion,
      Unknown: palette.slate,
    };

    const regionColors: Record<string, string> = {
      'United States': palette.cobalt,
      China: palette.vermilion,
      Europe: palette.teal,
      'Rest of World': palette.ochre,
    };

    const groups = new Map<string, Array<[string, number, string, string, number | null, string]>>();

    for (const pt of pts) {
      let key: string;
      if (colorBy === 'domain') {
        key = pt.domain;
      } else if (colorBy === 'access') {
        key = pt.access === 'open' ? 'Open weights' : pt.access === 'closed' ? 'Closed / API' : 'Unknown';
      } else {
        key = pt.region;
      }
      const arr = groups.get(key) || [];
      arr.push([pt.date, pt.flop, pt.name, pt.org, pt.params, pt.region]);
      groups.set(key, arr);
    }

    const colorLookup =
      colorBy === 'domain' ? domainColors : colorBy === 'access' ? accessColors : regionColors;

    const scatterSeries = Array.from(groups.entries()).map(([groupName, data]) => ({
      name: groupName,
      type: 'scatter' as const,
      symbolSize: era === '2020' ? 8 : 6.5,
      itemStyle: {
        color: colorLookup[groupName] || palette.slate,
        opacity: 0.78,
      },
      data,
    }));

    const frontierPts = models.frontierEnvelope
      .filter((f) => f.year >= minYear)
      .map((f) => [f.date, f.flop, f.name]);

    const series: unknown[] = [...scatterSeries];
    if (frontierPts.length > 1) {
      series.push({
        name: 'Frontier envelope',
        type: 'line',
        symbol: 'none',
        smooth: false,
        lineStyle: {
          color: palette.ink,
          width: 1.8,
          type: 'dashed',
          opacity: 0.65,
        },
        data: frontierPts,
        tooltip: { show: false },
      });
    }

    return {
      animationDuration: 500,
      grid: { left: 74, right: 24, top: 44, bottom: 34 },
      legend: {
        type: 'scroll',
        top: 0,
        left: 0,
        textStyle: { color: palette.inkSecondary, fontSize: 11 },
        pageTextStyle: { color: palette.inkMuted, fontSize: 11 },
      },
      tooltip: {
        ...baseTooltip(palette),
        trigger: 'item',
        formatter: (param: unknown) => {
          const p = param as {
            value?: [string, number, string, string, number | null, string];
            seriesName?: string;
          };
          if (!p.value || p.value.length < 4) return '';
          const [date, flop, name, org, params, region] = p.value;
          return [
            `<strong>${escapeHtml(name)}</strong>`,
            `${escapeHtml(org)} · ${escapeHtml(region)}`,
            `Published: <strong>${escapeHtml(date)}</strong>`,
            `Compute: <strong>${formatFlop(flop)}</strong>`,
            params ? `Parameters: <strong>${formatParams(params)}</strong>` : '',
          ]
            .filter(Boolean)
            .join('<br/>');
        },
      },
      xAxis: {
        type: 'time',
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: { ...baseAxisText(palette), hideOverlap: true },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      yAxis: {
        type: 'log',
        name: 'Training compute (FLOP)',
        nameLocation: 'middle',
        nameGap: 52,
        nameTextStyle: { color: palette.inkMuted, fontSize: 11 },
        axisLabel: {
          ...baseAxisText(palette),
          formatter: (v: number) => {
            if (v <= 0) return '';
            const exp = Math.round(Math.log10(v));
            return `10^${exp}`;
          },
        },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      series,
    };
  }, [models.computePoints, models.frontierEnvelope, era, colorBy, palette]);

  // FIG 06: Notable models by region per year
  const regionOption = useMemo<EChartsCoreOption>(() => {
    const rows = models.byYearRegion;
    return {
      animationDuration: 450,
      grid: { left: 42, right: 16, top: 40, bottom: 28 },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: palette.inkSecondary, fontSize: 11 },
      },
      tooltip: {
        ...baseTooltip(palette),
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
      },
      xAxis: {
        type: 'category',
        data: rows.map((r) => String(r.year)),
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: baseAxisText(palette),
      },
      yAxis: {
        type: 'value',
        axisLabel: baseAxisText(palette),
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      series: [
        {
          name: 'United States',
          type: 'bar',
          stack: 'region',
          itemStyle: { color: palette.cobalt },
          data: rows.map((r) => r['United States']),
        },
        {
          name: 'China',
          type: 'bar',
          stack: 'region',
          itemStyle: { color: palette.vermilion },
          data: rows.map((r) => r.China),
        },
        {
          name: 'Europe',
          type: 'bar',
          stack: 'region',
          itemStyle: { color: palette.teal },
          data: rows.map((r) => r.Europe),
        },
        {
          name: 'Rest of World',
          type: 'bar',
          stack: 'region',
          itemStyle: { color: palette.ochre },
          data: rows.map((r) => r['Rest of World']),
        },
      ],
    };
  }, [models.byYearRegion, palette]);

  // FIG 07: Open vs Closed OR Industry vs Academia
  const accessOption = useMemo<EChartsCoreOption>(() => {
    const rows = models.byYearAccess;
    const isAccess = splitView === 'access';

    return {
      animationDuration: 450,
      grid: { left: 42, right: 16, top: 40, bottom: 28 },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: palette.inkSecondary, fontSize: 11 },
      },
      tooltip: {
        ...baseTooltip(palette),
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
      },
      xAxis: {
        type: 'category',
        data: rows.map((r) => String(r.year)),
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: baseAxisText(palette),
      },
      yAxis: {
        type: 'value',
        axisLabel: baseAxisText(palette),
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      series: isAccess
        ? [
            {
              name: 'Open weights',
              type: 'bar',
              stack: 'split',
              itemStyle: { color: palette.teal },
              data: rows.map((r) => r.open),
            },
            {
              name: 'Closed / API',
              type: 'bar',
              stack: 'split',
              itemStyle: { color: palette.vermilion },
              data: rows.map((r) => r.closed),
            },
            {
              name: 'Unspecified',
              type: 'bar',
              stack: 'split',
              itemStyle: { color: palette.slate, opacity: 0.55 },
              data: rows.map((r) => r.unknown),
            },
          ]
        : [
            {
              name: 'Industry',
              type: 'bar',
              stack: 'split',
              itemStyle: { color: palette.cobalt },
              data: rows.map((r) => r.industry),
            },
            {
              name: 'Industry–Academia',
              type: 'bar',
              stack: 'split',
              itemStyle: { color: palette.ochre },
              data: rows.map((r) => r.collaboration),
            },
            {
              name: 'Academia',
              type: 'bar',
              stack: 'split',
              itemStyle: { color: palette.sage },
              data: rows.map((r) => r.academia),
            },
          ],
    };
  }, [models.byYearAccess, splitView, palette]);

  return (
    <section id="models" className="section">
      <div className="section-header">
        <div>
          <div className="section-kicker">02 · Models &amp; Compute</div>
          <h2 className="section-title">The scaling trajectory of frontier AI</h2>
        </div>
        <p className="section-summary">
          Tracking {models.totalModels.toLocaleString('en-US')} notable machine learning systems
          cataloged by Epoch AI—how training compute, geographic leadership, and open-weight
          releases have evolved.
        </p>
      </div>

      <div className="chart-grid">
        <ChartCard
          id="fig-training-compute"
          figureNumber="FIG 05"
          eyebrow="Training Compute"
          title="Frontier training compute has grown exponentially across eras"
          subtitle={`Estimated training FLOP (log scale) across ${models.modelsWithCompute.toLocaleString('en-US')} notable AI systems with published or estimated compute.`}
          sourceLabel="Epoch AI — Notable AI Models"
          sourceUrl="https://epoch.ai/data/ai-models"
          dataFile="models.json"
          period={models.latestDate}
          spanFull
          tall
          controls={
            <>
              <div className="segmented" role="group" aria-label="Time window">
                <button
                  id="btn-era-all"
                  type="button"
                  className={`seg-btn${era === 'all' ? ' active' : ''}`}
                  onClick={() => setEra('all')}
                >
                  All time (1950+)
                </button>
                <button
                  id="btn-era-2012"
                  type="button"
                  className={`seg-btn${era === '2012' ? ' active' : ''}`}
                  onClick={() => setEra('2012')}
                >
                  Deep Learning (2012+)
                </button>
                <button
                  id="btn-era-2020"
                  type="button"
                  className={`seg-btn${era === '2020' ? ' active' : ''}`}
                  onClick={() => setEra('2020')}
                >
                  LLM Era (2020+)
                </button>
              </div>
              <div className="segmented" role="group" aria-label="Color models by">
                <button
                  id="btn-color-domain"
                  type="button"
                  className={`seg-btn${colorBy === 'domain' ? ' active' : ''}`}
                  onClick={() => setColorBy('domain')}
                >
                  By Domain
                </button>
                <button
                  id="btn-color-access"
                  type="button"
                  className={`seg-btn${colorBy === 'access' ? ' active' : ''}`}
                  onClick={() => setColorBy('access')}
                >
                  Open vs. Closed
                </button>
                <button
                  id="btn-color-region"
                  type="button"
                  className={`seg-btn${colorBy === 'region' ? ' active' : ''}`}
                  onClick={() => setColorBy('region')}
                >
                  By Region
                </button>
              </div>
            </>
          }
        >
          <EChart
            option={computeOption}
            height={400}
            ariaLabel="Scatter plot of training compute in FLOP for notable AI models over time"
          />
        </ChartCard>

        <ChartCard
          id="fig-models-by-region"
          figureNumber="FIG 06"
          eyebrow="Geopolitics"
          title="US and Chinese organizations build the vast majority of notable models"
          subtitle="Annual count of notable AI model releases grouped by organization headquarters region (2014–present)."
          sourceLabel="Epoch AI — Notable AI Models"
          sourceUrl="https://epoch.ai/data/ai-models"
          dataFile="models.json"
          period={models.latestDate}
        >
          <EChart
            option={regionOption}
            height={310}
            ariaLabel="Stacked bar chart of notable AI models by region per year"
          />
        </ChartCard>

        <ChartCard
          id="fig-models-access"
          figureNumber="FIG 07"
          eyebrow="Ecosystem Structure"
          title="Industry dominates frontier training, while open weights remain resilient"
          subtitle="Annual notable releases split by weight accessibility or originating institution type."
          sourceLabel="Epoch AI — Notable AI Models"
          sourceUrl="https://epoch.ai/data/ai-models"
          dataFile="models.json"
          period={models.latestDate}
          controls={
            <div className="segmented" role="group" aria-label="Model breakdown dimension">
              <button
                id="btn-split-access"
                type="button"
                className={`seg-btn${splitView === 'access' ? ' active' : ''}`}
                onClick={() => setSplitView('access')}
              >
                Open vs. Closed
              </button>
              <button
                id="btn-split-org"
                type="button"
                className={`seg-btn${splitView === 'org' ? ' active' : ''}`}
                onClick={() => setSplitView('org')}
              >
                Industry vs. Academia
              </button>
            </div>
          }
        >
          <EChart
            option={accessOption}
            height={310}
            ariaLabel="Annual notable AI models split by open-weight accessibility or organization type"
          />
        </ChartCard>

        <ChartCard
          id="fig-recent-models"
          figureNumber="TABLE 01"
          eyebrow="Recent Releases"
          title="Latest notable AI models logged in Epoch AI’s public registry"
          subtitle="Most recently published systems with organization, domain, region, and weight access."
          sourceLabel="Epoch AI — Notable AI Models"
          sourceUrl="https://epoch.ai/data/ai-models"
          dataFile="models.json"
          period={models.latestDate}
          spanFull
        >
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Organization</th>
                  <th>Date</th>
                  <th>Domain</th>
                  <th>Region</th>
                  <th>Weights</th>
                  <th className="num-col">Parameters</th>
                </tr>
              </thead>
              <tbody>
                {models.recentModels.slice(0, 10).map((m) => (
                  <tr key={`${m.name}-${m.date}`}>
                    <td>
                      {m.link ? (
                        <a href={m.link} target="_blank" rel="noopener noreferrer">
                          <strong>{m.name}</strong>
                        </a>
                      ) : (
                        <strong>{m.name}</strong>
                      )}
                    </td>
                    <td>{m.org}</td>
                    <td className="tabular">{m.date}</td>
                    <td>
                      <span className="tag">{m.domain}</span>
                    </td>
                    <td>{m.region}</td>
                    <td>
                      <span className={`tag${m.access === 'open' ? ' tag-open' : ''}`}>
                        {m.access === 'open'
                          ? 'Open'
                          : m.access === 'closed'
                            ? 'Closed'
                            : 'Unspecified'}
                      </span>
                    </td>
                    <td className="num-col">{formatParams(m.params)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>
    </section>
  );
}
