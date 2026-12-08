import { useEffect, useState } from 'react';
import type {
  DashboardBundle,
  InfrastructureData,
  ManifestData,
  ModelsData,
  ResearchData,
  UsageData,
} from '../types/data';

interface DashboardDataState {
  data: DashboardBundle | null;
  loading: boolean;
  error: string | null;
}

async function loadJson<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) {
    throw new Error(`Failed to load ${path} (HTTP ${res.status})`);
  }
  return (await res.json()) as T;
}

export function useDashboardData(): DashboardDataState {
  const [state, setState] = useState<DashboardDataState>({
    data: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;
    Promise.all([
      loadJson<ManifestData>('./data/manifest.json'),
      loadJson<ModelsData>('./data/models.json'),
      loadJson<UsageData>('./data/usage.json'),
      loadJson<InfrastructureData>('./data/infrastructure.json'),
      loadJson<ResearchData>('./data/research.json'),
    ])
      .then(([manifest, models, usage, infrastructure, research]) => {
        if (!active) return;
        setState({
          data: { manifest, models, usage, infrastructure, research },
          loading: false,
          error: null,
        });
      })
      .catch((err: unknown) => {
        if (!active) return;
        setState({
          data: null,
          loading: false,
          error: err instanceof Error ? err.message : 'Unable to load dashboard datasets.',
        });
      });

    return () => {
      active = false;
    };
  }, []);

  return state;
}
