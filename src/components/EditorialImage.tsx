import React, { useEffect, useState } from 'react';
import { Newspaper } from 'lucide-react';
import { CategoryId } from '../types';

const CATEGORY_FALLBACKS: Record<CategoryId, string> = {
  'thoi-su': '/src/assets/images/hero_hcmc_skyline_1797437850604.jpg',
  'the-gioi': '/src/assets/images/hero_hcmc_skyline_1797437850604.jpg',
  'kinh-doanh': '/src/assets/images/news_economy_port_1797437850638.jpg',
  'bat-dong-san': '/src/assets/images/hero_hcmc_skyline_1797437850604.jpg',
  'cong-nghe': '/src/assets/images/news_tech_semiconductor_1797437853606.jpg',
  'xe': '/src/assets/images/news_economy_port_1797437850638.jpg',
  'the-thao': '/src/assets/images/news_sports_stadium_1797437854547.jpg',
  'giai-tri': '/src/assets/images/news_culture_hanoi_1797437852541.jpg',
  'phap-luat': '/src/assets/images/hero_hcmc_skyline_1797437850604.jpg',
  'giao-duc': '/src/assets/images/news_tech_semiconductor_1797437853606.jpg',
  'suc-khoe': '/src/assets/images/news_culture_hanoi_1797437852541.jpg',
  'du-lich': '/src/assets/images/news_culture_hanoi_1797437852541.jpg',
};

interface EditorialImageProps {
  src?: string;
  alt: string;
  category: CategoryId;
  className?: string;
}

export const EditorialImage: React.FC<EditorialImageProps> = ({
  src,
  alt,
  category,
  className = 'w-full h-full object-cover',
}) => {
  const fallbackSrc = CATEGORY_FALLBACKS[category] || CATEGORY_FALLBACKS['thoi-su'];
  const [currentSrc, setCurrentSrc] = useState<string>(src && src.trim() ? src : fallbackSrc);
  const [failedCompletely, setFailedCompletely] = useState(false);

  useEffect(() => {
    setCurrentSrc(src && src.trim() ? src : fallbackSrc);
    setFailedCompletely(false);
  }, [src, fallbackSrc]);

  if (failedCompletely) {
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
      loading="lazy"
      className={className}
      onError={() => {
        if (currentSrc !== fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        } else {
          setFailedCompletely(true);
        }
      }}
    />
  );
};
