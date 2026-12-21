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
 * Logo autoral MargemCerta: squircle estilo Apple com monograma geométrico "M"
 * formado por duas colunas de margem e um arco ascendente com ponto esmeralda de lucro.
 */
export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `mc-bg-${uid}`;
  const glassId = `mc-glass-${uid}`;
  const accentId = `mc-accent-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 drop-shadow-sm ${SIZE_MAP[size]} ${className}`}
    >
      <defs>
        <linearGradient
          id={bgId}
          x1="4"
          y1="4"
          x2="60"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="48%" stopColor="#0055C4" />
          <stop offset="100%" stopColor="#0071E3" />
        </linearGradient>
        <linearGradient
          id={glassId}
          x1="10"
          y1="4"
          x2="44"
          y2="38"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient
          id={accentId}
          x1="34"
          y1="44"
          x2="50"
          y2="16"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#A7F3D0" />
        </linearGradient>
      </defs>

      {/* Squircle base */}
      <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        stroke="#FFFFFF"
        strokeOpacity="0.22"
        strokeWidth="1.5"
      />

      {/* Liquid Glass top highlight */}
      <path
        d="M12 6H52C55.3 6 58 8.7 58 12V26C43 22 21 22 6 30V12C6 8.7 8.7 6 12 6Z"
        fill={`url(#${glassId})`}
      />

      {/* Geometric "M" monogram — left & center strokes */}
      <path
        d="M16 46V21.5C16 19.6 18.3 18.6 19.7 19.9L32 32.5L44.3 19.9C45.7 18.6 48 19.6 48 21.5V46"
        stroke="#FFFFFF"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Emerald margin accent on the right pillar + profit dot */}
      <path
        d="M32 32.5L48 17.5"
        stroke={`url(#${accentId})`}
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      <circle cx="48" cy="17.5" r="3.4" fill="#34D399" />
    </svg>
  );
}
