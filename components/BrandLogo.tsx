import { useState } from 'react';

export const BRAND_LOGO_SRC = '/assets/aistudio/Removal-365_2d2f3d01.png';

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
}

const SIZE_CONFIG = {
  xs: {
    box: 'w-8 h-8 rounded-lg p-1',
    text: 'text-base',
    gap: 'gap-2',
  },
  sm: {
    box: 'w-10 h-10 rounded-xl p-1',
    text: 'text-xl',
    gap: 'gap-2.5',
  },
  md: {
    box: 'w-11 h-11 rounded-xl p-1.5',
    text: 'text-2xl',
    gap: 'gap-3',
  },
  lg: {
    box: 'w-14 h-14 sm:w-16 sm:h-16 rounded-2xl p-1.5',
    text: 'text-2xl sm:text-3xl',
    gap: 'gap-3.5',
  },
} as const;

export function BrandLogo({
  size = 'md',
  showWordmark = true,
  subtitle,
}: BrandLogoProps) {
  const [imgError, setImgError] = useState(false);
  const cfg = SIZE_CONFIG[size];

  return (
    <div className={`inline-flex items-center ${cfg.gap} whitespace-nowrap shrink-0 select-none`}>
      <div
        className={`${cfg.box} relative bg-gradient-to-b from-[#1E212B] via-[#151821] to-[#0E1016] border border-white/[0.13] ring-1 ring-[#C81E2B]/35 shadow-[0_6px_18px_-6px_rgba(200,30,43,0.6)] flex items-center justify-center shrink-0 overflow-hidden`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-[#C81E2B]/18 to-transparent"
        />
        {!imgError ? (
          <img
            src={BRAND_LOGO_SRC}
            alt="شعار لمّتنا"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="relative z-10 w-full h-full object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]"
          />
        ) : (
          <svg
            viewBox="0 0 36 48"
            fill="none"
            className="relative z-10 w-full h-full"
            aria-hidden="true"
          >
            <path
              d="M4 24C4 12.5 10.3 6 18 6C25.7 6 32 12.5 32 24C27.5 21 23 19.8 18 19.8C13 19.8 8.5 21 4 24Z"
              fill="#C81E2B"
              stroke="#0B0C10"
              strokeWidth="1.8"
            />
            <path
              d="M7 27.5C10.8 25 14.4 24 18 24C21.6 24 25.2 25 29 27.5C26.5 31.8 23.2 34 20 34.8V43H16V34.8C12.8 34 9.5 31.8 7 27.5Z"
              fill="#FFFFFF"
              stroke="#0B0C10"
              strokeWidth="1.4"
            />
          </svg>
        )}
      </div>

      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span className={`font-display font-extrabold tracking-tight text-white ${cfg.text}`}>
            لمّتنا
          </span>
          {subtitle && (
            <span className="text-[11px] font-medium text-zinc-400 mt-1">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
