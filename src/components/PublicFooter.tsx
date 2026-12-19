'use client';

import React from 'react';
import Link from 'next/link';
import { TrendingUp } from 'lucide-react';

export function PublicFooter() {
  return (
    <footer className="mx-auto mt-16 max-w-5xl px-4 pb-12 sm:px-6">
      <div className="glass-card-ios flex flex-col items-center justify-between gap-4 px-6 py-5 text-xs text-zinc-600 sm:flex-row dark:text-zinc-400">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0071E3] text-white dark:bg-[#0A84FF]">
            <TrendingUp className="h-3.5 w-3.5 stroke-[2.4]" />
          </span>
          <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            MargemCerta
          </span>
          <span className="text-zinc-400">·</span>
          <span>Precificação com Markup Divisor</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/como-funciona"
            className="transition hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]"
          >
            Como funciona
          </Link>
          <Link
            href="/canais"
            className="transition hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]"
          >
            Canais
          </Link>
          <Link
            href="/precos"
            className="transition hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]"
          >
            Preços
          </Link>
          <Link
            href="/entrar"
            className="transition hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]"
          >
            Entrar
          </Link>
          <Link
            href="/termos"
            className="transition hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]"
          >
            Termos
          </Link>
          <Link
            href="/privacidade"
            className="transition hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]"
          >
            Privacidade
          </Link>
        </div>
      </div>
    </footer>
  );
}
