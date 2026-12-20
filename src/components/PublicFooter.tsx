'use client';

import React from 'react';
import Link from 'next/link';
import { BrandLogo } from '@/components/BrandLogo';

export function PublicFooter() {
  return (
    <footer className="mx-auto mt-16 max-w-5xl px-4 pb-[max(3rem,env(safe-area-inset-bottom))] sm:px-6">
      <div className="glass-card-ios flex flex-col items-center justify-between gap-5 px-5 py-5 text-xs text-zinc-600 sm:flex-row sm:gap-4 sm:px-6 dark:text-zinc-400">
        <div className="flex flex-col items-center gap-1.5 text-center sm:flex-row sm:gap-2 sm:text-left">
          <div className="flex items-center gap-2">
            <BrandLogo size="sm" />
            <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              MargemCerta
            </span>
          </div>
          <span className="hidden text-zinc-400 sm:inline">·</span>
          <span className="text-[11px] text-zinc-500 sm:text-xs dark:text-zinc-400">
            Precificação com Markup Divisor
          </span>
        </div>

        <nav
          aria-label="Links do rodapé"
          className="grid w-full grid-cols-3 gap-x-3 gap-y-2.5 text-center sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:justify-center sm:gap-4"
        >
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
        </nav>
      </div>
    </footer>
  );
}
