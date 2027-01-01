/**
 * VISTA24 Smart News Map V3.3 — MapProviderService
 * Manages primary OpenFreeMap (MapLibre GL JS: Liberty / Positron / Bright),
 * fallback OpenStreetMap (Leaflet), retries, honest health state, and
 * list-only degraded mode when both providers fail. No paid Google Maps API.
 */

export type MapEngineProvider = 'maplibre_openfreemap' | 'leaflet_osm' | 'list_only';
export type OpenFreeMapStyleId = 'liberty' | 'positron' | 'bright';
export type MapProviderStatus = 'idle' | 'loading' | 'ready' | 'degraded' | 'failed';

export interface OpenFreeMapStyleOption {
  id: OpenFreeMapStyleId;
  labelVi: string;
  labelEn: string;
  url: string;
}

export const OPENFREEMAP_STYLES: Record<OpenFreeMapStyleId, OpenFreeMapStyleOption> = {
  liberty: {
    id: 'liberty',
    labelVi: 'Liberty',
    labelEn: 'Liberty',
    url: 'https://tiles.openfreemap.org/styles/liberty',
  },
  positron: {
    id: 'positron',
    labelVi: 'Positron',
    labelEn: 'Positron',
    url: 'https://tiles.openfreemap.org/styles/positron',
  },
  bright: {
    id: 'bright',
    labelVi: 'Bright',
    labelEn: 'Bright',
    url: 'https://tiles.openfreemap.org/styles/bright',
  },
};

export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_ATTRIBUTION = '© OpenStreetMap contributors';
export const OPENFREEMAP_ATTRIBUTION = '© OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors';

export interface MapProviderSnapshot {
  provider: MapEngineProvider;
  style: OpenFreeMapStyleId;
  status: MapProviderStatus;
  retryCount: number;
  maxRetriesPerProvider: number;
  fallbackReason: string | null;
  lastError: string | null;
  lastCheckedAt: string | null;
  attribution: string;
}

type ProviderListener = (snapshot: MapProviderSnapshot) => void;

export function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

export class MapProviderService {
  private snapshot: MapProviderSnapshot;
  private listeners = new Set<ProviderListener>();
  private readonly maxRetries = 1;

  constructor(initialStyle: OpenFreeMapStyleId = 'liberty') {
    this.snapshot = {
      provider: 'maplibre_openfreemap',
      style: initialStyle,
      status: 'idle',
      retryCount: 0,
      maxRetriesPerProvider: this.maxRetries,
      fallbackReason: null,
      lastError: null,
      lastCheckedAt: null,
      attribution: OPENFREEMAP_ATTRIBUTION,
    };
  }

  getSnapshot(): MapProviderSnapshot {
    return { ...this.snapshot };
  }

  subscribe(listener: ProviderListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private update(patch: Partial<MapProviderSnapshot>): MapProviderSnapshot {
    this.snapshot = {
      ...this.snapshot,
      ...patch,
      lastCheckedAt: new Date().toISOString(),
    };
    const next = this.getSnapshot();
    this.listeners.forEach((fn) => fn(next));
    return next;
  }

  markLoading(): MapProviderSnapshot {
    return this.update({ status: 'loading' });
  }

  markReady(): MapProviderSnapshot {
    return this.update({
      status: 'ready',
      lastError: null,
      attribution:
        this.snapshot.provider === 'maplibre_openfreemap'
          ? OPENFREEMAP_ATTRIBUTION
          : this.snapshot.provider === 'leaflet_osm'
            ? OSM_ATTRIBUTION
            : '',
    });
  }

  switchStyle(style: OpenFreeMapStyleId): MapProviderSnapshot {
    if (!(style in OPENFREEMAP_STYLES)) return this.getSnapshot();
    return this.update({
      style,
      ...(this.snapshot.provider === 'maplibre_openfreemap' ? { status: 'loading' as const } : {}),
    });
  }

  /**
   * Switches explicitly to Leaflet + OpenStreetMap fallback (user choice or health fallback).
   */
  useLeafletFallback(reason?: string): MapProviderSnapshot {
    return this.update({
      provider: 'leaflet_osm',
      status: 'loading',
      retryCount: 0,
      fallbackReason: reason || 'Switched to OpenStreetMap fallback',
      attribution: OSM_ATTRIBUTION,
    });
  }

  /**
   * Reports a runtime error for the active provider. Retries once, then cascades:
   * maplibre_openfreemap -> leaflet_osm -> list_only.
   */
  reportProviderError(errorMessage: string, options?: { skipRetry?: boolean }): MapProviderSnapshot {
    const cleanErr = String(errorMessage || 'Map provider unavailable').slice(0, 220);

    if (this.snapshot.provider === 'maplibre_openfreemap') {
      if (!options?.skipRetry && this.snapshot.retryCount < this.maxRetries) {
        return this.update({
          status: 'degraded',
          retryCount: this.snapshot.retryCount + 1,
          lastError: cleanErr,
        });
      }
      return this.update({
        provider: 'leaflet_osm',
        status: 'loading',
        retryCount: 0,
        fallbackReason: cleanErr,
        lastError: cleanErr,
        attribution: OSM_ATTRIBUTION,
      });
    }

    if (this.snapshot.provider === 'leaflet_osm') {
      if (!options?.skipRetry && this.snapshot.retryCount < this.maxRetries) {
        return this.update({
          status: 'degraded',
          retryCount: this.snapshot.retryCount + 1,
          lastError: cleanErr,
        });
      }
      return this.update({
        provider: 'list_only',
        status: 'failed',
        retryCount: 0,
        fallbackReason: cleanErr,
        lastError: cleanErr,
        attribution: '',
      });
    }

    return this.update({
      status: 'failed',
      lastError: cleanErr,
    });
  }

  /**
   * Checks whether the primary OpenFreeMap style endpoint is reachable with AbortController timeout.
   */
  async probeOpenFreeMapStyle(style: OpenFreeMapStyleId = this.snapshot.style, timeoutMs = 4500): Promise<boolean> {
    if (typeof fetch === 'undefined') return false;
    const url = OPENFREEMAP_STYLES[style].url;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { method: 'GET', signal: ctrl.signal });
      return res.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  retryPrimary(style?: OpenFreeMapStyleId): MapProviderSnapshot {
    const nextStyle = style && style in OPENFREEMAP_STYLES ? style : this.snapshot.style;
    return this.update({
      provider: 'maplibre_openfreemap',
      style: nextStyle,
      status: 'loading',
      retryCount: 0,
      fallbackReason: null,
      lastError: null,
      attribution: OPENFREEMAP_ATTRIBUTION,
    });
  }
}

export function createMapProviderService(initialStyle: OpenFreeMapStyleId = 'liberty'): MapProviderService {
  return new MapProviderService(initialStyle);
}
