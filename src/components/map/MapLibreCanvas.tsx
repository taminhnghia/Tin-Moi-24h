import React, { useEffect, useRef } from 'react';
import {
  OPENFREEMAP_STYLES,
  detectWebGLSupport,
  type OpenFreeMapStyleId,
} from '../../lib/mapProviderService';
import {
  VIETNAM_DEFAULT_CENTER,
  VIETNAM_DEFAULT_ZOOM,
  WORLD_DEFAULT_CENTER,
  WORLD_DEFAULT_ZOOM,
  getVietnamSovereigntyGeoJson,
  type GeoArticleFeatureProps,
  type GeoBounds,
  type GeoScope,
} from '../../lib/smartNewsGeo';
import type { Lang } from '../../types';
import type { Map as MapLibreMap, Marker as MapLibreMarker } from 'maplibre-gl';

export interface MapCanvasProps {
  scope: GeoScope;
  styleId: OpenFreeMapStyleId;
  lang: Lang;
  featureCollection: GeoJSON.FeatureCollection<GeoJSON.Point, GeoArticleFeatureProps>;
  activeArticleId: string | null;
  selectedPlaceId: string | null;
  userLocation: [number, number] | null; // [lng, lat]
  radiusCenter: [number, number] | null; // [lng, lat]
  radiusKm: number;
  focusTarget: { coords: [number, number]; zoom?: number; nonce: number } | null;
  onReady: () => void;
  onError: (message: string, options?: { skipRetry?: boolean }) => void;
  onBoundsChange: (bounds: GeoBounds, center: [number, number], zoom: number) => void;
  onSelectArticleIds: (articleIds: string[], label: string | null) => void;
  onSelectArticleId: (articleId: string) => void;
}

const SOURCE_ID = 'vista24-news-geo';
const SOVEREIGNTY_SOURCE_ID = 'vista24-vn-sovereignty';
const RADIUS_SOURCE_ID = 'vista24-search-radius';

function buildCirclePolygon(center: [number, number], radiusKm: number, steps = 64): GeoJSON.FeatureCollection {
  if (!center || radiusKm <= 0) {
    return { type: 'FeatureCollection', features: [] };
  }
  const [lng, lat] = center;
  const coords: [number, number][] = [];
  const earthRadiusKm = 6371;
  const latRad = (lat * Math.PI) / 180;
  for (let i = 0; i <= steps; i++) {
    const bearing = (i / steps) * Math.PI * 2;
    const dLat = ((radiusKm / earthRadiusKm) * Math.cos(bearing) * 180) / Math.PI;
    const dLng =
      ((radiusKm / earthRadiusKm) * Math.sin(bearing) * 180) /
      (Math.PI * Math.max(0.15, Math.cos(latRad)));
    coords.push([lng + dLng, lat + dLat]);
  }
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: { type: 'Polygon', coordinates: [coords] },
      },
    ],
  };
}

function addVistaLayers(
  map: MapLibreMap,
  lang: Lang,
  fc: GeoJSON.FeatureCollection<GeoJSON.Point, GeoArticleFeatureProps>,
  radiusCenter: [number, number] | null,
  radiusKm: number,
) {
  if (!map.getSource(RADIUS_SOURCE_ID)) {
    map.addSource(RADIUS_SOURCE_ID, {
      type: 'geojson',
      data: buildCirclePolygon(radiusCenter || [0, 0], radiusCenter ? radiusKm : 0),
    });
  }
  if (!map.getLayer('vista-radius-fill')) {
    map.addLayer({
      id: 'vista-radius-fill',
      type: 'fill',
      source: RADIUS_SOURCE_ID,
      paint: { 'fill-color': '#B91C1C', 'fill-opacity': 0.08 },
    });
  }
  if (!map.getLayer('vista-radius-line')) {
    map.addLayer({
      id: 'vista-radius-line',
      type: 'line',
      source: RADIUS_SOURCE_ID,
      paint: { 'line-color': '#B91C1C', 'line-width': 1.5, 'line-dasharray': [3, 2], 'line-opacity': 0.7 },
    });
  }

  if (!map.getSource(SOVEREIGNTY_SOURCE_ID)) {
    map.addSource(SOVEREIGNTY_SOURCE_ID, {
      type: 'geojson',
      data: getVietnamSovereigntyGeoJson(),
    });
  }
  if (!map.getLayer('vista-vn-archipelago-dot')) {
    map.addLayer({
      id: 'vista-vn-archipelago-dot',
      type: 'circle',
      source: SOVEREIGNTY_SOURCE_ID,
      paint: {
        'circle-radius': 4,
        'circle-color': '#B91C1C',
        'circle-stroke-color': '#FFFFFF',
        'circle-stroke-width': 1.5,
        'circle-opacity': 0.9,
      },
    });
  }
  if (!map.getLayer('vista-vn-archipelago-label')) {
    map.addLayer({
      id: 'vista-vn-archipelago-label',
      type: 'symbol',
      source: SOVEREIGNTY_SOURCE_ID,
      minzoom: 3.5,
      layout: {
        'text-field': ['get', lang === 'vi' ? 'labelVi' : 'labelEn'],
        'text-font': ['Noto Sans Regular', 'Open Sans Regular'],
        'text-size': 11,
        'text-offset': [0, 1.35],
        'text-anchor': 'top',
        'text-allow-overlap': true,
      },
      paint: {
        'text-color': '#991B1B',
        'text-halo-color': '#FFFFFF',
        'text-halo-width': 1.8,
      },
    });
  }

  if (!map.getSource(SOURCE_ID)) {
    map.addSource(SOURCE_ID, {
      type: 'geojson',
      data: fc,
      cluster: true,
      clusterMaxZoom: 12,
      clusterRadius: 48,
      clusterProperties: {
        breakingCount: ['+', ['case', ['get', 'isBreaking'], 1, 0]],
      },
    });
  }

  if (!map.getLayer('vista-clusters')) {
    map.addLayer({
      id: 'vista-clusters',
      type: 'circle',
      source: SOURCE_ID,
      filter: ['has', 'point_count'],
      paint: {
        'circle-color': [
          'case',
          ['>', ['get', 'breakingCount'], 0],
          '#B91C1C',
          ['>=', ['get', 'point_count'], 15],
          '#991B1B',
          '#141210',
        ],
        'circle-radius': ['step', ['get', 'point_count'], 17, 6, 21, 20, 26, 50, 31],
        'circle-stroke-width': 2.5,
        'circle-stroke-color': '#FFFFFF',
      },
    });
  }

  if (!map.getLayer('vista-cluster-count')) {
    map.addLayer({
      id: 'vista-cluster-count',
      type: 'symbol',
      source: SOURCE_ID,
      filter: ['has', 'point_count'],
      layout: {
        'text-field': ['get', 'point_count_abbreviated'],
        'text-font': ['Noto Sans Bold', 'Open Sans Bold', 'Noto Sans Regular'],
        'text-size': 12,
        'text-allow-overlap': true,
      },
      paint: { 'text-color': '#FFFFFF' },
    });
  }

  if (!map.getLayer('vista-unclustered-point')) {
    map.addLayer({
      id: 'vista-unclustered-point',
      type: 'circle',
      source: SOURCE_ID,
      filter: ['!', ['has', 'point_count']],
      paint: {
        'circle-color': ['case', ['get', 'isBreaking'], '#B91C1C', '#141210'],
        'circle-radius': 8,
        'circle-stroke-width': 2.5,
        'circle-stroke-color': '#FFFFFF',
      },
    });
  }

  if (!map.getLayer('vista-unclustered-label')) {
    map.addLayer({
      id: 'vista-unclustered-label',
      type: 'symbol',
      source: SOURCE_ID,
      filter: ['!', ['has', 'point_count']],
      minzoom: 5.2,
      layout: {
        'text-field': ['get', lang === 'vi' ? 'placeNameVi' : 'placeNameEn'],
        'text-font': ['Noto Sans Regular', 'Open Sans Regular'],
        'text-size': 10.5,
        'text-offset': [0, 1.2],
        'text-anchor': 'top',
        'text-optional': true,
      },
      paint: {
        'text-color': '#141210',
        'text-halo-color': '#FFFFFF',
        'text-halo-width': 1.5,
      },
    });
  }
}

export const MapLibreCanvas: React.FC<MapCanvasProps> = ({
  scope,
  styleId,
  lang,
  featureCollection,
  activeArticleId,
  userLocation,
  radiusCenter,
  radiusKm,
  focusTarget,
  onReady,
  onError,
  onBoundsChange,
  onSelectArticleIds,
  onSelectArticleId,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const userMarkerRef = useRef<MapLibreMarker | null>(null);
  const libRef = useRef<typeof import('maplibre-gl') | null>(null);
  const readyFiredRef = useRef(false);
  const errorFiredRef = useRef(false);
  const activeStyleRef = useRef<OpenFreeMapStyleId>(styleId);
  const fcRef = useRef(featureCollection);
  const langRef = useRef(lang);
  const radiusRef = useRef({ center: radiusCenter, km: radiusKm });
  const callbacksRef = useRef({ onReady, onError, onBoundsChange, onSelectArticleIds, onSelectArticleId });

  fcRef.current = featureCollection;
  langRef.current = lang;
  radiusRef.current = { center: radiusCenter, km: radiusKm };
  callbacksRef.current = { onReady, onError, onBoundsChange, onSelectArticleIds, onSelectArticleId };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!detectWebGLSupport()) {
      callbacksRef.current.onError('Trình duyệt không hỗ trợ WebGL cho MapLibre GL.', { skipRetry: true });
      return;
    }

    let cancelled = false;
    let moveTimer: ReturnType<typeof setTimeout> | null = null;
    let loadTimeout: ReturnType<typeof setTimeout> | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let mapInstance: MapLibreMap | null = null;

    readyFiredRef.current = false;
    errorFiredRef.current = false;

    const emitReadyOnce = () => {
      if (cancelled || readyFiredRef.current) return;
      readyFiredRef.current = true;
      if (loadTimeout) clearTimeout(loadTimeout);
      callbacksRef.current.onReady();
    };

    const emitErrorOnce = (msg: string, skipRetry = false) => {
      if (cancelled || errorFiredRef.current) return;
      errorFiredRef.current = true;
      if (loadTimeout) clearTimeout(loadTimeout);
      callbacksRef.current.onError(msg, { skipRetry });
    };

    (async () => {
      try {
        const [maplibreMod, , workerUrlMod] = await Promise.all([
          import('maplibre-gl'),
          import('maplibre-gl/dist/maplibre-gl.css'),
          import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'),
        ]);
        if (cancelled || !containerRef.current) return;

        libRef.current = maplibreMod;
        if (workerUrlMod?.default && typeof maplibreMod.setWorkerUrl === 'function') {
          maplibreMod.setWorkerUrl(workerUrlMod.default);
        }

        const initialCenter = scope === 'vn' ? VIETNAM_DEFAULT_CENTER : WORLD_DEFAULT_CENTER;
        const initialZoom = scope === 'vn' ? VIETNAM_DEFAULT_ZOOM : WORLD_DEFAULT_ZOOM;

        mapInstance = new maplibreMod.Map({
          container: containerRef.current,
          style: OPENFREEMAP_STYLES[activeStyleRef.current].url,
          center: initialCenter,
          zoom: initialZoom,
          minZoom: 1.1,
          maxZoom: 17,
          attributionControl: false,
          dragRotate: false,
          pitchWithRotate: false,
        });
        mapRef.current = mapInstance;

        mapInstance.addControl(
          new maplibreMod.NavigationControl({ showCompass: false, visualizePitch: false }),
          'top-right',
        );
        mapInstance.addControl(new maplibreMod.AttributionControl({ compact: true }), 'bottom-right');

        loadTimeout = setTimeout(() => {
          if (!readyFiredRef.current) {
            emitErrorOnce('OpenFreeMap phản hồi chậm, chuyển sang bản đồ dự phòng OSM.', true);
          }
        }, 12000);

        const pushBounds = () => {
          if (!mapInstance || cancelled) return;
          const b = mapInstance.getBounds();
          const c = mapInstance.getCenter();
          callbacksRef.current.onBoundsChange(
            {
              west: b.getWest(),
              south: b.getSouth(),
              east: b.getEast(),
              north: b.getNorth(),
            },
            [c.lng, c.lat],
            mapInstance.getZoom(),
          );
        };

        const bindLayerInteractions = (map: MapLibreMap) => {
          map.on('click', 'vista-clusters', async (e) => {
            const feature = e.features?.[0];
            if (!feature) return;
            const clusterId = feature.properties?.cluster_id;
            const geom = feature.geometry as GeoJSON.Point;
            const source = map.getSource(SOURCE_ID) as import('maplibre-gl').GeoJSONSource | undefined;
            if (!source || clusterId === undefined) return;

            try {
              const expansionZoom = await source.getClusterExpansionZoom(Number(clusterId));
              map.easeTo({
                center: geom.coordinates as [number, number],
                zoom: Math.min(13, expansionZoom),
                duration: 420,
              });
            } catch {
              // ignore zoom failure
            }

            try {
              const leaves = await source.getClusterLeaves(Number(clusterId), 100, 0);
              const ids = leaves
                .map((l) => String(l.properties?.articleId || ''))
                .filter(Boolean);
              if (ids.length > 0) {
                callbacksRef.current.onSelectArticleIds(
                  ids,
                  langRef.current === 'vi' ? `Cụm ${ids.length} tin tại khu vực này` : `${ids.length} stories in cluster`,
                );
              }
            } catch {
              // ignore leaves failure
            }
          });

          map.on('click', 'vista-unclustered-point', (e) => {
            const feature = e.features?.[0];
            if (!feature) return;
            const articleId = String(feature.properties?.articleId || '');
            if (articleId) {
              callbacksRef.current.onSelectArticleId(articleId);
            }
          });

          map.on('mouseenter', 'vista-clusters', () => {
            map.getCanvas().style.cursor = 'pointer';
          });
          map.on('mouseleave', 'vista-clusters', () => {
            map.getCanvas().style.cursor = '';
          });
          map.on('mouseenter', 'vista-unclustered-point', () => {
            map.getCanvas().style.cursor = 'pointer';
          });
          map.on('mouseleave', 'vista-unclustered-point', () => {
            map.getCanvas().style.cursor = '';
          });
        };

        mapInstance.on('style.load', () => {
          if (!mapInstance || cancelled) return;
          try {
            addVistaLayers(
              mapInstance,
              langRef.current,
              fcRef.current,
              radiusRef.current.center,
              radiusRef.current.km,
            );
            if (interactionsBound) {
              requestAnimationFrame(() => {
                if (mapInstance && !cancelled) callbacksRef.current.onReady();
              });
            }
          } catch (err) {
            emitErrorOnce(err instanceof Error ? err.message : 'Không khởi tạo được lớp dữ liệu bản đồ.');
          }
        });

        let interactionsBound = false;
        mapInstance.on('load', () => {
          if (!mapInstance || cancelled) return;
          if (!interactionsBound) {
            interactionsBound = true;
            bindLayerInteractions(mapInstance);
          }
          pushBounds();
          // Honest map-ready signal: style loaded + WebGL canvas painted at least one frame
          requestAnimationFrame(() => {
            if (mapInstance && !cancelled && mapInstance.isStyleLoaded()) {
              emitReadyOnce();
            }
          });
        });

        // Backup ready signal once all initial tiles finish settling
        mapInstance.once('idle', () => {
          emitReadyOnce();
        });

        let tileErrCount = 0;
        mapInstance.on('error', (ev) => {
          const msg = ev?.error?.message || '';
          // Missing optional glyph variants shouldn't kill the whole map
          if (/glyph|font|sprite/i.test(msg)) return;
          tileErrCount += 1;
          if (!readyFiredRef.current && tileErrCount >= 2) {
            emitErrorOnce(msg || 'Lỗi tải dữ liệu vector từ OpenFreeMap.');
          }
        });

        mapInstance.on('moveend', () => {
          if (moveTimer) clearTimeout(moveTimer);
          moveTimer = setTimeout(pushBounds, 180);
        });

        resizeObserver = new ResizeObserver(() => {
          if (mapInstance && !cancelled) {
            mapInstance.resize();
          }
        });
        resizeObserver.observe(containerRef.current);
      } catch (err) {
        emitErrorOnce(err instanceof Error ? err.message : 'Không thể nạp MapLibre GL JS.', true);
      }
    })();

    return () => {
      cancelled = true;
      if (moveTimer) clearTimeout(moveTimer);
      if (loadTimeout) clearTimeout(loadTimeout);
      if (resizeObserver) resizeObserver.disconnect();
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      if (mapInstance) {
        mapInstance.remove();
        mapInstance = null;
      }
      mapRef.current = null;
    };
  }, []);

  // Switch OpenFreeMap style cleanly without recreating map instance
  useEffect(() => {
    const map = mapRef.current;
    if (!map || activeStyleRef.current === styleId) return;
    activeStyleRef.current = styleId;
    try {
      map.setStyle(OPENFREEMAP_STYLES[styleId].url);
    } catch (err) {
      callbacksRef.current.onError(err instanceof Error ? err.message : 'Không thể đổi style bản đồ.');
    }
  }, [styleId]);

  // Update GeoJSON data whenever filtered articles change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource(SOURCE_ID) as import('maplibre-gl').GeoJSONSource | undefined;
    if (src && typeof src.setData === 'function') {
      src.setData(featureCollection);
    }
  }, [featureCollection]);

  // Update radius circle overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource(RADIUS_SOURCE_ID) as import('maplibre-gl').GeoJSONSource | undefined;
    if (src && typeof src.setData === 'function') {
      src.setData(buildCirclePolygon(radiusCenter || [0, 0], radiusCenter ? radiusKm : 0));
    }
  }, [radiusCenter, radiusKm]);

  // Sync user location marker
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib) return;
    if (!userLocation) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      return;
    }
    if (!userMarkerRef.current) {
      const el = document.createElement('div');
      el.className = 'w-4 h-4 rounded-full bg-[#B91C1C] border-2 border-white shadow-md ring-4 ring-[#B91C1C]/25';
      el.setAttribute('aria-label', lang === 'vi' ? 'Vị trí của bạn' : 'Your location');
      userMarkerRef.current = new lib.Marker({ element: el }).setLngLat(userLocation).addTo(map);
    } else {
      userMarkerRef.current.setLngLat(userLocation);
    }
  }, [userLocation, lang]);

  // Sync active article highlight ring
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.getLayer('vista-unclustered-point')) return;
    try {
      map.setPaintProperty('vista-unclustered-point', 'circle-radius', [
        'case',
        ['==', ['get', 'articleId'], activeArticleId || ''],
        11.5,
        8,
      ]);
      map.setPaintProperty('vista-unclustered-point', 'circle-stroke-width', [
        'case',
        ['==', ['get', 'articleId'], activeArticleId || ''],
        3.5,
        2.5,
      ]);
    } catch {
      // Layer not mounted yet during style swap
    }
  }, [activeArticleId]);

  // Fly/ease when scope or explicit focus target changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    map.easeTo({
      center: focusTarget.coords,
      zoom: focusTarget.zoom ?? map.getZoom(),
      duration: 500,
    });
  }, [focusTarget?.nonce]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[260px] relative bg-[#F4F0E8] dark:bg-[#161412]"
      aria-label={lang === 'vi' ? 'Bản đồ tin tức MapLibre OpenFreeMap' : 'MapLibre OpenFreeMap news map'}
    />
  );
};
