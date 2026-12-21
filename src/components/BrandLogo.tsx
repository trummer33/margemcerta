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
 * Logo MargemCerta v3 — Monograma "M" formado por 3 facetas geométricas sólidas
 * (lâmina esquerda em branco cristalino, dobra central em azul-gelo translúcido
 * e lâmina direita ascendente em gradiente esmeralda simbolizando margem líquida).
 */
export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `mc-bg-${uid}`;
  const sheenId = `mc-sheen-${uid}`;
  const leftId = `mc-left-${uid}`;
  const rightId = `mc-right-${uid}`;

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
          x1="8"
          y1="4"
          x2="56"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#111827" />
          <stop offset="55%" stopColor="#0B2545" />
          <stop offset="100%" stopColor="#0055C4" />
        </linearGradient>
        <radialGradient
          id={sheenId}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(20 12) rotate(48) scale(44)"
        >
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.35" />
          <stop offset="60%" stopColor="#0071E3" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <linearGradient
          id={leftId}
          x1="14"
          y1="16"
          x2="34"
          y2="48"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient
          id={rightId}
          x1="31"
          y1="42"
          x2="50"
          y2="14"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="55%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#A7F3D0" />
        </linearGradient>
      </defs>

      {/* Squircle container */}
      <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} />
      <rect width="64" height="64" rx="16" fill={`url(#${sheenId})`} />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        stroke="#FFFFFF"
        strokeOpacity="0.18"
        strokeWidth="1.5"
      />

      {/* Left pillar + descending diagonal of the "M" */}
      <path
        d="M14 47V19.5C14 17.6 16.2 16.5 17.7 17.7L32 29.2V39.2L22.5 31.4V47C22.5 48.1 21.6 49 20.5 49H16C14.9 49 14 48.1 14 47Z"
        fill={`url(#${leftId})`}
      />

      {/* Right ascending margin blade + pillar of the "M" */}
      <path
        d="M32 29.2L46.3 15.8C47.8 14.4 50 15.5 50 17.5V47C50 48.1 49.1 49 48 49H43.5C42.4 49 41.5 48.1 41.5 47V29.8L32 39.2V29.2Z"
        fill={`url(#${rightId})`}
      />

      {/* Subtle specular edge at the valley */}
      <path
        d="M32 29.2L41.5 20.3V29.8L32 39.2V29.2Z"
        fill="#FFFFFF"
        fillOpacity="0.16"
      />
    </svg>
  );
}
