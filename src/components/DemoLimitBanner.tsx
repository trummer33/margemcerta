'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export function DemoLimitBanner() {
  const {
    activePlanTier,
    planLimits,
    products,
    demoExportsUsed,
    openLeadModal,
  } = useApp();

  // Hide once upgraded to unlimited tiers (Pro / Multi-Loja)
  if (
    planLimits.maxProducts === null &&
    planLimits.maxExportsPerMonth === null
  ) {
    return null;
  }

  return (
    <div className="no-print mb-5 flex flex-col gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2.5 sm:items-center">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-500 sm:mt-0">
          <Sparkles className="h-3.5 w-3.5" />
        </div>
        <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
          <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
            {planLimits.label}:
          </strong>{' '}
          <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
            {products.length}/{planLimits.maxProducts} SKUs
          </span>{' '}
          e{' '}
          <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
            {demoExportsUsed}/{planLimits.maxExportsPerMonth} exportações
          </span>{' '}
          utilizadas.{' '}
          {activePlanTier === 'demo'
            ? 'Assine um plano para liberar SKUs e exportações ilimitadas.'
            : 'Faça upgrade para o Pro para remover todos os limites.'}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Link
          href="/precos"
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          Ver Planos
        </Link>
        <button
          type="button"
          onClick={() => openLeadModal('pro')}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
        >
          Falar com Comercial
          <ArrowRight className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
