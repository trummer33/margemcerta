'use client';

import React from 'react';
import Link from 'next/link';
import { useApp } from '@/context/AppContext';

export function DemoLimitBanner() {
  const {
    activePlanTier,
    planLimits,
    products,
    demoExportsUsed,
    openLeadModal,
  } = useApp();

  if (
    planLimits.maxProducts === null &&
    planLimits.maxExportsPerMonth === null
  ) {
    return null;
  }

  return (
    <div className="no-print glass-panel mb-6 flex flex-col gap-3 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-zinc-600 dark:text-zinc-400">
        <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
          {planLimits.label}:
        </span>{' '}
        <span className="font-mono tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
          {products.length}/{planLimits.maxProducts} SKUs
        </span>{' '}
        ·{' '}
        <span className="font-mono tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
          {demoExportsUsed}/{planLimits.maxExportsPerMonth} exportações
        </span>
        {activePlanTier === 'demo' ? ' no modo avaliação.' : '.'}
      </p>

      <div className="flex shrink-0 items-center gap-3">
        <Link
          href="/precos"
          className="text-xs font-medium text-zinc-600 transition hover:text-[#1D1D1F] dark:text-zinc-400 dark:hover:text-[#F5F5F7]"
        >
          Ver planos
        </Link>
        <button
          type="button"
          onClick={() => openLeadModal('pro')}
          className="text-xs font-medium text-[#0071E3] transition hover:opacity-80 dark:text-[#0A84FF]"
        >
          Falar com comercial →
        </button>
      </div>
    </div>
  );
}
