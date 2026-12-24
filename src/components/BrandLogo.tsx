import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}
const SIZE_MAP = {sm: 'h-6 w-6', md:'h-8 w-8', lg:'h-10 w-10'} as const;

/** Dois ângulos e uma faixa central representam a margem sob controle. */
export function BrandLogo({size='md',className=''}:BrandLogoProps) {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" aria-hidden="true" className={`shrink-0 ${SIZE_MAP[size]} ${className}`}>
    <path d="M20 13H28L13 32L28 51H20L5 32Z" className="fill-[#0B1F38] dark:fill-[#F7F8F5]" />
    <path d="M36 13H44L59 32L44 51H36L51 32Z" className="fill-[#087E73] dark:fill-[#32D5B0]" />
    <path d="M23 27H41V37H23Z" className="fill-[#087E73] dark:fill-[#32D5B0]" />
  </svg>;
}
