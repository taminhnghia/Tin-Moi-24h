import React, { useState } from 'react';
import { APP_VERSION } from '../lib/version';

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md';
  showWordmark?: boolean;
  showVersion?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showWordmark = true,
  showVersion = true,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const boxSize =
    size === 'xs'
      ? 'w-6 h-6 rounded-md'
      : size === 'sm'
        ? 'w-7 h-7 rounded-md'
        : 'w-7 h-7 sm:w-8 sm:h-8 rounded-lg';

  return (
    <span className="inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0">
      <span
        className={`${boxSize} overflow-hidden bg-[#B91C1C] shrink-0 inline-flex items-center justify-center shadow-xs ring-1 ring-red-900/20`}
        aria-hidden="true"
      >
        {!imgFailed ? (
          <span className="font-sans font-extrabold tracking-tighter text-white text-[10px] sm:text-[11px] leading-none">
            V<span className="text-red-100">24</span>
          </span>
        ) : (
          <span className="font-sans text-[10px] sm:text-[11px] font-extrabold text-white tracking-tight">V</span>
        )}
      </span>
      {showWordmark && (
        <span className="flex flex-col items-start leading-none">
          <span
            className={`font-sans font-extrabold tracking-tight leading-none text-[#141210] dark:text-[#F4F2ED] ${
              size === 'sm' ? 'text-base sm:text-lg' : 'text-[15px] sm:text-[22px]'
            }`}
          >
            VISTA<span className="text-[#B91C1C] dark:text-red-500">24</span>
          </span>
          {showVersion && (
            <span className="mt-0.5 font-mono text-[10px] leading-none font-medium tracking-tight text-stone-500 dark:text-stone-400">
              {APP_VERSION}
            </span>
          )}
        </span>
      )}
    </span>
  );
};
