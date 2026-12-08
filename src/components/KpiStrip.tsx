import type { ManifestData } from '../types/data';
import { formatCurrencyBillions } from '../utils/format';

interface KpiStripProps {
  kpis: ManifestData['kpis'];
}

export function KpiStrip({ kpis }: KpiStripProps) {
  const tiles = [
    {
      id: 'kpi-notable-models',
      label: 'Notable AI Models',
      value: kpis.notableModels.value.toLocaleString('en-US'),
      delta: kpis.notableModels.sublabel,
      period: `Epoch AI · ${kpis.notableModels.period.slice(0, 7)}`,
    },
    {
      id: 'kpi-genai-adoption',
      label: 'Working-Age GenAI Use',
      value:
        kpis.genaiAdoption.medianPct !== null ? `${kpis.genaiAdoption.medianPct}%` : '—',
      delta: kpis.genaiAdoption.topCountry
        ? `Median (${kpis.genaiAdoption.countryCount} nations) · Peak ${kpis.genaiAdoption.topCountry.share}%`
        : 'Global median',
      period: `OWID · ${kpis.genaiAdoption.period.slice(0, 7)}`,
    },
    {
      id: 'kpi-enterprise-adoption',
      label: 'Enterprise AI Adoption',
      value:
        kpis.enterpriseAdoption.sharePct !== null
          ? `${kpis.enterpriseAdoption.sharePct}%`
          : '—',
      delta: 'Organizations reporting AI use',
      period: `McKinsey / AI Index · ${kpis.enterpriseAdoption.period}`,
    },
    {
      id: 'kpi-private-investment',
      label: 'Annual Private AI Funding',
      value: formatCurrencyBillions(kpis.privateInvestment.worldBillions),
      delta:
        kpis.privateInvestment.yoyPct !== null
          ? `${kpis.privateInvestment.yoyPct >= 0 ? '+' : ''}${kpis.privateInvestment.yoyPct}% YoY`
          : 'Global private investment',
      period: `Quid / AI Index · ${kpis.privateInvestment.period}`,
    },
    {
      id: 'kpi-dc-power',
      label: 'Tracked AI Data Centers',
      value: `${kpis.dataCenterPower.totalGW.toFixed(1)} GW`,
      delta: `${kpis.dataCenterPower.facilityCount} active sites · ${formatCurrencyBillions(kpis.dataCenterPower.totalCapexBillions)} capex`,
      period: 'Epoch AI · Live',
    },
    {
      id: 'kpi-api-models',
      label: 'Hosted LLM API Catalog',
      value: kpis.liveApiModels.totalModels.toLocaleString('en-US'),
      delta:
        kpis.liveApiModels.medianOutputPricePerM !== null
          ? `$${kpis.liveApiModels.medianOutputPricePerM.toFixed(2)}/1M out median · ${kpis.liveApiModels.openWeightCount} open`
          : `${kpis.liveApiModels.openWeightCount} open-weight`,
      period: 'OpenRouter · Live',
    },
  ];

  return (
    <section aria-label="Headline AI statistics" className="kpi-strip">
      {tiles.map((tile) => (
        <div key={tile.id} id={tile.id} className="kpi-tile">
          <span className="kpi-label">{tile.label}</span>
          <span className="kpi-value">{tile.value}</span>
          <div className="kpi-foot">
            <span className="kpi-delta">{tile.delta}</span>
            <span className="kpi-period">{tile.period}</span>
          </div>
        </div>
      ))}
    </section>
  );
}
