import React, { useEffect, useState } from 'react';
import { Newspaper } from 'lucide-react';
import { CategoryId } from '../types';
import heroHcmcSkyline from '../assets/images/hero_hcmc_skyline_1797437850604.jpg';
import newsCultureHanoi from '../assets/images/news_culture_hanoi_1797437852541.jpg';
import newsEconomyPort from '../assets/images/news_economy_port_1797437850638.jpg';
import newsSportsStadium from '../assets/images/news_sports_stadium_1797437854547.jpg';
import newsTechSemiconductor from '../assets/images/news_tech_semiconductor_1797437853606.jpg';

const CATEGORY_FALLBACKS: Record<CategoryId, string> = {
  'thoi-su': heroHcmcSkyline,
  'the-gioi': heroHcmcSkyline,
  'kinh-doanh': newsEconomyPort,
  'bat-dong-san': heroHcmcSkyline,
  'cong-nghe': newsTechSemiconductor,
  'xe': newsEconomyPort,
  'the-thao': newsSportsStadium,
  'giai-tri': newsCultureHanoi,
  'phap-luat': heroHcmcSkyline,
  'giao-duc': newsTechSemiconductor,
  'suc-khoe': newsCultureHanoi,
  'du-lich': newsCultureHanoi,
};

const PRESS_CDN_PROXY_SUFFIXES = [
  'vnecdn.net',
  'vnexpress.net',
  'tuoitre.vn',
  'tuoitrecdn.com',
  'thanhnien.vn',
  'thanhnien.com.vn',
  'dantri.com.vn',
  'vietnamnet.vn',
  'vnncdn.net',
  'mediacdn.vn',
  'cafefcdn.com',
  'cafefcdn.vn',
  'cafebizcdn.com',
  'cafebizcdn.vn',
  'vneconomy.vn',
  'vietstock.vn',
  'kenh14cdn.com',
  'genkcdn.vn',
  'sohacdn.com',
  'afamilycdn.com',
  'vtcnews.vn',
  'vtv.vn',
  'nld.com.vn',
  'sggp.org.vn',
  'epicdn.me',
  'laodong.vn',
  'tienphong.vn',
  'plo.vn',
];

function shouldUsePressProxyFirst(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    return PRESS_CDN_PROXY_SUFFIXES.some((s) => host === s || host.endsWith(`.${s}`));
  } catch {
    return false;
  }
}

interface EditorialImageProps {
  src?: string;
  alt: string;
  category: CategoryId;
  className?: string;
  priority?: boolean;
  preferProxy?: boolean;
  allowStockFallback?: boolean;
}

export const EditorialImage: React.FC<EditorialImageProps> = ({
  src,
  alt,
  category,
  className = 'w-full h-full object-cover',
  priority = false,
  preferProxy = false,
  allowStockFallback = true,
}) => {
  const fallbackSrc = CATEGORY_FALLBACKS[category] || CATEGORY_FALLBACKS['thoi-su'];
  const rawClean = src && src.trim() ? src.trim() : '';
  // Normalize legacy '/src/assets/images/...' fallback strings emitted by server RSS cache
  const isLegacyLocalFallback = rawClean.startsWith('/src/assets/images/');
  const cleanSrc = isLegacyLocalFallback ? '' : rawClean;
  const isExternal = /^https?:\/\//i.test(cleanSrc);
  const useProxyFirst = isExternal && (preferProxy || shouldUsePressProxyFirst(cleanSrc));

  const initialStage: 'direct' | 'proxy' | 'fallback' = !cleanSrc
    ? 'fallback'
    : useProxyFirst
      ? 'proxy'
      : 'direct';

  const [stage, setStage] = useState<'direct' | 'proxy' | 'fallback'>(initialStage);
  const [failedCompletely, setFailedCompletely] = useState(false);

  useEffect(() => {
    setStage(initialStage);
    setFailedCompletely(false);
  }, [cleanSrc, fallbackSrc, initialStage]);

  const currentSrc =
    stage === 'direct' && cleanSrc
      ? cleanSrc
      : stage === 'proxy' && cleanSrc
        ? `/api/news/image-proxy?url=${encodeURIComponent(cleanSrc)}`
        : allowStockFallback
          ? fallbackSrc
          : '';

  if (failedCompletely || !currentSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-stone-200 to-stone-300 dark:from-stone-800 dark:to-stone-900 text-stone-500 dark:text-stone-400 p-4 text-center ${className}`}
      >
        <Newspaper className="w-7 h-7 mb-2 opacity-60" />
        <span className="text-xs font-serif line-clamp-2 max-w-[200px]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : 'auto'}
      className={`${className} bg-stone-200/60 dark:bg-stone-800/60`}
      onError={() => {
        if (useProxyFirst) {
          if (stage === 'proxy' && isExternal) {
            setStage('direct');
          } else if (stage !== 'fallback' && allowStockFallback) {
            setStage('fallback');
          } else {
            setFailedCompletely(true);
          }
        } else if (stage === 'direct' && isExternal) {
          setStage('proxy');
        } else if (stage !== 'fallback' && allowStockFallback) {
          setStage('fallback');
        } else {
          setFailedCompletely(true);
        }
      }}
    />
  );
};
