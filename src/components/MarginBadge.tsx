'use client';

import React from 'react';
import type { MarginStatus } from '@/lib/types';
import { formatPercent } from '@/lib/pricing';

interface MarginBadgeProps {
  marginPct: number;
  status: MarginStatus;
  showLabel?: boolean;
  size?: 'sm' | 'md';
}

export function MarginBadge({
  marginPct,
  status,
  showLabel = true,
  size = 'sm',
}: MarginBadgeProps) {
  const styles: Record<MarginStatus, string> = {
    healthy:
      'bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:text-emerald-400',
    warning:
      'bg-amber-500/10 text-amber-600 border-amber-500/20 dark:text-amber-400',
    danger:
      'bg-red-500/10 text-red-600 border-red-500/20 dark:text-red-400',
  };

  const dotStyles: Record<MarginStatus, string> = {
    healthy: 'bg-emerald-500',
    warning: 'bg-amber-500',
    danger: 'bg-red-500',
  };

  const label =
    marginPct < 0
      ? 'Prejuízo'
      : status === 'healthy'
        ? 'Saudável'
        : status === 'warning'
          ? 'Atenção'
          : 'Perigo';

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border font-medium tabular-nums ${styles[status]} ${
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotStyles[status]}`} />
      <span>{formatPercent(marginPct)}</span>
      {showLabel && (
        <span className="opacity-80 font-normal">· {label}</span>
      )}
    </span>
  );
}
