import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 'h-6 w-6',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
} as const;

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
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
          id="mcLogoBg"
          x1="6"
          y1="4"
          x2="58"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0A84FF" />
          <stop offset="55%" stopColor="#0071E3" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient
          id="mcLogoShine"
          x1="12"
          y1="6"
          x2="48"
          y2="42"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#mcLogoBg)" />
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
      <path
        d="M10 8H54C56.2 8 58 9.8 58 12V28C44 24 22 24 6 32V12C6 9.8 7.8 8 10 8Z"
        fill="url(#mcLogoShine)"
      />
      <path
        d="M16 42L26 32L34 38L48 22"
        stroke="#FFFFFF"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M39 22H48V31"
        stroke="#FFFFFF"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="48" cy="22" r="2.5" fill="#34D399" />
    </svg>
  );
}
