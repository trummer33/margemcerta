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
        <button
          type="button"
          onClick={() => openLeadModal('essencial')}
          className="text-xs font-medium text-[#087E73] transition hover:opacity-80 dark:text-[#5EEAD4]"
        >
          Falar com comercial
        </button>
        <Link
          href="/precos"
          className="text-xs font-semibold text-[#0071E3] transition hover:opacity-80 dark:text-[#0A84FF]"
        >
          {activePlanTier === 'demo'
            ? 'Assinar Essencial (R$ 79/mês) →'
            : 'Ver planos →'}
        </Link>
      </div>
    </div>
  );
}
