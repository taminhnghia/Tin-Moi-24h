import React, { useState } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md';
  showWordmark?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md', showWordmark = true }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const boxSize = size === 'sm' ? 'w-7 h-7 rounded-md' : 'w-8 h-8 rounded-lg';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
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
        <span
          className={`font-serif font-bold tracking-tight text-red-700 dark:text-red-500 ${
            size === 'sm' ? 'text-lg' : 'text-xl sm:text-2xl'
          }`}
        >
          TinMới24
        </span>
      )}
    </span>
  );
};
