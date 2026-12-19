import React, { useEffect, useRef } from 'react';
import { AdSenseSettings, Lang } from '../types';
import { t } from '../lib/i18n';

interface AdSenseSlotProps {
  config: AdSenseSettings;
  placement: 'topBanner' | 'inFeed' | 'sidebar' | 'inArticle';
  lang: Lang;
  className?: string;
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

const SLOT_DIMENSIONS: Record<
  AdSenseSlotProps['placement'],
  { labelVi: string; labelEn: string; minHeight: string; format: string }
> = {
  topBanner: {
    labelVi: 'Banner đầu trang (728×90 / Responsive)',
    labelEn: 'Leaderboard Banner (728×90 / Responsive)',
    minHeight: 'min-h-[92px]',
    format: 'horizontal',
  },
  inFeed: {
    labelVi: 'Quảng cáo xen kẽ dòng tin (In-Feed)',
    labelEn: 'Native In-Feed Unit',
    minHeight: 'min-h-[116px]',
    format: 'fluid',
  },
  sidebar: {
    labelVi: 'Khối cột bên (300×250)',
    labelEn: 'Sidebar Rectangle (300×250)',
    minHeight: 'min-h-[220px]',
    format: 'rectangle',
  },
  inArticle: {
    labelVi: 'Quảng cáo trong bài viết (In-Article)',
    labelEn: 'In-Article Native Ad',
    minHeight: 'min-h-[120px]',
    format: 'fluid',
  },
};

function isValidLivePublisherId(pubId: string): boolean {
  return /^ca-pub-\d{16}$/.test(pubId) && pubId !== 'ca-pub-0000000000000000';
}

export const AdSenseSlot: React.FC<AdSenseSlotProps> = ({
  config,
  placement,
  lang,
  className = '',
}) => {
  const pushedRef = useRef(false);

  const slotMap: Record<AdSenseSlotProps['placement'], string> = {
    topBanner: config.topBannerSlot,
    inFeed: config.inFeedSlot,
    sidebar: config.sidebarSlot,
    inArticle: config.inArticleSlot,
  };

  const slotId = slotMap[placement];
  const isLive = config.enabled && !config.testMode && isValidLivePublisherId(config.publisherId) && Boolean(slotId);
  const meta = SLOT_DIMENSIONS[placement];

  useEffect(() => {
    if (!isLive) return;

    const existingScript = document.querySelector<HTMLScriptElement>('script[data-tinmoi-adsense="true"]');
    if (!existingScript) {
      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.dataset.tinmoiAdsense = 'true';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        config.publisherId
      )}`;
      document.head.appendChild(script);
    }

    if (!pushedRef.current) {
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        pushedRef.current = true;
      } catch {
        // AdSense push safely deferred if script not yet loaded
      }
    }
  }, [isLive, config.publisherId, slotId]);

  if (!config.enabled) return null;

  const isPlaceholderTopBanner =
    placement === 'topBanner' && !isLive;

  if (isPlaceholderTopBanner) {
    return (
      <aside
        aria-label={t(lang, 'sponsoredAd')}
        className={`border border-dashed border-stone-200 dark:border-stone-800 bg-stone-100/50 dark:bg-stone-900/40 rounded-lg px-3 py-1.5 flex items-center justify-between gap-3 text-[11px] text-stone-500 dark:text-stone-400 ${className}`}
      >
        <span className="truncate">
          {t(lang, 'sponsoredAd')} · {lang === 'vi' ? 'Vị trí Banner 728×90 (chế độ thử nghiệm CMS)' : '728×90 Top Banner (CMS preview)'}
        </span>
        <span className="font-mono tabular-nums text-[10px] opacity-75 shrink-0">
          {slotId ? `#${slotId}` : t(lang, 'adSlotLabel')}
        </span>
      </aside>
    );
  }

  return (
    <aside
      aria-label={t(lang, 'sponsoredAd')}
      className={`border border-stone-200 dark:border-stone-800 bg-stone-100/70 dark:bg-stone-900/60 rounded-xl p-4 flex flex-col justify-between ${meta.minHeight} ${className}`}
    >
      <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400">
        <span className="font-medium tracking-wide">{t(lang, 'sponsoredAd')}</span>
        <span className="font-mono tabular-nums text-[11px] opacity-80">
          {slotId ? `#${slotId}` : t(lang, 'adSlotLabel')}
        </span>
      </div>

      {isLive ? (
        <div className="my-2 overflow-hidden">
          <ins
            className="adsbygoogle block"
            data-ad-client={config.publisherId}
            data-ad-slot={slotId}
            data-ad-format={meta.format}
            data-full-width-responsive="true"
          />
        </div>
      ) : (
        <div className="my-2 flex flex-col items-center justify-center text-center py-3">
          <p className="text-xs font-medium text-stone-700 dark:text-stone-300">
            {lang === 'vi' ? meta.labelVi : meta.labelEn}
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1 font-mono tabular-nums">
            {config.publisherId || 'ca-pub-0000000000000000'} · {lang === 'vi' ? 'Chế độ thử nghiệm CMS' : 'CMS Preview Mode'}
          </p>
        </div>
      )}
    </aside>
  );
};
