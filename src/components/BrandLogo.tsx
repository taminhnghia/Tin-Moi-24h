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
        : 'w-8 h-8 rounded-lg';

  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
      <span
        className={`${boxSize} overflow-hidden bg-red-700 shrink-0 inline-flex items-center justify-center shadow-xs ring-1 ring-red-900/15`}
      >
        {!imgFailed ? (
          <img
            src="/logo-512.png"
            alt="TinMới24"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="font-serif text-xs font-bold text-stone-50 tracking-tight">24</span>
        )}
      </span>
      {showWordmark && (
        <span className="flex flex-col items-start leading-none">
          <span
            className={`font-serif font-bold tracking-tight leading-none text-red-700 dark:text-red-500 ${
              size === 'sm' ? 'text-base sm:text-lg' : 'text-lg sm:text-2xl'
            }`}
          >
            TinMới24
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
