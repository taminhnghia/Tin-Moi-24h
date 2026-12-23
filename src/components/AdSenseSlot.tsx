import React, { useEffect, useMemo, useRef } from 'react';
import { ExternalLink } from 'lucide-react';
import { AdSenseSettings, Lang } from '../types';
import { t } from '../lib/i18n';
import {
  DEFAULT_AD_PLACEMENTS,
  LEGACY_TO_PLACEMENT_ID,
  detectClientDevice,
  isAdminOrExcludedPath,
  isProductionAdHost,
  isValidPublisherId,
  isValidSlotId,
  loadAdSenseScriptOnce,
  readConsentChoice,
  type AdPlacementId,
  type LegacyPlacementKey,
} from '../lib/monetization';

export interface ActiveDirectCampaignLite {
  id: string;
  advertiserName: string;
  title: string;
  type: 'banner' | 'sponsored_article';
  placementId: AdPlacementId;
  imageUrl: string;
  targetUrl: string;
  sponsorLabel: string;
  summary: string;
  categories?: string[];
}

interface AdSenseSlotProps {
  config: AdSenseSettings;
  placement: LegacyPlacementKey | AdPlacementId;
  lang: Lang;
  className?: string;
  category?: string;
  directCampaign?: ActiveDirectCampaignLite | null;
  previewInAdmin?: boolean;
  slotIdOverride?: string;
  enabledOverride?: boolean;
  disabledCategories?: string[];
  disabledDevices?: ('desktop' | 'mobile' | 'tablet')[];
  pageExclusions?: string[];
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export const AdSenseSlot: React.FC<AdSenseSlotProps> = ({
  config,
  placement,
  lang,
  className = '',
  category,
  directCampaign = null,
  previewInAdmin = false,
  slotIdOverride,
  enabledOverride,
  disabledCategories = [],
  disabledDevices = [],
  pageExclusions = [],
}) => {
  const pushedRef = useRef(false);
  const trackedImpRef = useRef<string | null>(null);

  const placementId: AdPlacementId = useMemo(() => {
    if (placement in LEGACY_TO_PLACEMENT_ID) {
      return LEGACY_TO_PLACEMENT_ID[placement as LegacyPlacementKey];
    }
    return placement as AdPlacementId;
  }, [placement]);

  const meta = useMemo(
    () => DEFAULT_AD_PLACEMENTS.find((p) => p.id === placementId) || DEFAULT_AD_PLACEMENTS[0],
    [placementId],
  );

  const legacySlotMap: Record<AdPlacementId, string> = {
    homepage_top: config.topBannerSlot,
    homepage_infeed: config.inFeedSlot,
    desktop_sidebar: config.sidebarSlot,
    category_infeed: config.inFeedSlot,
    article_incontent: config.inArticleSlot,
    article_bottom: config.inArticleSlot,
    footer_banner: config.topBannerSlot,
    mobile_responsive: config.inFeedSlot,
  };

  const slotId = (slotIdOverride ?? legacySlotMap[placementId] ?? '').trim();
  const isProdHost = typeof window !== 'undefined' ? isProductionAdHost(window.location.hostname) : false;
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const device = detectClientDevice();
  const consent = typeof window !== 'undefined' ? readConsentChoice() : 'unset';

  const isExcluded =
    !previewInAdmin &&
    (isAdminOrExcludedPath(pathname, [...meta.pageExclusions, ...pageExclusions]) ||
      (category ? disabledCategories.includes(category) : false) ||
      disabledDevices.includes(device) ||
      (meta.deviceTarget !== 'all' && meta.deviceTarget !== device));

  const slotEnabled = (enabledOverride ?? true) && config.enabled && !isExcluded;

  const hasDirectAd =
    slotEnabled &&
    directCampaign &&
    directCampaign.placementId === placementId &&
    (!directCampaign.categories?.length || !category || directCampaign.categories.includes(category));

  const isLiveAdSense =
    !previewInAdmin &&
    !hasDirectAd &&
    slotEnabled &&
    isProdHost &&
    !config.testMode &&
    isValidPublisherId(config.publisherId) &&
    isValidSlotId(slotId) &&
    consent !== 'rejected';

  useEffect(() => {
    if (!hasDirectAd || !directCampaign || previewInAdmin) return;
    if (trackedImpRef.current === directCampaign.id) return;
    trackedImpRef.current = directCampaign.id;
    void fetch('/api/monetization/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ campaignId: directCampaign.id, event: 'impression' }),
    }).catch(() => {
      // ignore network error
    });
  }, [hasDirectAd, directCampaign, previewInAdmin]);

  useEffect(() => {
    if (!isLiveAdSense) return;
    loadAdSenseScriptOnce(config.publisherId);
    if (!pushedRef.current) {
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        pushedRef.current = true;
      } catch {
        // Safely deferred if Google script hasn't finished initializing
      }
    }
  }, [isLiveAdSense, config.publisherId, slotId]);

  const handleDirectClick = () => {
    if (!directCampaign || previewInAdmin) return;
    void fetch('/api/monetization/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ campaignId: directCampaign.id, event: 'click' }),
      keepalive: true,
    }).catch(() => {
      // ignore
    });
  };

  // Never render fake placeholders or ads on dev/preview/admin/excluded pages
  if (!hasDirectAd && !isLiveAdSense && !previewInAdmin) {
    return null;
  }

  if (hasDirectAd && directCampaign) {
    return (
      <aside
        aria-label={directCampaign.sponsorLabel || (lang === 'vi' ? 'Nội dung tài trợ' : 'Sponsored')}
        style={{ minHeight: `${meta.minHeightPx}px` }}
        className={`border border-amber-300/70 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/15 rounded-xl p-3.5 flex flex-col gap-2 ${className}`}
      >
        <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider font-semibold text-amber-800 dark:text-amber-300">
          <span>{directCampaign.sponsorLabel || (lang === 'vi' ? 'Tài trợ · Sponsored' : 'Sponsored')}</span>
          <span>{directCampaign.advertiserName}</span>
        </div>
        <a
          href={directCampaign.targetUrl || '#'}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={handleDirectClick}
          className="flex flex-col sm:flex-row items-start gap-3 group"
        >
          {directCampaign.imageUrl && (
            <img
              src={directCampaign.imageUrl}
              alt={directCampaign.title}
              loading="lazy"
              className="w-full sm:w-36 h-24 object-cover rounded-lg border border-stone-200 dark:border-stone-800 shrink-0"
            />
          )}
          <div className="min-w-0 space-y-1">
            <p className="font-serif text-sm font-bold text-[#141210] dark:text-[#F4F2ED] group-hover:text-[#B91C1C] transition-colors leading-snug">
              {directCampaign.title}
            </p>
            {directCampaign.summary && (
              <p className="text-xs text-stone-600 dark:text-stone-400 line-clamp-2">{directCampaign.summary}</p>
            )}
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
              {lang === 'vi' ? 'Tìm hiểu thêm' : 'Learn more'}
              <ExternalLink className="w-3 h-3" />
            </span>
          </div>
        </a>
      </aside>
    );
  }

  if (isLiveAdSense) {
    return (
      <aside
        aria-label={t(lang, 'sponsoredAd')}
        style={{ minHeight: `${meta.minHeightPx}px` }}
        className={`border border-stone-200/80 dark:border-stone-800/80 bg-stone-50/70 dark:bg-stone-900/40 rounded-xl px-3 py-2 flex flex-col justify-between overflow-hidden ${className}`}
      >
        <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-stone-400 dark:text-stone-500">
          <span>{lang === 'vi' ? 'Quảng cáo' : 'Advertisement'}</span>
          <span className="font-mono">{placementId}</span>
        </div>
        <div className="my-1.5 overflow-hidden">
          <ins
            className="adsbygoogle block"
            data-ad-client={config.publisherId}
            data-ad-slot={slotId}
            data-ad-format={meta.format}
            data-full-width-responsive="true"
            {...(consent === 'non_personalized' ? { 'data-npa': '1' } : {})}
          />
        </div>
      </aside>
    );
  }

  // Strictly Admin-only preview box
  return (
    <aside
      aria-label={t(lang, 'sponsoredAd')}
      style={{ minHeight: `${meta.minHeightPx}px` }}
      className={`border border-dashed border-stone-300 dark:border-stone-700 bg-stone-100/60 dark:bg-stone-900/50 rounded-xl p-4 flex flex-col justify-between ${className}`}
    >
      <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-stone-500 dark:text-stone-400">
        <span>{lang === 'vi' ? 'Xem trước Admin · Không hiển thị ở Dev/Preview' : 'Admin Preview · Hidden in Dev/Preview'}</span>
        <span className="font-mono">{placementId}</span>
      </div>
      <div className="text-center py-3">
        <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">
          {lang === 'vi' ? meta.labelVi : meta.labelEn} ({meta.responsiveSize})
        </p>
        <p className="text-[11px] font-mono text-stone-500 dark:text-stone-400 mt-1">
          {config.publisherId || 'Unset'} · slot:{slotId || 'auto/unset'}
        </p>
      </div>
    </aside>
  );
};
