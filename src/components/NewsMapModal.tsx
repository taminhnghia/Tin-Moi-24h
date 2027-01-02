import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Crosshair,
  Globe2,
  List,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  RefreshCw,
  Search,
  X,
  AlertCircle,
} from 'lucide-react';
import type { DailyUtilitiesPayload } from './DailyLifeHubModal';
import { MapLibreCanvas } from './map/MapLibreCanvas';
import { LeafletFallbackCanvas } from './map/LeafletFallbackCanvas';
import {
  OPENFREEMAP_STYLES,
  createMapProviderService,
  type MapProviderSnapshot,
  type OpenFreeMapStyleId,
} from '../lib/mapProviderService';
import {
  SMART_MAP_FILTER_META,
  VIETNAM_DEFAULT_CENTER,
  VIETNAM_DEFAULT_ZOOM,
  WORLD_DEFAULT_CENTER,
  WORLD_DEFAULT_ZOOM,
  buildSmartNewsGeoData,
  type GeoBounds,
  type GeoScope,
  type SmartMapFilterId,
  type SmartMapTimeRange,
} from '../lib/smartNewsGeo';
import { formatRelativeTime } from '../lib/i18n';
import type { Lang, NewsArticle } from '../types';

interface NewsMapModalProps {
  open: boolean;
  onClose: () => void;
  articles: NewsArticle[];
  utilities: DailyUtilitiesPayload | null;
  lang: Lang;
  activeMarket?: 'VN' | 'TH' | 'ID';
  onSelectArticle: (article: NewsArticle) => void;
}

const MARKET_MAP_CENTERS: Record<'VN' | 'TH' | 'ID', { coords: [number, number]; zoom: number }> = {
  VN: { coords: VIETNAM_DEFAULT_CENTER, zoom: VIETNAM_DEFAULT_ZOOM },
  TH: { coords: [100.5018, 13.7563], zoom: 6 },
  ID: { coords: [106.8456, -6.2088], zoom: 5 },
};

type FeedTab = 'located' | 'unlocated';
type MobileSheetSnap = 'peek' | 'half' | 'full';

const TIME_RANGE_OPTIONS: { id: SmartMapTimeRange; labelVi: string; labelEn: string }[] = [
  { id: 'all', labelVi: 'Mọi thời điểm', labelEn: 'All time' },
  { id: '6h', labelVi: '6 giờ qua', labelEn: 'Last 6h' },
  { id: '24h', labelVi: '24 giờ qua', labelEn: 'Last 24h' },
  { id: '72h', labelVi: '3 ngày qua', labelEn: 'Last 3d' },
  { id: '7d', labelVi: '7 ngày qua', labelEn: 'Last 7d' },
];

const RADIUS_OPTIONS = [0, 25, 50, 150, 500];

export const NewsMapModal: React.FC<NewsMapModalProps> = ({
  open,
  onClose,
  articles,
  utilities,
  lang,
  activeMarket = 'VN',
  onSelectArticle,
}) => {
  const marketPreset = MARKET_MAP_CENTERS[activeMarket] || MARKET_MAP_CENTERS.VN;
  const isVi = lang === 'vi';
  const providerServiceRef = useRef(createMapProviderService('liberty'));
  const [providerSnap, setProviderSnap] = useState<MapProviderSnapshot>(() =>
    providerServiceRef.current.getSnapshot(),
  );

  const [scope, setScope] = useState<GeoScope>('vn');
  const [filterId, setFilterId] = useState<SmartMapFilterId>('latest');
  const [timeRange, setTimeRange] = useState<SmartMapTimeRange>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchInBounds, setSearchInBounds] = useState(false);
  const [bounds, setBounds] = useState<GeoBounds | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number]>(marketPreset.coords);
  const [radiusKm, setRadiusKm] = useState<number>(0);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [feedTab, setFeedTab] = useState<FeedTab>('located');
  const [mobileView, setMobileView] = useState<'map' | 'list'>('map');
  const [sheetSnap, setSheetSnap] = useState<MobileSheetSnap>('peek');

  const [activeArticleId, setActiveArticleId] = useState<string | null>(null);
  const [clusterSelection, setClusterSelection] = useState<{ ids: string[]; label: string | null } | null>(null);
  const [focusTarget, setFocusTarget] = useState<{ coords: [number, number]; zoom?: number; nonce: number } | null>(
    null,
  );
  const [engineAttemptKey, setEngineAttemptKey] = useState(0);

  const dragStartYRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const nonceRef = useRef(1);

  // Subscribe to MapProviderService state
  useEffect(() => {
    const svc = providerServiceRef.current;
    return svc.subscribe(setProviderSnap);
  }, []);

  // Mark provider loading and recenter viewport when modal opens for active market
  useEffect(() => {
    if (!open) return;
    const svc = providerServiceRef.current;
    if (svc.getSnapshot().status === 'idle') {
      svc.markLoading();
    }
    const preset = MARKET_MAP_CENTERS[activeMarket] || MARKET_MAP_CENTERS.VN;
    setMapCenter(preset.coords);
    nonceRef.current += 1;
    setFocusTarget({ coords: preset.coords, zoom: preset.zoom, nonce: nonceRef.current });
  }, [open, activeMarket]);

  // Close with Escape key
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isFullscreen) {
          setIsFullscreen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isFullscreen, onClose]);

  // Prevent background body scroll while map modal is open
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const radiusCenter: [number, number] | null = radiusKm > 0 ? userLocation || mapCenter : null;

  const geoResult = useMemo(
    () =>
      buildSmartNewsGeoData(articles, {
        filterId,
        timeRange,
        searchInBounds,
        bounds,
        radiusCenter,
        radiusKm,
        query: searchQuery,
      }),
    [articles, filterId, timeRange, searchInBounds, bounds, radiusCenter, radiusKm, searchQuery],
  );

  // Visible list honors cluster selection when user clicks a map cluster
  const visibleLocatedItems = useMemo(() => {
    if (!clusterSelection) return geoResult.located;
    const idSet = new Set(clusterSelection.ids);
    return geoResult.located.filter((item) => idSet.has(item.article.id));
  }, [geoResult.located, clusterSelection]);

  const handleScopeChange = useCallback((nextScope: GeoScope) => {
    setScope(nextScope);
    setClusterSelection(null);
    setSearchInBounds(false);
    const preset = MARKET_MAP_CENTERS[activeMarket] || MARKET_MAP_CENTERS.VN;
    nonceRef.current += 1;
    setFocusTarget({
      coords: nextScope === 'vn' ? preset.coords : WORLD_DEFAULT_CENTER,
      zoom: nextScope === 'vn' ? preset.zoom : WORLD_DEFAULT_ZOOM,
      nonce: nonceRef.current,
    });
  }, [activeMarket]);

  const handleStyleChange = useCallback((nextStyle: OpenFreeMapStyleId) => {
    providerServiceRef.current.switchStyle(nextStyle);
  }, []);

  const handleMapReady = useCallback(() => {
    providerServiceRef.current.markReady();
  }, []);

  const handleMapError = useCallback((message: string, options?: { skipRetry?: boolean }) => {
    const next = providerServiceRef.current.reportProviderError(message, options);
    if (next.status === 'degraded') {
      // Single automatic retry on transient failure
      setEngineAttemptKey((k) => k + 1);
    }
  }, []);

  const handleRetryMap = useCallback(() => {
    providerServiceRef.current.retryPrimary();
    setEngineAttemptKey((k) => k + 1);
  }, []);

  const handleSwitchFallback = useCallback(() => {
    providerServiceRef.current.useLeafletFallback(
      isVi ? 'Chuyển sang OpenStreetMap theo yêu cầu' : 'Switched to OpenStreetMap by user',
    );
  }, [isVi]);

  const handleBoundsChange = useCallback((nextBounds: GeoBounds, center: [number, number]) => {
    setBounds(nextBounds);
    setMapCenter(center);
  }, []);

  const handleSelectArticleIds = useCallback((ids: string[], label: string | null) => {
    setClusterSelection({ ids, label });
    setFeedTab('located');
    setSheetSnap('half');
    if (ids.length === 1) {
      setActiveArticleId(ids[0]);
    }
  }, []);

  const handleSelectArticleId = useCallback((articleId: string) => {
    setActiveArticleId(articleId);
    setClusterSelection(null);
    setFeedTab('located');
    setSheetSnap('half');
  }, []);

  const handleLocateUser = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationNotice(
        isVi ? 'Trình duyệt không hỗ trợ định vị GPS.' : 'Geolocation is not supported on this device.',
      );
      return;
    }
    setLocating(true);
    setLocationNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: [number, number] = [pos.coords.longitude, pos.coords.latitude];
        setUserLocation(coords);
        setLocating(false);
        nonceRef.current += 1;
        setFocusTarget({ coords, zoom: 10, nonce: nonceRef.current });
        if (radiusKm === 0) setRadiusKm(50);
      },
      () => {
        setLocating(false);
        setLocationNotice(
          isVi
            ? 'Không thể lấy vị trí (vui lòng cấp quyền định vị cho trang).'
            : 'Location access denied or unavailable.',
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  }, [isVi, radiusKm]);

  const handleFocusLocatedItem = useCallback((articleId: string, coords: [number, number]) => {
    setActiveArticleId(articleId);
    nonceRef.current += 1;
    setFocusTarget({ coords, zoom: 9, nonce: nonceRef.current });
  }, []);

  // Touch drag handlers for mobile bottom sheet
  const onSheetPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartYRef.current = e.clientY;
  };
  const onSheetPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const dy = e.clientY - dragStartYRef.current;
    dragStartYRef.current = null;
    if (dy < -40) {
      setSheetSnap((s) => (s === 'peek' ? 'half' : 'full'));
    } else if (dy > 40) {
      setSheetSnap((s) => (s === 'full' ? 'half' : 'peek'));
    }
  };

  if (!open) return null;

  const isListOnly = providerSnap.provider === 'list_only';
  const isMapLibre = providerSnap.provider === 'maplibre_openfreemap';
  const isLeaflet = providerSnap.provider === 'leaflet_osm';

  const weatherBadge =
    utilities?.weather && utilities?.city
      ? `${utilities.city.nameVi}: ${Math.round(utilities.weather.tempC)}°C${
          utilities.aqi ? ` · AQI ${Math.round(utilities.aqi.usAqi)}` : ''
        }`
      : null;

  const renderFeedContent = () => (
    <div className="flex flex-col h-full min-h-0">
      {/* Feed search + tab bar */}
      <div className="px-3.5 pt-2.5 pb-2 border-b border-stone-200 dark:border-stone-800 space-y-2 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isVi ? 'Lọc tiêu đề, địa danh, nguồn báo...' : 'Filter headline, place, outlet...'}
            className="w-full h-9 pl-8 pr-8 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#B91C1C]/35"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={isVi ? 'Xoá tìm kiếm' : 'Clear search'}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-4 text-xs">
            <button
              type="button"
              onClick={() => setFeedTab('located')}
              className={`pb-1.5 border-b-2 font-semibold transition-colors tabular-nums ${
                feedTab === 'located'
                  ? 'border-[#B91C1C] text-[#B91C1C] dark:text-[#F87171]'
                  : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              {isVi ? 'Có tọa độ' : 'Mapped'} ({visibleLocatedItems.length})
            </button>
            <button
              type="button"
              onClick={() => setFeedTab('unlocated')}
              className={`pb-1.5 border-b-2 font-semibold transition-colors tabular-nums ${
                feedTab === 'unlocated'
                  ? 'border-[#B91C1C] text-[#B91C1C] dark:text-[#F87171]'
                  : 'border-transparent text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
              }`}
            >
              {isVi ? 'Chưa định vị' : 'Unlocated'} ({geoResult.unlocatedCount})
            </button>
          </div>
          {weatherBadge && (
            <span className="text-[10.5px] text-stone-500 dark:text-stone-400 truncate max-w-[140px]">
              {weatherBadge}
            </span>
          )}
        </div>

        {clusterSelection && feedTab === 'located' && (
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#B91C1C]/8 dark:bg-[#B91C1C]/15 text-[11px] text-[#991B1B] dark:text-[#FCA5A5]">
            <span className="font-medium truncate">
              {clusterSelection.label || (isVi ? 'Đang lọc cụm' : 'Cluster filter')}
            </span>
            <button
              type="button"
              onClick={() => setClusterSelection(null)}
              className="shrink-0 font-semibold underline underline-offset-2"
            >
              {isVi ? 'Xem tất cả' : 'Clear'}
            </button>
          </div>
        )}
      </div>

      {/* Article rows */}
      <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-stone-200/70 dark:divide-stone-800/70 px-3.5">
        {feedTab === 'located' ? (
          visibleLocatedItems.length > 0 ? (
            visibleLocatedItems.slice(0, 80).map((item) => {
              const isSelected = activeArticleId === item.article.id;
              return (
                <div
                  key={item.article.id}
                  onMouseEnter={() => setActiveArticleId(item.article.id)}
                  className={`py-2.5 transition-colors ${
                    isSelected ? 'bg-[#B91C1C]/[0.05] -mx-3.5 px-3.5 border-l-2 border-[#B91C1C]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10.5px] text-stone-500 dark:text-stone-400">
                    <div className="flex items-center gap-1.5 min-w-0 truncate">
                      <button
                        type="button"
                        onClick={() => handleFocusLocatedItem(item.article.id, item.coords)}
                        className="font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline shrink-0"
                        title={isVi ? 'Di chuyển bản đồ tới sự kiện' : 'Pan map to event location'}
                      >
                        {isVi ? item.place.nameVi : item.place.nameEn}
                      </button>
                      <span aria-hidden="true">·</span>
                      <span className="truncate font-medium text-stone-700 dark:text-stone-300">
                        {item.article.sourceName}
                      </span>
                    </div>
                    {item.article.publishedAt && (
                      <span className="shrink-0 tabular-nums">
                        {formatRelativeTime(item.article.publishedAt, lang)}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectArticle(item.article);
                      onClose();
                    }}
                    className="mt-1 w-full text-left flex items-start justify-between gap-2 group"
                  >
                    <p className="font-serif text-[13.5px] font-semibold leading-snug text-stone-900 dark:text-stone-100 group-hover:text-[#B91C1C] dark:group-hover:text-[#F87171] line-clamp-2 transition-colors">
                      {item.article.isBreaking && (
                        <span className="text-[#B91C1C] dark:text-[#F87171] font-sans text-[10px] font-bold uppercase tracking-wide mr-1.5">
                          {isVi ? 'Nóng' : 'Breaking'}
                        </span>
                      )}
                      {isVi ? item.article.titleVi : item.article.titleEn || item.article.titleVi}
                    </p>
                    <ChevronRight className="w-4 h-4 shrink-0 mt-1 text-stone-400 group-hover:text-[#B91C1C] transition-colors" />
                  </button>
                </div>
              );
            })
          ) : (
            <div className="py-10 text-center text-xs text-stone-500 dark:text-stone-400 space-y-2">
              <p>
                {isVi
                  ? 'Không có bài viết có tọa độ khớp bộ lọc hoặc vùng bản đồ hiện tại.'
                  : 'No geolocated stories match the active filters or viewport.'}
              </p>
              {(searchInBounds || radiusKm > 0 || clusterSelection) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInBounds(false);
                    setRadiusKm(0);
                    setClusterSelection(null);
                  }}
                  className="font-semibold text-[#B91C1C] dark:text-[#F87171] underline underline-offset-2"
                >
                  {isVi ? 'Mở rộng phạm vi tìm kiếm' : 'Reset spatial filters'}
                </button>
              )}
            </div>
          )
        ) : geoResult.unlocated.length > 0 ? (
          geoResult.unlocated.slice(0, 80).map((art) => (
            <button
              key={art.id}
              type="button"
              onClick={() => {
                onSelectArticle(art);
                onClose();
              }}
              className="w-full py-2.5 text-left flex items-start justify-between gap-2 group"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[10.5px] text-stone-500 dark:text-stone-400">
                  <span className="font-medium text-stone-700 dark:text-stone-300">{art.sourceName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{isVi ? 'Không nêu địa danh cụ thể' : 'No explicit place'}</span>
                </div>
                <p className="mt-0.5 font-serif text-[13.5px] font-semibold leading-snug text-stone-900 dark:text-stone-100 group-hover:text-[#B91C1C] dark:group-hover:text-[#F87171] line-clamp-2 transition-colors">
                  {isVi ? art.titleVi : art.titleEn || art.titleVi}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 shrink-0 mt-2 text-stone-400 group-hover:text-[#B91C1C] transition-colors" />
            </button>
          ))
        ) : (
          <div className="py-10 text-center text-xs text-stone-500 dark:text-stone-400">
            {isVi
              ? 'Tất cả bài viết phù hợp bộ lọc đều đã được định vị theo địa danh sự kiện.'
              : 'All matching stories have explicit event locations.'}
          </div>
        )}
      </div>

      {/* Honest methodology footer */}
      <div className="px-3.5 py-2 border-t border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-950/60 text-[10px] text-stone-500 dark:text-stone-400 shrink-0 leading-relaxed">
        {isVi
          ? 'Định vị theo địa danh sự kiện trong bài (không dùng trụ sở tòa soạn). Không tự tạo tọa độ giả.'
          : 'Mapped by event place mentioned in each story (never newsroom HQ). No synthetic coordinates.'}
      </div>
    </div>
  );

  const sheetHeightClass =
    sheetSnap === 'full' ? 'h-[78dvh]' : sheetSnap === 'half' ? 'h-[45dvh]' : 'h-[88px]';

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center md:p-4 lg:p-6">
      {/* Backdrop (desktop only) */}
      <button
        type="button"
        onClick={onClose}
        aria-label={isVi ? 'Đóng bản đồ' : 'Close map'}
        className="hidden md:block absolute inset-0 bg-stone-950/60 backdrop-blur-[2px]"
      />

      {/* Modal / Fullscreen Shell */}
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label={isVi ? 'Bản đồ tin tức thông minh VISTA24' : 'VISTA24 Smart News Map'}
        className={`relative z-10 flex flex-col bg-[#FAF8F4] dark:bg-[#0C0B0A] text-stone-950 dark:text-stone-50 overflow-hidden shadow-2xl border border-stone-200 dark:border-stone-800 transition-all ${
          isFullscreen
            ? 'fixed inset-0 w-screen h-[100dvh] rounded-none border-0'
            : 'w-full h-[100dvh] md:h-[88vh] md:max-w-[1380px] md:rounded-2xl'
        }`}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-4 h-12 sm:h-13 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="w-4 h-4 text-[#B91C1C] shrink-0" />
            <h2 className="font-serif text-[15px] sm:text-lg font-bold truncate">
              {isVi ? 'Bản đồ tin tức' : 'Smart News Map'}
            </h2>
            <span className="hidden sm:inline text-[11px] text-stone-500 dark:text-stone-400 tabular-nums shrink-0">
              · {geoResult.locatedCount} {isVi ? 'tin có vị trí' : 'mapped'}
              {geoResult.unlocatedCount > 0 ? ` / ${geoResult.unlocatedCount} ${isVi ? 'chưa định vị' : 'unlocated'}` : ''}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Scope toggle */}
            <div className="inline-flex p-0.5 rounded-lg bg-stone-100 dark:bg-stone-800 text-[11px]">
              <button
                type="button"
                onClick={() => handleScopeChange('vn')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  scope === 'vn'
                    ? 'bg-[#141210] text-white dark:bg-white dark:text-stone-950'
                    : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                <span>{isVi ? 'Việt Nam' : 'VN'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleScopeChange('world')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition-colors ${
                  scope === 'world'
                    ? 'bg-[#141210] text-white dark:bg-white dark:text-stone-950'
                    : 'text-stone-600 dark:text-stone-300'
                }`}
              >
                <Globe2 className="w-3 h-3" />
                <span className="hidden sm:inline">{isVi ? 'Thế giới' : 'World'}</span>
              </button>
            </div>

            {/* Style switcher (desktop, MapLibre primary) */}
            {isMapLibre && (
              <div className="hidden lg:inline-flex p-0.5 rounded-lg bg-stone-100 dark:bg-stone-800 text-[11px]">
                {(Object.keys(OPENFREEMAP_STYLES) as OpenFreeMapStyleId[]).map((sid) => (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => handleStyleChange(sid)}
                    className={`px-2 py-1 rounded-md font-medium transition-colors ${
                      providerSnap.style === sid
                        ? 'bg-white dark:bg-stone-950 text-[#B91C1C] dark:text-[#F87171] shadow-xs'
                        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                    }`}
                  >
                    {OPENFREEMAP_STYLES[sid].labelVi}
                  </button>
                ))}
              </div>
            )}

            {/* Fullscreen toggle (desktop) */}
            <button
              type="button"
              onClick={() => setIsFullscreen((f) => !f)}
              aria-label={
                isFullscreen
                  ? isVi ? 'Thu nhỏ bản đồ' : 'Exit fullscreen'
                  : isVi ? 'Toàn màn hình' : 'Fullscreen'
              }
              title={isFullscreen ? (isVi ? 'Thu nhỏ' : 'Exit fullscreen') : isVi ? 'Toàn màn hình' : 'Fullscreen'}
              className="hidden md:flex w-8 h-8 rounded-lg items-center justify-center text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={isVi ? 'Đóng' : 'Close'}
              className="w-9 h-9 md:w-8 md:h-8 rounded-lg flex items-center justify-center text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Compact Filter Bar */}
        <div className="px-3 sm:px-4 py-2 border-b border-stone-200 dark:border-stone-800 bg-white/90 dark:bg-[#141210]/95 flex flex-wrap items-center gap-2 shrink-0">
          {/* 12 Category Filters — single-line horizontal scroll */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full flex-1 min-w-0">
            {SMART_MAP_FILTER_META.map((f) => {
              const active = filterId === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setFilterId(f.id);
                    setClusterSelection(null);
                  }}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#B91C1C] text-white'
                      : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  {isVi ? f.labelVi : f.labelEn}
                </button>
              );
            })}
          </div>

          {/* Spatial & time controls */}
          <div className="flex items-center gap-1.5 shrink-0 text-[11px]">
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value as SmartMapTimeRange)}
              aria-label={isVi ? 'Khoảng thời gian' : 'Time range'}
              className="h-8 px-2 rounded-md border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200 font-medium focus:outline-none focus:ring-1 focus:ring-[#B91C1C]"
            >
              {TIME_RANGE_OPTIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  {isVi ? t.labelVi : t.labelEn}
                </option>
              ))}
            </select>

            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              aria-label={isVi ? 'Tìm theo bán kính' : 'Search radius'}
              className="h-8 px-2 rounded-md border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200 font-medium focus:outline-none focus:ring-1 focus:ring-[#B91C1C]"
            >
              {RADIUS_OPTIONS.map((km) => (
                <option key={km} value={km}>
                  {km === 0 ? (isVi ? 'Bán kính: Tắt' : 'Radius: Off') : `${km} km`}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setSearchInBounds((v) => !v)}
              className={`hidden sm:inline-flex items-center h-8 px-2.5 rounded-md border font-semibold whitespace-nowrap transition-colors ${
                searchInBounds
                  ? 'border-[#B91C1C] bg-[#B91C1C]/10 text-[#B91C1C] dark:text-[#F87171]'
                  : 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-stone-400'
              }`}
            >
              {isVi ? 'Vùng đang xem' : 'This area'}
            </button>

            <button
              type="button"
              onClick={handleLocateUser}
              disabled={locating}
              aria-label={isVi ? 'Định vị vị trí của tôi' : 'Locate me'}
              title={isVi ? 'Định vị vị trí của tôi' : 'Locate me'}
              className="hidden sm:inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-[#B91C1C] hover:text-[#B91C1C] font-semibold disabled:opacity-50"
            >
              <Crosshair className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`} />
              <span className="hidden lg:inline">{isVi ? 'Định vị' : 'Locate'}</span>
            </button>
          </div>
        </div>

        {/* Non-blocking status/location notice */}
        {(locationNotice || providerSnap.fallbackReason) && (
          <div className="px-3.5 py-1.5 bg-stone-100 dark:bg-stone-900 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2 text-[11px] text-stone-700 dark:text-stone-300 shrink-0">
            <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
              <AlertCircle className="w-3.5 h-3.5 text-[#B91C1C] shrink-0" />
              <span className="truncate">
                {locationNotice ||
                  (isLeaflet
                    ? isVi
                      ? 'Đang dùng bản đồ dự phòng OpenStreetMap (Leaflet).'
                      : 'Using OpenStreetMap fallback (Leaflet).'
                    : providerSnap.fallbackReason)}
              </span>
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {!isMapLibre && (
                <button
                  type="button"
                  onClick={handleRetryMap}
                  className="font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{isVi ? 'Thử OpenFreeMap' : 'Retry primary'}</span>
                </button>
              )}
              {locationNotice && (
                <button
                  type="button"
                  onClick={() => setLocationNotice(null)}
                  className="text-stone-500 hover:text-stone-800 dark:hover:text-stone-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex-1 min-h-0 relative flex flex-col md:flex-row">
          {/* Map Area (hidden on mobile only when user explicitly toggles List mode) */}
          <div
            className={`relative flex-1 min-h-0 bg-[#F4F0E8] dark:bg-[#161412] ${
              mobileView === 'list' ? 'hidden md:block' : 'block'
            }`}
          >
            {isListOnly ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
                <MapIcon className="w-8 h-8 text-stone-400" />
                <p className="text-sm font-semibold text-stone-800 dark:text-stone-200 max-w-sm">
                  {isVi
                    ? 'Không tải được nền bản đồ trực tuyến. Danh sách tin vẫn hoạt động bình thường.'
                    : 'Map tiles are currently unavailable. The news feed remains fully accessible.'}
                </p>
                <button
                  type="button"
                  onClick={handleRetryMap}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Thử tải lại bản đồ' : 'Retry map'}</span>
                </button>
              </div>
            ) : isMapLibre ? (
              <MapLibreCanvas
                key={`ml-${engineAttemptKey}`}
                scope={scope}
                styleId={providerSnap.style}
                lang={lang}
                featureCollection={geoResult.featureCollection}
                activeArticleId={activeArticleId}
                selectedPlaceId={null}
                userLocation={userLocation}
                radiusCenter={radiusCenter}
                radiusKm={radiusKm}
                focusTarget={focusTarget}
                onReady={handleMapReady}
                onError={handleMapError}
                onBoundsChange={handleBoundsChange}
                onSelectArticleIds={handleSelectArticleIds}
                onSelectArticleId={handleSelectArticleId}
              />
            ) : (
              <LeafletFallbackCanvas
                key={`lf-${engineAttemptKey}`}
                scope={scope}
                styleId={providerSnap.style}
                lang={lang}
                featureCollection={geoResult.featureCollection}
                locatedItems={geoResult.located}
                activeArticleId={activeArticleId}
                selectedPlaceId={null}
                userLocation={userLocation}
                radiusCenter={radiusCenter}
                radiusKm={radiusKm}
                focusTarget={focusTarget}
                onReady={handleMapReady}
                onError={handleMapError}
                onBoundsChange={handleBoundsChange}
                onSelectArticleIds={handleSelectArticleIds}
                onSelectArticleId={handleSelectArticleId}
              />
            )}

            {/* Honest loading indicator — disappears ONLY when map reports real ready */}
            {!isListOnly && providerSnap.status !== 'ready' && (
              <div className="pointer-events-none absolute top-3 left-3 z-20 px-3 py-1.5 rounded-lg bg-white/95 dark:bg-[#141210]/95 border border-stone-200 dark:border-stone-700 shadow-sm text-[11px] font-medium text-stone-700 dark:text-stone-200 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#B91C1C] animate-pulse" />
                <span>
                  {providerSnap.status === 'degraded'
                    ? isVi ? 'Đang thử kết nối lại...' : 'Retrying map...'
                    : isVi ? 'Đang tải bản đồ...' : 'Loading map...'}
                </span>
              </div>
            )}

            {/* Discrete desktop provider switch helper */}
            {!isListOnly && (
              <div className="hidden md:flex absolute bottom-2 left-2 z-20 items-center gap-2 px-2.5 py-1 rounded-md bg-white/90 dark:bg-[#141210]/90 border border-stone-200/80 dark:border-stone-700/80 text-[10px] text-stone-600 dark:text-stone-300 shadow-xs">
                <span className="font-semibold">
                  {isMapLibre ? `OpenFreeMap (${OPENFREEMAP_STYLES[providerSnap.style].labelVi})` : 'OpenStreetMap'}
                </span>
                <span aria-hidden="true">·</span>
                {isMapLibre ? (
                  <button
                    type="button"
                    onClick={handleSwitchFallback}
                    className="hover:text-[#B91C1C] underline underline-offset-2"
                  >
                    {isVi ? 'Dùng OSM' : 'Use OSM'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRetryMap}
                    className="hover:text-[#B91C1C] underline underline-offset-2"
                  >
                    {isVi ? 'Dùng OpenFreeMap' : 'Use OpenFreeMap'}
                  </button>
                )}
              </div>
            )}

            {/* Mobile floating controls (>= 44px touch targets) */}
            <div className="md:hidden absolute top-3 left-3 z-20 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleLocateUser}
                disabled={locating}
                aria-label={isVi ? 'Định vị' : 'Locate'}
                className="w-11 h-11 rounded-full bg-white dark:bg-[#141210] border border-stone-200 dark:border-stone-700 shadow-md flex items-center justify-center text-stone-800 dark:text-stone-100 active:scale-95"
              >
                <Crosshair className={`w-5 h-5 ${locating ? 'animate-spin text-[#B91C1C]' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setMobileView('list')}
                aria-label={isVi ? 'Xem danh sách' : 'List view'}
                className="w-11 h-11 rounded-full bg-[#141210] dark:bg-white text-white dark:text-stone-950 shadow-md flex items-center justify-center active:scale-95"
              >
                <List className="w-5 h-5" />
              </button>
            </div>

            <div className="md:hidden absolute top-3 right-14 z-20">
              <button
                type="button"
                onClick={() => setSearchInBounds((v) => !v)}
                className={`h-10 px-3 rounded-full shadow-md text-[11px] font-semibold border transition-colors ${
                  searchInBounds
                    ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                    : 'bg-white/95 dark:bg-[#141210]/95 text-stone-900 dark:text-stone-100 border-stone-200 dark:border-stone-700'
                }`}
              >
                {isVi ? 'Vùng này' : 'This area'}
              </button>
            </div>

            {/* Mobile swipeable bottom sheet */}
            <div
              className={`md:hidden absolute inset-x-0 bottom-0 z-30 flex flex-col bg-[#FAF8F4] dark:bg-[#12100E] border-t border-stone-200 dark:border-stone-800 rounded-t-2xl shadow-[0_-8px_24px_rgba(0,0,0,0.16)] transition-[height] duration-200 ${sheetHeightClass}`}
            >
              <div
                onPointerDown={onSheetPointerDown}
                onPointerUp={onSheetPointerUp}
                onClick={() =>
                  setSheetSnap((s) => (s === 'peek' ? 'half' : s === 'half' ? 'full' : 'peek'))
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSheetSnap((s) => (s === 'peek' ? 'half' : 'peek'));
                  }
                }}
                className="flex flex-col items-center justify-center py-2 px-4 cursor-grab active:cursor-grabbing shrink-0 select-none touch-none"
              >
                <span className="w-10 h-1 rounded-full bg-stone-300 dark:bg-stone-600 mb-1.5" />
                <div className="w-full flex items-center justify-between text-xs font-semibold">
                  <span className="tabular-nums">
                    {visibleLocatedItems.length} {isVi ? 'tin trên bản đồ' : 'mapped stories'}
                    {geoResult.unlocatedCount > 0 && (
                      <span className="text-stone-500 dark:text-stone-400 font-normal">
                        {' '}· +{geoResult.unlocatedCount} {isVi ? 'chưa định vị' : 'unlocated'}
                      </span>
                    )}
                  </span>
                  {sheetSnap === 'full' ? (
                    <ChevronDown className="w-4 h-4 text-stone-500" />
                  ) : (
                    <ChevronUp className="w-4 h-4 text-stone-500" />
                  )}
                </div>
              </div>
              {sheetSnap !== 'peek' && <div className="flex-1 min-h-0">{renderFeedContent()}</div>}
            </div>
          </div>

          {/* Mobile full-screen list mode */}
          {mobileView === 'list' && (
            <div className="md:hidden flex-1 min-h-0 flex flex-col bg-[#FAF8F4] dark:bg-[#0C0B0A]">
              <div className="px-3.5 py-2 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between shrink-0">
                <span className="text-xs font-semibold">
                  {isVi ? 'Danh sách tin tức' : 'Story List'}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileView('map')}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#141210] dark:bg-white text-white dark:text-stone-950 text-xs font-semibold"
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Mở bản đồ' : 'Map view'}</span>
                </button>
              </div>
              <div className="flex-1 min-h-0">{renderFeedContent()}</div>
            </div>
          )}

          {/* Desktop Synchronized Feed Sidebar */}
          <aside className="hidden md:flex md:flex-col w-[340px] lg:w-[390px] border-l border-stone-200 dark:border-stone-800 bg-[#FAF8F4] dark:bg-[#12100E] min-h-0 shrink-0">
            {renderFeedContent()}
          </aside>
        </div>
      </div>
    </div>
  );
};
