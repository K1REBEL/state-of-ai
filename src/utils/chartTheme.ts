import type { ThemeMode } from '../types/data';

export interface ChartThemePalette {
  ink: string;
  inkSecondary: string;
  inkMuted: string;
  gridLine: string;
  axisLine: string;
  tooltipBg: string;
  tooltipBorder: string;
  surface: string;
  teal: string;
  vermilion: string;
  cobalt: string;
  ochre: string;
  sage: string;
  slate: string;
  categorical: string[];
}

export function getChartPalette(theme: ThemeMode): ChartThemePalette {
  if (theme === 'dark') {
    const teal = '#47BDC7';
    const vermilion = '#EA7652';
    const cobalt = '#62A3E6';
    const ochre = '#E9B44C';
    const sage = '#58BC8C';
    const slate = '#8E9BAC';
    return {
      ink: '#EAE6DF',
      inkSecondary: '#B3BAC4',
      inkMuted: '#7E8796',
      gridLine: 'rgba(255, 255, 255, 0.08)',
      axisLine: 'rgba(255, 255, 255, 0.16)',
      tooltipBg: '#1C212A',
      tooltipBorder: '#323A47',
      surface: '#1D222B',
      teal,
      vermilion,
      cobalt,
      ochre,
      sage,
      slate,
      categorical: [teal, vermilion, cobalt, ochre, sage, slate],
    };
  }

  const teal = '#197B86';
  const vermilion = '#CE4A22';
  const cobalt = '#2661AE';
  const ochre = '#C28217';
  const sage = '#30835D';
  const slate = '#6E7C8F';
  return {
    ink: '#1A2029',
    inkSecondary: '#4E5866',
    inkMuted: '#727C8A',
    gridLine: 'rgba(26, 32, 41, 0.08)',
    axisLine: 'rgba(26, 32, 41, 0.18)',
    tooltipBg: '#FFFFFF',
    tooltipBorder: '#D8D2C6',
    surface: '#FFFFFF',
    teal,
    vermilion,
    cobalt,
    ochre,
    sage,
    slate,
    categorical: [teal, vermilion, cobalt, ochre, sage, slate],
  };
}

export function baseTooltip(p: ChartThemePalette) {
  return {
    backgroundColor: p.tooltipBg,
    borderColor: p.tooltipBorder,
    borderWidth: 1,
    padding: [10, 12],
    textStyle: {
      color: p.ink,
      fontFamily: "'Inter', sans-serif",
      fontSize: 12,
    },
    extraCssText: 'box-shadow: 0 8px 24px rgba(0,0,0,0.14); border-radius: 8px;',
  };
}

export function baseAxisText(p: ChartThemePalette) {
  return {
    color: p.inkMuted,
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: 11,
  };
}

export function baseLegend(
  p: ChartThemePalette,
  overrides: Record<string, unknown> = {}
) {
  return {
    type: 'scroll' as const,
    top: 0,
    left: 0,
    right: 0,
    itemWidth: 10,
    itemHeight: 10,
    itemGap: 10,
    textStyle: {
      color: p.inkSecondary,
      fontFamily: "'Inter', sans-serif",
      fontSize: 11,
    },
    pageIconSize: 10,
    pageIconColor: p.inkSecondary,
    pageIconInactiveColor: p.axisLine,
    pageTextStyle: {
      color: p.inkMuted,
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: 10,
    },
    ...overrides,
  };
}
