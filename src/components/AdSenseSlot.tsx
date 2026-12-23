import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { AdSenseSettings, Lang } from '../types';
import { t } from '../lib/i18n';
import { useConsentState } from '../lib/consent';
import {
  DEFAULT_AD_PLACEMENTS,
  LEGACY_TO_PLACEMENT_ID,
  detectClientDevice,
  hasAdConsent,
  isAdminOrExcludedPath,
  isProductionAdHost,
  isSafeExternalUrl,
  isValidPublisherId,
  isValidSlotId,
  isWithinSchedule,
  loadAdSenseScriptOnce,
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
  startDate?: string;
  endDate?: string;
}

interface AdSenseSlotProps {
  config: AdSenseSettings;
  placement: LegacyPlacementKey | AdPlacementId;
  lang: Lang;
  className?: string;
  category?: string;
  directCampaign?: ActiveDirectCampaignLite | null;
  previewInAdmin?: boolean;
  globalEnabled?: boolean;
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
  globalEnabled = true,
  slotIdOverride,
  enabledOverride,
  disabledCategories = [],
  disabledDevices = [],
  pageExclusions = [],
}) => {
  const insRef = useRef<HTMLModElement | null>(null);
  const directCardRef = useRef<HTMLElement | null>(null);
  const trackedImpRef = useRef<string | null>(null);
  const [adUnfilled, setAdUnfilled] = useState(false);

  // Reactive centralized consent state — never fires ads when consent is 'unset' or 'rejected'
  const consentSnapshot = useConsentState();
  const consent = consentSnapshot.ads;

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

  const isExcluded =
    !previewInAdmin &&
    (isAdminOrExcludedPath(pathname, [...meta.pageExclusions, ...pageExclusions]) ||
      (category ? disabledCategories.includes(category) : false) ||
      disabledDevices.includes(device) ||
      (meta.deviceTarget !== 'all' && meta.deviceTarget !== device));

  // Global emergency kill switch disables BOTH direct and AdSense units immediately
  const slotEnabled = globalEnabled && (enabledOverride ?? true) && config.enabled && !isExcluded;

  const hasSafeDirectCampaign =
    slotEnabled &&
    directCampaign &&
    directCampaign.placementId === placementId &&
    isWithinSchedule(directCampaign.startDate, directCampaign.endDate) &&
    isSafeExternalUrl(directCampaign.targetUrl) &&
    (!directCampaign.categories?.length || !category || directCampaign.categories.includes(category));

  const isLiveAdSense =
    !previewInAdmin &&
    !hasSafeDirectCampaign &&
    slotEnabled &&
    isProdHost &&
    !config.testMode &&
    isValidPublisherId(config.publisherId) &&
    isValidSlotId(slotId) &&
    hasAdConsent(consent);

  // Reset unfilled state when navigating to a different slot
  useEffect(() => {
    setAdUnfilled(false);
  }, [placementId, slotId]);

  // Viewability-based impression tracking for Direct Campaigns (>=50% visible for >=1000ms)
  useEffect(() => {
    if (!hasSafeDirectCampaign || !directCampaign || previewInAdmin) return;
    if (trackedImpRef.current === directCampaign.id) return;
    const node = directCardRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    let timer: number | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          if (timer === null) {
            timer = window.setTimeout(() => {
              if (trackedImpRef.current === directCampaign.id) return;
              trackedImpRef.current = directCampaign.id;
              void fetch('/api/monetization/track', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  campaignId: directCampaign.id,
                  event: 'impression',
                  viewable: true,
                }),
              }).catch(() => {
                // ignore network error
              });
              observer.disconnect();
            }, 1000);
          }
        } else if (timer !== null) {
          window.clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: [0.5] },
    );

    observer.observe(node);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [hasSafeDirectCampaign, directCampaign, previewInAdmin]);

  // Load AdSense once with explicit consent & guard against duplicate pushes during React navigation
  useEffect(() => {
    if (!isLiveAdSense) return;
    const loaded = loadAdSenseScriptOnce(config.publisherId, { consent, globalEnabled });
    if (!loaded) return;

    const insEl = insRef.current;
    if (!insEl) return;

    // Observe AdSense unfilled attribute to collapse cleanly without layout jitter
    const observer = new MutationObserver(() => {
      if (insEl.getAttribute('data-ad-status') === 'unfilled') {
        setAdUnfilled(true);
      }
    });
    observer.observe(insEl, { attributes: true, attributeFilter: ['data-ad-status'] });

    const alreadyInitialized =
      insEl.dataset.vistaPushed === slotId ||
      insEl.getAttribute('data-adsbygoogle-status') === 'done';

    if (!alreadyInitialized) {
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        insEl.dataset.vistaPushed = slotId;
      } catch {
        // Safely deferred if Google script hasn't finished initializing
      }
    }

    return () => {
      observer.disconnect();
    };
  }, [isLiveAdSense, config.publisherId, slotId, consent, globalEnabled]);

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

  // Never render fake placeholders or ads on dev/preview/admin/excluded/unfilled pages
  if ((!hasSafeDirectCampaign && !isLiveAdSense && !previewInAdmin) || (isLiveAdSense && adUnfilled)) {
    return null;
  }

  if (hasSafeDirectCampaign && directCampaign) {
    const isSponsored = directCampaign.type === 'sponsored_article';
    const safeImg = directCampaign.imageUrl && isSafeExternalUrl(directCampaign.imageUrl) ? directCampaign.imageUrl : '';
    return (
      <aside
        ref={directCardRef}
        aria-label={directCampaign.sponsorLabel || (lang === 'vi' ? 'Nội dung tài trợ' : 'Sponsored')}
        style={{ minHeight: `${meta.minHeightPx}px` }}
        className={`border border-amber-300/70 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/15 rounded-xl p-3.5 flex flex-col gap-2 ${className}`}
      >
        <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider font-semibold text-amber-800 dark:text-amber-300">
          <span>
            {directCampaign.sponsorLabel ||
              (isSponsored
                ? lang === 'vi'
                  ? 'Bài viết tài trợ · Sponsored'
                  : 'Sponsored Article'
                : lang === 'vi'
                  ? 'Quảng cáo tài trợ'
                  : 'Sponsored')}
          </span>
          <span className="truncate">{directCampaign.advertiserName}</span>
        </div>
        <a
          href={directCampaign.targetUrl}
          target="_blank"
          rel="noopener noreferrer sponsored nofollow"
          onClick={handleDirectClick}
          className="flex flex-col sm:flex-row items-start gap-3 group"
        >
          {safeImg && (
            <img
              src={safeImg}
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
            ref={insRef}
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

  // Strictly Admin-only wireframe preview (never fires network/ad requests)
  return (
    <aside
      aria-label={t(lang, 'sponsoredAd')}
      style={{ minHeight: `${meta.minHeightPx}px` }}
      className={`border border-dashed border-stone-300 dark:border-stone-700 bg-stone-100/60 dark:bg-stone-900/50 rounded-xl p-4 flex flex-col justify-between ${className}`}
    >
      <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-stone-500 dark:text-stone-400">
        <span>
          {lang === 'vi'
            ? 'Xem trước Admin · Không gửi yêu cầu AdSense'
            : 'Admin Wireframe · Zero AdSense Requests'}
        </span>
        <span className="font-mono">{placementId}</span>
      </div>
      <div className="text-center py-3">
        <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">
          {lang === 'vi' ? meta.labelVi : meta.labelEn} ({meta.responsiveSize})
        </p>
        <p className="text-[11px] font-mono text-stone-500 dark:text-stone-400 mt-1">
          {config.publisherId || 'Unset'} · slot:{slotId || 'unset'} · global:{globalEnabled ? 'ON' : 'OFF'}
        </p>
      </div>
    </aside>
  );
};
