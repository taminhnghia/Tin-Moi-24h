import React, { useEffect, useRef } from 'react';
import { OSM_ATTRIBUTION, OSM_TILE_URL } from '../../lib/mapProviderService';
import {
  VIETNAM_DEFAULT_CENTER,
  VIETNAM_DEFAULT_ZOOM,
  WORLD_DEFAULT_CENTER,
  WORLD_DEFAULT_ZOOM,
  clusterGeolocatedArticles,
  getVietnamSovereigntyGeoJson,
  type GeolocatedArticle,
} from '../../lib/smartNewsGeo';
import type { MapCanvasProps } from './MapLibreCanvas';
import type * as LTypes from 'leaflet';

interface LeafletFallbackCanvasProps extends MapCanvasProps {
  locatedItems: GeolocatedArticle[];
}

export const LeafletFallbackCanvas: React.FC<LeafletFallbackCanvasProps> = ({
  scope,
  lang,
  locatedItems,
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
  const mapRef = useRef<LTypes.Map | null>(null);
  const leafletRef = useRef<typeof LTypes | null>(null);
  const clusterLayerRef = useRef<LTypes.LayerGroup | null>(null);
  const radiusLayerRef = useRef<LTypes.Circle | null>(null);
  const userMarkerRef = useRef<LTypes.CircleMarker | null>(null);
  const zoomRef = useRef<number>(scope === 'vn' ? VIETNAM_DEFAULT_ZOOM : WORLD_DEFAULT_ZOOM);
  const readyFiredRef = useRef(false);
  const tileErrorsRef = useRef(0);
  const locatedRef = useRef(locatedItems);
  const langRef = useRef(lang);
  const activeIdRef = useRef(activeArticleId);
  const callbacksRef = useRef({ onReady, onError, onBoundsChange, onSelectArticleIds, onSelectArticleId });

  locatedRef.current = locatedItems;
  langRef.current = lang;
  activeIdRef.current = activeArticleId;
  callbacksRef.current = { onReady, onError, onBoundsChange, onSelectArticleIds, onSelectArticleId };

  const renderMarkers = () => {
    const L = leafletRef.current;
    const layer = clusterLayerRef.current;
    const map = mapRef.current;
    if (!L || !layer || !map) return;

    layer.clearLayers();
    const groups = clusterGeolocatedArticles(locatedRef.current, map.getZoom());

    for (const grp of groups) {
      const [lng, lat] = grp.coords;
      const hasBreaking = grp.items.some((x) => x.article.isBreaking);
      const isSelected = grp.items.some((x) => x.article.id === activeIdRef.current);

      if (grp.isCluster) {
        const size = grp.items.length >= 20 ? 42 : grp.items.length >= 6 ? 36 : 30;
        const bg = hasBreaking ? '#B91C1C' : '#141210';
        const icon = L.divIcon({
          className: 'vista-leaflet-cluster',
          html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};color:#fff;border:2.5px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.28);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;font-family:monospace;">${grp.items.length}</div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });
        const marker = L.marker([lat, lng], { icon });
        marker.on('click', () => {
          map.setView([lat, lng], Math.min(13, map.getZoom() + 2), { animate: true });
          const ids = grp.items.map((x) => x.article.id);
          const lbl = langRef.current === 'vi' ? `${grp.placeLabelVi} (${ids.length})` : `${grp.placeLabelEn} (${ids.length})`;
          callbacksRef.current.onSelectArticleIds(ids, lbl);
        });
        marker.addTo(layer);
      } else {
        const single = grp.items[0];
        const marker = L.circleMarker([lat, lng], {
          radius: isSelected ? 10 : 7.5,
          fillColor: hasBreaking ? '#B91C1C' : '#141210',
          color: '#FFFFFF',
          weight: isSelected ? 3.5 : 2.5,
          fillOpacity: 0.95,
        });
        marker.bindTooltip(
          langRef.current === 'vi' ? single.place.nameVi : single.place.nameEn,
          { direction: 'top', offset: [0, -8] },
        );
        marker.on('click', () => {
          callbacksRef.current.onSelectArticleId(single.article.id);
        });
        marker.addTo(layer);
      }
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let moveTimer: ReturnType<typeof setTimeout> | null = null;
    let loadTimeout: ReturnType<typeof setTimeout> | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let mapInstance: LTypes.Map | null = null;

    readyFiredRef.current = false;
    tileErrorsRef.current = 0;

    const emitReadyOnce = () => {
      if (cancelled || readyFiredRef.current) return;
      readyFiredRef.current = true;
      if (loadTimeout) clearTimeout(loadTimeout);
      callbacksRef.current.onReady();
    };

    (async () => {
      try {
        const [leafletMod] = await Promise.all([
          import('leaflet'),
          import('leaflet/dist/leaflet.css'),
        ]);
        if (cancelled || !containerRef.current) return;

        const L = (leafletMod.default || leafletMod) as typeof LTypes;
        leafletRef.current = L;

        const center = scope === 'vn' ? VIETNAM_DEFAULT_CENTER : WORLD_DEFAULT_CENTER;
        const zoom = scope === 'vn' ? Math.round(VIETNAM_DEFAULT_ZOOM) : Math.max(2, Math.round(WORLD_DEFAULT_ZOOM));

        mapInstance = L.map(containerRef.current, {
          center: [center[1], center[0]],
          zoom,
          minZoom: 2,
          maxZoom: 17,
          zoomControl: true,
          attributionControl: true,
        });
        mapRef.current = mapInstance;

        const tileLayer = L.tileLayer(OSM_TILE_URL, {
          attribution: OSM_ATTRIBUTION,
          maxZoom: 18,
          crossOrigin: true,
        });

        let tilesLoaded = 0;
        tileLayer.on('tileload', () => {
          tilesLoaded += 1;
          if (tilesLoaded >= 1) emitReadyOnce();
        });
        tileLayer.on('tileerror', () => {
          tileErrorsRef.current += 1;
          if (tileErrorsRef.current >= 6 && tilesLoaded === 0 && !cancelled) {
            if (loadTimeout) clearTimeout(loadTimeout);
            callbacksRef.current.onError('Không tải được nền bản đồ OpenStreetMap.', { skipRetry: true });
          }
        });
        tileLayer.addTo(mapInstance);

        // Accurate Vietnam archipelago sovereignty labels (Hoang Sa & Truong Sa)
        const sov = getVietnamSovereigntyGeoJson();
        for (const feat of sov.features) {
          const [lng, lat] = feat.geometry.coordinates;
          const label = String(feat.properties?.[langRef.current === 'vi' ? 'labelVi' : 'labelEn'] || '').replace(/\n/g, '<br/>');
          L.circleMarker([lat, lng], {
            radius: 3.5,
            fillColor: '#B91C1C',
            color: '#FFFFFF',
            weight: 1.5,
            fillOpacity: 0.9,
            interactive: false,
          }).addTo(mapInstance);
          L.marker([lat, lng], {
            interactive: false,
            icon: L.divIcon({
              className: 'vista-vn-sov-label',
              html: `<div style="white-space:nowrap;text-align:center;transform:translate(-50%,8px);font-size:10px;font-weight:600;color:#991B1B;text-shadow:0 0 3px #fff,0 0 3px #fff;">${label}</div>`,
              iconSize: [0, 0],
            }),
          }).addTo(mapInstance);
        }

        clusterLayerRef.current = L.layerGroup().addTo(mapInstance);
        renderMarkers();

        const pushBounds = () => {
          if (!mapInstance || cancelled) return;
          const b = mapInstance.getBounds();
          const c = mapInstance.getCenter();
          zoomRef.current = mapInstance.getZoom();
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
          renderMarkers();
        };

        mapInstance.whenReady(() => {
          setTimeout(() => {
            if (mapInstance && !cancelled) mapInstance.invalidateSize();
          }, 80);
          pushBounds();
        });

        mapInstance.on('moveend zoomend', () => {
          if (moveTimer) clearTimeout(moveTimer);
          moveTimer = setTimeout(pushBounds, 180);
        });

        loadTimeout = setTimeout(() => {
          if (!readyFiredRef.current && tilesLoaded === 0) {
            callbacksRef.current.onError('OpenStreetMap phản hồi chậm hoặc đang ngoại tuyến.', { skipRetry: true });
          } else {
            emitReadyOnce();
          }
        }, 8500);

        resizeObserver = new ResizeObserver(() => {
          if (mapInstance && !cancelled) {
            mapInstance.invalidateSize({ animate: false });
          }
        });
        resizeObserver.observe(containerRef.current);
      } catch (err) {
        if (loadTimeout) clearTimeout(loadTimeout);
        callbacksRef.current.onError(err instanceof Error ? err.message : 'Không thể nạp Leaflet fallback.', {
          skipRetry: true,
        });
      }
    })();

    return () => {
      cancelled = true;
      if (moveTimer) clearTimeout(moveTimer);
      if (loadTimeout) clearTimeout(loadTimeout);
      if (resizeObserver) resizeObserver.disconnect();
      if (mapInstance) {
        mapInstance.remove();
        mapInstance = null;
      }
      mapRef.current = null;
      clusterLayerRef.current = null;
      radiusLayerRef.current = null;
      userMarkerRef.current = null;
    };
  }, []);

  // Re-render clusters when data or selection changes
  useEffect(() => {
    renderMarkers();
  }, [locatedItems, activeArticleId, lang]);

  // Update radius circle overlay
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;
    if (radiusLayerRef.current) {
      radiusLayerRef.current.remove();
      radiusLayerRef.current = null;
    }
    if (radiusCenter && radiusKm > 0) {
      radiusLayerRef.current = L.circle([radiusCenter[1], radiusCenter[0]], {
        radius: radiusKm * 1000,
        color: '#B91C1C',
        weight: 1.5,
        dashArray: '6 4',
        fillColor: '#B91C1C',
        fillOpacity: 0.08,
      }).addTo(map);
    }
  }, [radiusCenter, radiusKm]);

  // Sync user location marker
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;
    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }
    if (userLocation) {
      userMarkerRef.current = L.circleMarker([userLocation[1], userLocation[0]], {
        radius: 7,
        fillColor: '#B91C1C',
        color: '#FFFFFF',
        weight: 2.5,
        fillOpacity: 1,
      })
        .bindTooltip(lang === 'vi' ? 'Vị trí của bạn' : 'Your location')
        .addTo(map);
    }
  }, [userLocation, lang]);

  // Pan/zoom when scope or explicit focus target changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    map.setView([focusTarget.coords[1], focusTarget.coords[0]], focusTarget.zoom ?? map.getZoom(), {
      animate: true,
    });
  }, [focusTarget?.nonce]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[260px] relative bg-[#F4F0E8] dark:bg-[#161412]"
      aria-label={lang === 'vi' ? 'Bản đồ tin tức dự phòng Leaflet OpenStreetMap' : 'Leaflet OpenStreetMap fallback news map'}
    />
  );
};
