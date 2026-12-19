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
      'bg-[#16A34A]/10 text-[#16A34A] dark:bg-[#30D158]/15 dark:text-[#30D158]',
    warning:
      'bg-[#D97706]/10 text-[#D97706] dark:bg-[#FFD60A]/15 dark:text-[#FFD60A]',
    danger:
      'bg-[#DC2626]/10 text-[#DC2626] dark:bg-[#FF453A]/15 dark:text-[#FF453A]',
  };

  const dotStyles: Record<MarginStatus, string> = {
    healthy: 'bg-[#16A34A] dark:bg-[#30D158]',
    warning: 'bg-[#D97706] dark:bg-[#FFD60A]',
    danger: 'bg-[#DC2626] dark:bg-[#FF453A]',
  };

  const label =
    marginPct < 0
      ? 'Prejuízo'
      : status === 'healthy'
        ? 'Saudável'
        : status === 'warning'
          ? 'Atenção'
          : 'Risco';

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-medium tabular-nums ${styles[status]} ${
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotStyles[status]}`} />
      <span>{formatPercent(marginPct)}</span>
      {showLabel && <span className="font-normal opacity-80">· {label}</span>}
    </span>
  );
}
