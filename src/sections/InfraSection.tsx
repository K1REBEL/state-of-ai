import { useEffect, useMemo, useState } from 'react';
import type { EChartsCoreOption } from 'echarts/core';
import { ChartCard } from '../components/ChartCard';
import { EChart } from '../components/EChart';
import type { InfrastructureData, ThemeMode } from '../types/data';
import { baseAxisText, baseTooltip, getChartPalette } from '../utils/chartTheme';
import { escapeHtml, formatCompactNumber } from '../utils/format';

interface InfraSectionProps {
  infrastructure: InfrastructureData;
  theme: ThemeMode;
}

export function InfraSection({ infrastructure, theme }: InfraSectionProps) {
  const palette = useMemo(() => getChartPalette(theme), [theme]);
  const [dcMetric, setDcMetric] = useState<'powerMW' | 'h100Eq' | 'capexB'>('powerMW');
  const [isCompact, setIsCompact] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(max-width: 640px)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 640px)');
    const onChange = (e: MediaQueryListEvent) => setIsCompact(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // FIG 08: Largest AI Data Centers (Epoch AI)
  const dataCenterOption = useMemo<EChartsCoreOption>(() => {
    const sorted = [...infrastructure.dataCenters.topFacilities]
      .filter((f) => {
        const val = f[dcMetric];
        return val !== null && val > 0;
      })
      .sort((a, b) => (b[dcMetric] || 0) - (a[dcMetric] || 0))
      .slice(0, 14)
      .reverse();

    const formatVal = (v: number) => {
      if (dcMetric === 'powerMW') return `${v.toLocaleString('en-US')} MW`;
      if (dcMetric === 'h100Eq') return isCompact ? formatCompactNumber(v) : `${formatCompactNumber(v)} H100-eq`;
      return `$${v.toFixed(1)}B`;
    };

    return {
      animationDuration: 450,
      grid: {
        left: isCompact ? 116 : 190,
        right: isCompact ? 56 : 92,
        top: 14,
        bottom: 28,
      },
      tooltip: {
        ...baseTooltip(palette),
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [params];
          const item = arr[0] as { dataIndex?: number };
          const row = sorted[item?.dataIndex ?? 0];
          if (!row) return '';
          return [
            `<strong>${escapeHtml(row.name)}</strong>`,
            `Owner: ${escapeHtml(row.owner)} · ${escapeHtml(row.country)}`,
            `Power capacity: <strong>${row.powerMW.toLocaleString('en-US')} MW</strong>`,
            row.h100Eq
              ? `Compute: <strong>${formatCompactNumber(row.h100Eq)} H100 equivalents</strong>`
              : '',
            row.capexB ? `Est. capital cost: <strong>$${row.capexB.toFixed(1)}B</strong>` : '',
          ]
            .filter(Boolean)
            .join('<br/>');
        },
      },
      xAxis: {
        type: 'value',
        splitNumber: isCompact ? 3 : 5,
        axisLabel: {
          ...baseAxisText(palette),
          hideOverlap: true,
          formatter: (v: number) =>
            dcMetric === 'powerMW'
              ? `${v} MW`
              : dcMetric === 'h100Eq'
                ? formatCompactNumber(v)
                : `$${v}B`,
        },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      yAxis: {
        type: 'category',
        data: sorted.map((f) => f.name),
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisTick: { show: false },
        axisLabel: {
          color: palette.inkSecondary,
          fontFamily: "'Inter', sans-serif",
          fontSize: isCompact ? 10.5 : 11.5,
          width: isCompact ? 104 : 176,
          overflow: 'truncate',
        },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 16,
          data: sorted.map((f) => f[dcMetric] || 0),
          itemStyle: {
            color:
              dcMetric === 'powerMW'
                ? palette.vermilion
                : dcMetric === 'h100Eq'
                  ? palette.teal
                  : palette.cobalt,
            borderRadius: [0, 3, 3, 0],
          },
          label: {
            show: true,
            position: 'right',
            formatter: (p: { value?: unknown }) => formatVal(Number(p.value || 0)),
            color: palette.inkMuted,
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: isCompact ? 9.5 : 10.5,
          },
        },
      ],
    };
  }, [infrastructure.dataCenters.topFacilities, dcMetric, palette, isCompact]);

  // FIG 09: US Monthly Data Center Construction Spend
  const usBuildOption = useMemo<EChartsCoreOption>(() => {
    const rows = infrastructure.usConstruction.series;
    return {
      animationDuration: 450,
      grid: { left: 56, right: 18, top: 20, bottom: 28 },
      tooltip: {
        ...baseTooltip(palette),
        trigger: 'axis',
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [params];
          const p = arr[0] as { name?: string; value?: number };
          if (!p || p.value === undefined) return '';
          const billions = p.value / 1000;
          return [
            `<strong>${escapeHtml(p.name || '')}</strong>`,
            `Monthly construction spend: <strong>$${billions >= 1 ? `${billions.toFixed(2)}B` : `${Math.round(p.value)}M`}</strong>`,
          ].join('<br/>');
        },
      },
      xAxis: {
        type: 'category',
        data: rows.map((r) => r.month),
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: {
          ...baseAxisText(palette),
          interval: Math.max(1, Math.floor(rows.length / 6)),
        },
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          ...baseAxisText(palette),
          formatter: (v: number) => (v >= 1000 ? `$${(v / 1000).toFixed(1)}B` : `$${v}M`),
        },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      series: [
        {
          name: 'US Data Center Construction',
          type: 'line',
          showSymbol: false,
          smooth: 0.15,
          lineStyle: { color: palette.vermilion, width: 2.4 },
          itemStyle: { color: palette.vermilion },
          areaStyle: {
            color: theme === 'dark' ? 'rgba(234, 118, 82, 0.16)' : 'rgba(206, 74, 34, 0.11)',
          },
          data: rows.map((r) => r.usdMillions),
        },
      ],
    };
  }, [infrastructure.usConstruction.series, palette, theme]);

  // FIG 10: Global Private AI Investment by Region
  const investOption = useMemo<EChartsCoreOption>(() => {
    const byRegion = infrastructure.privateInvestment.byRegion;
    const years = Array.from(
      new Set(
        Object.values(byRegion)
          .flat()
          .map((d) => d.year)
      )
    ).sort((a, b) => a - b);

    const lookup = (key: string) => new Map((byRegion[key] || []).map((d) => [d.year, d.usdBillions]));
    const usMap = lookup('United States');
    const cnMap = lookup('China');
    const euMap = lookup('Europe');
    const worldMap = lookup('World');

    const restSeries = years.map((y) => {
      const w = worldMap.get(y) ?? 0;
      const parts = (usMap.get(y) ?? 0) + (cnMap.get(y) ?? 0) + (euMap.get(y) ?? 0);
      return Math.max(0, Math.round((w - parts) * 100) / 100);
    });

    return {
      animationDuration: 450,
      grid: { left: 52, right: 16, top: 40, bottom: 28 },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: palette.inkSecondary, fontSize: 11 },
      },
      tooltip: {
        ...baseTooltip(palette),
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (v: unknown) => (v === null || v === undefined ? '—' : `$${Number(v).toFixed(1)}B`),
      },
      xAxis: {
        type: 'category',
        data: years.map(String),
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: baseAxisText(palette),
      },
      yAxis: {
        type: 'value',
        axisLabel: { ...baseAxisText(palette), formatter: '${value}B' },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      series: [
        {
          name: 'United States',
          type: 'bar',
          stack: 'inv',
          itemStyle: { color: palette.cobalt },
          data: years.map((y) => usMap.get(y) ?? 0),
        },
        {
          name: 'China',
          type: 'bar',
          stack: 'inv',
          itemStyle: { color: palette.vermilion },
          data: years.map((y) => cnMap.get(y) ?? 0),
        },
        {
          name: 'Europe',
          type: 'bar',
          stack: 'inv',
          itemStyle: { color: palette.teal },
          data: years.map((y) => euMap.get(y) ?? 0),
        },
        {
          name: 'Rest of World',
          type: 'bar',
          stack: 'inv',
          itemStyle: { color: palette.ochre },
          data: restSeries,
        },
      ],
    };
  }, [infrastructure.privateInvestment.byRegion, palette]);

  // FIG 11: NVIDIA Quarterly Revenue by Segment
  const nvidiaOption = useMemo<EChartsCoreOption>(() => {
    const dcSeries = infrastructure.nvidiaRevenue.bySegment['Data centers and AI'] || [];
    const otherSeries = infrastructure.nvidiaRevenue.bySegment['Gaming, devices, automotive'] || [];

    const quarters = Array.from(
      new Set([...dcSeries.map((d) => d.quarter), ...otherSeries.map((d) => d.quarter)])
    )
      .filter((q) => q >= '2018-Q1')
      .sort();

    const dcMap = new Map(dcSeries.map((d) => [d.quarter, d.usdBillions]));
    const otherMap = new Map(otherSeries.map((d) => [d.quarter, d.usdBillions]));

    return {
      animationDuration: 450,
      grid: { left: 52, right: 16, top: 40, bottom: 28 },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: palette.inkSecondary, fontSize: 11 },
      },
      tooltip: {
        ...baseTooltip(palette),
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (v: unknown) => (v === null || v === undefined ? '—' : `$${Number(v).toFixed(2)}B`),
      },
      xAxis: {
        type: 'category',
        data: quarters,
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: {
          ...baseAxisText(palette),
          interval: Math.max(1, Math.floor(quarters.length / 6)),
        },
      },
      yAxis: {
        type: 'value',
        axisLabel: { ...baseAxisText(palette), formatter: '${value}B' },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      series: [
        {
          name: 'Data centers & AI',
          type: 'bar',
          stack: 'nvda',
          itemStyle: { color: palette.sage },
          data: quarters.map((q) => dcMap.get(q) ?? 0),
        },
        {
          name: 'Gaming, devices & auto',
          type: 'bar',
          stack: 'nvda',
          itemStyle: { color: palette.slate, opacity: 0.7 },
          data: quarters.map((q) => otherMap.get(q) ?? 0),
        },
      ],
    };
  }, [infrastructure.nvidiaRevenue.bySegment, palette]);

  // FIG 12: Share of Electricity Demand from Data Centers
  const electricityOption = useMemo<EChartsCoreOption>(() => {
    const byRegion = infrastructure.electricityShare.byRegion;
    const selected = ['United States', 'Europe (IEA)', 'China', 'World', 'Asia Pacific (IEA)'];
    const years = Array.from(
      new Set(
        selected
          .flatMap((k) => byRegion[k] || [])
          .map((d) => d.year)
      )
    ).sort((a, b) => a - b);

    const colors = [palette.vermilion, palette.cobalt, palette.ochre, palette.ink, palette.teal];

    return {
      animationDuration: 450,
      grid: { left: 48, right: 18, top: 42, bottom: 28 },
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
        valueFormatter: (v: unknown) => (v === null || v === undefined ? '—' : `${Number(v).toFixed(2)}%`),
      },
      xAxis: {
        type: 'category',
        data: years.map(String),
        axisLine: { lineStyle: { color: palette.axisLine } },
        axisLabel: baseAxisText(palette),
      },
      yAxis: {
        type: 'value',
        axisLabel: { ...baseAxisText(palette), formatter: '{value}%' },
        splitLine: { lineStyle: { color: palette.gridLine } },
      },
      series: selected
        .filter((k) => byRegion[k])
        .map((key, idx) => {
          const map = new Map(byRegion[key].map((d) => [d.year, d.share]));
          const label = key.replace(' (IEA)', '');
          return {
            name: label,
            type: 'line',
            symbol: 'circle',
            symbolSize: 6,
            lineStyle: {
              width: key === 'World' ? 2.5 : 2,
              type: key === 'World' ? 'dashed' : 'solid',
            },
            itemStyle: { color: colors[idx % colors.length] },
            data: years.map((y) => map.get(y) ?? null),
          };
        }),
    };
  }, [infrastructure.electricityShare.byRegion, palette]);

  return (
    <section id="infrastructure" className="section">
      <div className="section-header">
        <div>
          <div className="section-kicker">03 · Infrastructure, Energy &amp; Capital</div>
          <h2 className="section-title">The physical buildout powering AI</h2>
        </div>
        <p className="section-summary">
          Gigawatt-scale compute campuses, surging data center construction, grid electricity
          demand, hardware revenue, and global venture funding.
        </p>
      </div>

      <div className="chart-grid">
        <ChartCard
          id="fig-ai-datacenters"
          figureNumber="FIG 08"
          eyebrow="Compute Campuses"
          title={`Top AI data centers now exceed 1 GW — ${infrastructure.dataCenters.totalPowerGW.toFixed(1)} GW tracked globally`}
          subtitle={`Leading AI compute facilities from Epoch AI’s satellite and permit database (${infrastructure.dataCenters.facilityCount} sites tracked).`}
          sourceLabel="Epoch AI — AI Data Centers"
          sourceUrl="https://epoch.ai/data/ai-data-centers"
          dataFile="infrastructure.json"
          period="Live registry"
          spanFull
          tall
          controls={
            <div className="segmented" role="group" aria-label="Data center ranking metric">
              <button
                id="btn-dc-power"
                type="button"
                className={`seg-btn${dcMetric === 'powerMW' ? ' active' : ''}`}
                onClick={() => setDcMetric('powerMW')}
              >
                Power Capacity (MW)
              </button>
              <button
                id="btn-dc-h100"
                type="button"
                className={`seg-btn${dcMetric === 'h100Eq' ? ' active' : ''}`}
                onClick={() => setDcMetric('h100Eq')}
              >
                H100 Equivalents
              </button>
              <button
                id="btn-dc-capex"
                type="button"
                className={`seg-btn${dcMetric === 'capexB' ? ' active' : ''}`}
                onClick={() => setDcMetric('capexB')}
              >
                Est. Capital Cost ($B)
              </button>
            </div>
          }
        >
          <EChart
            option={dataCenterOption}
            height={390}
            ariaLabel="Horizontal bar chart of the world's largest AI data centers"
          />
        </ChartCard>

        <ChartCard
          id="fig-us-dc-construction"
          figureNumber="FIG 09"
          eyebrow="Physical Construction"
          title="US data center construction spend surged sharply after 2022"
          subtitle="Monthly construction put-in-place expenditure on US data centers (seasonally adjusted / Census series)."
          sourceLabel="Our World in Data / US Census Bureau"
          sourceUrl="https://ourworldindata.org/grapher/monthly-spending-data-center-us"
          dataFile="infrastructure.json"
          period={infrastructure.usConstruction.latestMonth || undefined}
        >
          <EChart
            option={usBuildOption}
            height={310}
            ariaLabel="Monthly US spending on data center construction from 2014 to 2026"
          />
        </ChartCard>

        <ChartCard
          id="fig-private-investment"
          figureNumber="FIG 10"
          eyebrow="Capital Flows"
          title="Private AI investment concentrates heavily in the United States"
          subtitle="Annual global private investment in AI companies by headquarters region (USD billions)."
          sourceLabel="Our World in Data / Quid via Stanford AI Index"
          sourceUrl="https://ourworldindata.org/grapher/private-investment-in-artificial-intelligence"
          dataFile="infrastructure.json"
          period={String(infrastructure.privateInvestment.latestYear)}
        >
          <EChart
            option={investOption}
            height={310}
            ariaLabel="Annual private investment in artificial intelligence by region"
          />
        </ChartCard>

        <ChartCard
          id="fig-nvidia-revenue"
          figureNumber="FIG 11"
          eyebrow="Compute Hardware"
          title="Data center silicon now drives the vast majority of NVIDIA revenue"
          subtitle="Quarterly revenue split between Data Centers & AI versus Gaming, Devices & Automotive (2018–present)."
          sourceLabel="Our World in Data / NVIDIA SEC Filings"
          sourceUrl="https://ourworldindata.org/grapher/nvidia-quarterly-revenue-segment"
          dataFile="infrastructure.json"
          period={infrastructure.nvidiaRevenue.latestQuarter || undefined}
        >
          <EChart
            option={nvidiaOption}
            height={310}
            ariaLabel="NVIDIA quarterly revenue by segment"
          />
        </ChartCard>

        <ChartCard
          id="fig-dc-electricity"
          figureNumber="FIG 12"
          eyebrow="Energy Footprint"
          title="US data centers consume a growing share of national electricity"
          subtitle="Estimated percentage of total electricity demand attributable to data centers by region."
          sourceLabel="Our World in Data / IEA & Ember"
          sourceUrl="https://ourworldindata.org/grapher/data-centers-share-electricity-demand"
          dataFile="infrastructure.json"
          period={String(infrastructure.electricityShare.latestYear)}
        >
          <EChart
            option={electricityOption}
            height={310}
            ariaLabel="Share of total electricity demand used by data centers by region"
          />
        </ChartCard>
      </div>
    </section>
  );
}
