export type ThemeMode = 'light' | 'dark';

export interface SourceMeta {
  id: string;
  name: string;
  publisher: string;
  url: string;
  rawUrl: string;
  license: string;
  records: number;
  latestPeriod: string;
  outputFile: string;
}

export interface ManifestData {
  generatedAt: string;
  domain: string;
  repository: string;
  sourceCount: number;
  kpis: {
    notableModels: {
      value: number;
      sublabel: string;
      period: string;
    };
    genaiAdoption: {
      medianPct: number | null;
      topCountry: {
        country: string;
        code: string;
        date: string;
        share: number;
        gdpPerCapita: number | null;
        region: string;
      } | null;
      countryCount: number;
      period: string;
    };
    enterpriseAdoption: {
      sharePct: number | null;
      period: string;
    };
    privateInvestment: {
      worldBillions: number | null;
      yoyPct: number | null;
      period: string;
    };
    dataCenterPower: {
      totalGW: number;
      facilityCount: number;
      totalCapexBillions: number;
    };
    liveApiModels: {
      totalModels: number;
      medianOutputPricePerM: number | null;
      openWeightCount: number;
    };
  };
  sources: SourceMeta[];
}

export interface ComputeModelPoint {
  name: string;
  org: string;
  date: string;
  year: number;
  flop: number;
  params: number | null;
  domain: string;
  region: string;
  access: 'open' | 'closed' | 'unknown';
  orgType: 'industry' | 'academia' | 'collaboration' | 'other';
  frontier: boolean;
  link: string;
}

export interface ModelsData {
  totalModels: number;
  modelsWithCompute: number;
  frontierCount: number;
  latestDate: string;
  recentOpenWeightSharePct: number | null;
  computePoints: ComputeModelPoint[];
  frontierEnvelope: Array<{
    year: number;
    date: string;
    name: string;
    flop: number;
  }>;
  byYearRegion: Array<{
    year: number;
    'United States': number;
    China: number;
    Europe: number;
    'Rest of World': number;
  }>;
  byYearAccess: Array<{
    year: number;
    open: number;
    closed: number;
    unknown: number;
    industry: number;
    academia: number;
    collaboration: number;
  }>;
  recentModels: Array<{
    name: string;
    org: string;
    date: string;
    domain: string;
    region: string;
    access: 'open' | 'closed' | 'unknown';
    flop: number | null;
    params: number | null;
    frontier: boolean;
    link: string;
  }>;
}

export interface UsageData {
  genaiAdoption: {
    latestDate: string;
    countryCount: number;
    medianSharePct: number | null;
    topCountry: {
      country: string;
      code: string;
      date: string;
      share: number;
      gdpPerCapita: number | null;
      region: string;
    } | null;
    countries: Array<{
      country: string;
      code: string;
      date: string;
      share: number;
      gdpPerCapita: number | null;
      region: string;
    }>;
  };
  enterpriseAdoption: {
    latestYear: number;
    globalSharePct: number | null;
    byRegion: Record<string, Array<{ year: number; share: number }>>;
  };
  robotaxis: {
    latestMonth: string | null;
    latestKm: number | null;
    series: Array<{ month: string; km: number }>;
  };
  openrouter: {
    totalModels: number;
    openWeightCount: number;
    proprietaryCount: number;
    medianInputPricePerM: number | null;
    medianOutputPricePerM: number | null;
    maxContextLength: number;
    models: Array<{
      id: string;
      name: string;
      provider: string;
      contextLength: number;
      promptPerM: number;
      completionPerM: number;
      blendedPerM: number;
      isOpenWeight: boolean;
      modality: string;
    }>;
    byProvider: Array<{ provider: string; count: number }>;
  };
}

export interface InfrastructureData {
  dataCenters: {
    facilityCount: number;
    activeWithPowerCount: number;
    totalPowerGW: number;
    totalH100Millions: number;
    totalCapexBillions: number;
    topFacilities: Array<{
      name: string;
      owner: string;
      country: string;
      powerMW: number;
      h100Eq: number | null;
      capexB: number | null;
    }>;
  };
  usConstruction: {
    latestMonth: string | null;
    latestUsdMillions: number | null;
    series: Array<{ month: string; usdMillions: number }>;
  };
  electricityShare: {
    latestYear: number;
    byRegion: Record<string, Array<{ year: number; share: number }>>;
  };
  privateInvestment: {
    latestYear: number;
    latestWorldBillions: number | null;
    worldYoYPct: number | null;
    byRegion: Record<string, Array<{ year: number; usdBillions: number }>>;
  };
  nvidiaRevenue: {
    latestQuarter: string | null;
    latestDataCenterBillions: number | null;
    bySegment: Record<string, Array<{ quarter: string; usdBillions: number }>>;
  };
}

export interface ResearchData {
  publications: {
    latestYear: number;
    latestWorldCount: number | null;
    byRegion: Record<string, Array<{ year: number; count: number }>>;
  };
  huggingface: {
    top100MonthlyDownloads: number;
    topModels: Array<{
      id: string;
      downloads: number;
      likes: number;
      pipelineTag: string;
      libraryName: string | null;
      url: string;
    }>;
    byTask: Array<{ task: string; downloads: number }>;
  };
}

export interface DashboardBundle {
  manifest: ManifestData;
  models: ModelsData;
  usage: UsageData;
  infrastructure: InfrastructureData;
  research: ResearchData;
}
