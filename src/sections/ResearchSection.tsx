import { useMemo, useState } from 'react';
import type { EChartsCoreOption } from 'echarts/core';
import { ChartCard } from '../components/ChartCard';
import { EChart } from '../components/EChart';
import type { ResearchData, ThemeMode } from '../types/data';
import { baseAxisText, baseTooltip, getChartPalette } from '../utils/chartTheme';
import { escapeHtml, formatCompactNumber } from '../utils/format';

interface ResearchSectionProps {
  research: ResearchData;
  theme: ThemeMode;
}

export function ResearchSection({ research, theme }: ResearchSectionProps) {
  const palette = useMemo(() => getChartPalette(theme), [theme]);
  const [pubView, setPubView] = useState<'regions' | 'world'>('regions');
  const [hfView, setHfView] = useState<'models' | 'tasks'>('models');

  // FIG 13: AI Scholarly Publications
  const pubOption = useMemo<EChartsCoreOption>(() => {
    const byRegion = research.publications.byRegion;
    const regionOrder = ['China', 'European Union', 'India', 'United States', 'United Kingdom'];
    const years = Array.from(
      new Set(
        Object.values(byRegion)
          .flat()
          .map((d) => d.year)
      )
    ).sort((a, b) => a - b);

    if (pubView === 'world') {
      const worldMap = new Map((byRegion['World'] || []).map((d) => [d.year, d.count]));
      return {
        animationDuration: 450,
        grid: { left: 56, right: 20, top: 20, bottom: 28 },
        tooltip: {
          ...baseTooltip(palette),
          trigger: 'axis',
          valueFormatter: (v: unknown) =>
            v === null || v === undefined ? '—' : `${Number(v).toLocaleString('en-US')} papers`,
        },
        xAxis: {
          type: 'category',
          data: years.map(String),
          axisLine: { lineStyle: { color: palette.axisLine } },
          axisLabel: baseAxisText(palette),
        },
        yAxis: {
          type: 'value',
          axisLabel: { ...baseAxisText(palette), formatter: (v: number) => formatCompactNumber(v) },
          splitLine: { lineStyle: { color: palette.gridLine } },
        },
        series: [
          {
            name: 'Global AI Publications',
            type: 'bar',
            barMaxWidth: 34,
            itemStyle: { color: palette.teal, borderRadius: [3, 3, 0, 0] },
            data: years.map((y) => worldMap.get(y) ?? null),
          },
        ],
      };
    }

    const colors = [
      palette.vermilion,
      palette.teal,
      palette.ochre,
      palette.cobalt,
      palette.sage,
    ];

    return {
      animationDuration: 450,
      grid: { left: 54, right: 18, top: 42, bottom: 28 },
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
        valueFormatter: (v: unknown) =>
          v === null || v === undefined ? '—' : Number(v).toLocaleString('en-US'),
      },
      xAxis: {
        type: 'category',
        data: years.map(String),
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: baseAxisText(palette),
      },
      yAxis: {
        type: 'value',
        axisLabel: { ...baseAxisText(palette), formatter: (v: number) => formatCompactNumber(v) },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      series: regionOrder
        .filter((k) => byRegion[k])
        .map((key, idx) => {
          const map = new Map(byRegion[key].map((d) => [d.year, d.count]));
          return {
            name: key,
            type: 'line',
            smooth: 0.15,
            symbol: 'circle',
            symbolSize: 5,
            lineStyle: { width: 2.2 },
            itemStyle: { color: colors[idx % colors.length] },
            data: years.map((y) => map.get(y) ?? null),
          };
        }),
    };
  }, [research.publications.byRegion, pubView, palette]);

  // FIG 14: Hugging Face Downloads by Task Category (when task view selected)
  const hfTasksOption = useMemo<EChartsCoreOption>(() => {
    const tasks = [...research.huggingface.byTask].reverse();
    return {
      animationDuration: 450,
      grid: { left: 164, right: 56, top: 14, bottom: 26 },
      tooltip: {
        ...baseTooltip(palette),
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [params];
          const item = arr[0] as { dataIndex?: number };
          const row = tasks[item?.dataIndex ?? 0];
          if (!row) return '';
          return [
            `<strong>${escapeHtml(row.task)}</strong>`,
            `30-day downloads (top 100): <strong>${formatCompactNumber(row.downloads)}</strong>`,
          ].join('<br/>');
        },
      },
      xAxis: {
        type: 'value',
        axisLabel: { ...baseAxisText(palette), formatter: (v: number) => formatCompactNumber(v) },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      yAxis: {
        type: 'category',
        data: tasks.map((t) => t.task),
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisTick: { show: false },
        axisLabel: {
          color: palette.inkSecondary,
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 10.5,
          width: 152,
          overflow: 'truncate',
        },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 16,
          data: tasks.map((t) => t.downloads),
          itemStyle: { color: palette.teal, borderRadius: [0, 3, 3, 0] },
          label: {
            show: true,
            position: 'right',
            formatter: (p: { value?: unknown }) => formatCompactNumber(Number(p.value || 0)),
            color: palette.inkMuted,
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 10.5,
          },
        },
      ],
    };
  }, [research.huggingface.byTask, palette]);

  return (
    <section id="research" className="section">
      <div className="section-header">
        <div>
          <div className="section-kicker">04 · Research &amp; Open Source</div>
          <h2 className="section-title">Scientific velocity and open model adoption</h2>
        </div>
        <p className="section-summary">
          Global academic output in AI research alongside real-world developer pull volume on
          Hugging Face Hub’s most downloaded open models.
        </p>
      </div>

      <div className="chart-grid">
        <ChartCard
          id="fig-ai-publications"
          figureNumber="FIG 13"
          eyebrow="Academic Output"
          title={`Global AI research reached ${formatCompactNumber(research.publications.latestWorldCount)} annual publications`}
          subtitle="Annual scholarly AI publications across leading research regions (Georgetown CSET corpus)."
          sourceLabel="Our World in Data / Georgetown CSET"
          sourceUrl="https://ourworldindata.org/grapher/annual-scholarly-publications-on-artificial-intelligence"
          dataFile="research.json"
          period={String(research.publications.latestYear)}
          controls={
            <div className="segmented" role="group" aria-label="Publications chart view">
              <button
                id="btn-pub-regions"
                type="button"
                className={`seg-btn${pubView === 'regions' ? ' active' : ''}`}
                onClick={() => setPubView('regions')}
              >
                By Region
              </button>
              <button
                id="btn-pub-world"
                type="button"
                className={`seg-btn${pubView === 'world' ? ' active' : ''}`}
                onClick={() => setPubView('world')}
              >
                Global Total
              </button>
            </div>
          }
        >
          <EChart
            option={pubOption}
            height={340}
            ariaLabel="Annual scholarly publications on artificial intelligence by region"
          />
        </ChartCard>

        <ChartCard
          id="fig-huggingface-top"
          figureNumber="FIG 14"
          eyebrow="Open Ecosystem"
          title={`Top 100 open models drove ${formatCompactNumber(research.huggingface.top100MonthlyDownloads)} downloads in 30 days`}
          subtitle="Live 30-day download leaders on Hugging Face Hub—embeddings, speech, and time-series dominate raw volume."
          sourceLabel="Hugging Face Hub Public API"
          sourceUrl="https://huggingface.co/models?sort=downloads"
          dataFile="research.json"
          period="30-day rolling"
          controls={
            <div className="segmented" role="group" aria-label="Hugging Face view mode">
              <button
                id="btn-hf-models"
                type="button"
                className={`seg-btn${hfView === 'models' ? ' active' : ''}`}
                onClick={() => setHfView('models')}
              >
                Top Models
              </button>
              <button
                id="btn-hf-tasks"
                type="button"
                className={`seg-btn${hfView === 'tasks' ? ' active' : ''}`}
                onClick={() => setHfView('tasks')}
              >
                By Task
              </button>
            </div>
          }
        >
          {hfView === 'tasks' ? (
            <EChart
              option={hfTasksOption}
              height={340}
              ariaLabel="30-day Hugging Face downloads grouped by pipeline task category"
            />
          ) : (
            <div className="table-wrap" style={{ maxHeight: 340, overflowY: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Repository</th>
                    <th>Task</th>
                    <th className="num-col">30d Downloads</th>
                  </tr>
                </thead>
                <tbody>
                  {research.huggingface.topModels.slice(0, 12).map((m, idx) => (
                    <tr key={m.id}>
                      <td className="tabular" style={{ color: 'var(--ink-muted)' }}>
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td>
                        <a href={m.url} target="_blank" rel="noopener noreferrer">
                          <strong>{m.id}</strong>
                        </a>
                      </td>
                      <td>
                        <span className="tag">{m.pipelineTag}</span>
                      </td>
                      <td className="num-col">{formatCompactNumber(m.downloads)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ChartCard>
      </div>
    </section>
  );
}
