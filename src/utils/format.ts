export function formatCompactNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs >= 1e9) return `${(value / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${(value / 1e3).toFixed(1)}k`;
  return value.toLocaleString('en-US');
}

export function formatCurrencyBillions(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (value >= 100) return `$${Math.round(value).toLocaleString('en-US')}B`;
  return `$${value.toFixed(1)}B`;
}

export function formatFlop(flop: number | null | undefined): string {
  if (flop === null || flop === undefined || !Number.isFinite(flop) || flop <= 0) return '—';
  const exp = Math.floor(Math.log10(flop));
  const mantissa = flop / Math.pow(10, exp);
  return `${mantissa.toFixed(1)}×10^${exp} FLOP`;
}

export function formatParams(params: number | null | undefined): string {
  if (params === null || params === undefined || !Number.isFinite(params) || params <= 0) return '—';
  if (params >= 1e12) return `${(params / 1e12).toFixed(2)}T`;
  if (params >= 1e9) return `${(params / 1e9).toFixed(1)}B`;
  if (params >= 1e6) return `${(params / 1e6).toFixed(0)}M`;
  return params.toLocaleString('en-US');
}

export function formatContextTokens(ctx: number | null | undefined): string {
  if (!ctx || !Number.isFinite(ctx)) return '—';
  if (ctx >= 1_000_000) return `${(ctx / 1_000_000).toFixed(ctx % 1_000_000 === 0 ? 0 : 1)}M`;
  if (ctx >= 1_000) return `${Math.round(ctx / 1_000)}K`;
  return String(ctx);
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function escapeHtml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
