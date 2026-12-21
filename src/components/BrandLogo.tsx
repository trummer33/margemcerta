import React, { useId } from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 'h-6 w-6',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
} as const;

/**
 * Logo MargemCerta v4 — Monograma geométrico "M" de alta nitidez.
 * Projetado especificamente para leitura cristalina em 24px–32px (sidebar/favicon)
 * e 180px (Apple Touch Icon): base dark-navy de alto contraste, haste esquerda
 * em branco puro e lâmina direita ascendente em esmeralda vibrante simbolizando lucro líquido.
 */
export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `mc-bg-${uid}`;
  const rimId = `mc-rim-${uid}`;
  const rightId = `mc-right-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      shapeRendering="geometricPrecision"
      className={`shrink-0 ${SIZE_MAP[size]} ${className}`}
    >
      <defs>
        <linearGradient
          id={bgId}
          x1="0"
          y1="0"
          x2="64"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="55%" stopColor="#0B1933" />
          <stop offset="100%" stopColor="#0B3B8C" />
        </linearGradient>
        <linearGradient
          id={rimId}
          x1="0"
          y1="0"
          x2="64"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#34D399" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient
          id={rightId}
          x1="31"
          y1="46"
          x2="51"
          y2="13"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#059669" />
          <stop offset="50%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#6EE7B7" />
        </linearGradient>
      </defs>

      {/* Crisp squircle base */}
      <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} />

      {/* Fine specular rim border */}
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        stroke={`url(#${rimId})`}
        strokeWidth="2"
      />

      {/* Left crisp white pillar + downward stroke */}
      <path
        d="M13 47V17.5C13 15.2 15.7 13.9 17.5 15.3L32 26.8V39.2L22.5 31.4V47C22.5 48.7 21.1 50 19.5 50H16C14.3 50 13 48.7 13 47Z"
        fill="#FFFFFF"
      />

      {/* Right ascending emerald blade (higher peak = growing margin) */}
      <path
        d="M32 26.8L46.5 14.3C48.3 12.8 51 14 51 16.4V47C51 48.7 49.7 50 48 50H44.5C42.9 50 41.5 48.7 41.5 47V28.4L32 39.2V26.8Z"
        fill={`url(#${rightId})`}
      />

      {/* Crisp center divider highlight for instant readability */}
      <path
        d="M32 26.8L41.5 18.6V28.4L32 39.2V26.8Z"
        fill="#A7F3D0"
        fillOpacity="0.22"
      />
    </svg>
  );
}
