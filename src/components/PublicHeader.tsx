'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Calculator, Menu, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { BrandLogo } from '@/components/BrandLogo';
import { LazyMiniSimulatorSheet } from '@/components/LazyMiniSimulatorSheet';
import { ThemeSwitch } from '@/components/ThemeSwitch';

const PUBLIC_NAV = [
  { href: '/como-funciona', label: 'Como funciona' },
  { href: '/canais', label: 'Canais' },
  { href: '/precos', label: 'Preços' },
];

interface PublicHeaderProps {
  onOpenSimulator?: () => void;
  homeLayout?: boolean;
  manageOwnSheet?: boolean;
}

export function PublicHeader({
  onOpenSimulator,
  homeLayout = false,
  manageOwnSheet = true,
}: PublicHeaderProps) {
  const pathname = usePathname();
  const { isAuthenticated } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const handleOpenSimulator = () => {
    setMobileMenuOpen(false);
    if (onOpenSimulator) {
      onOpenSimulator();
    } else {
      setSheetOpen(true);
    }
  };

  return (
    <>
      <header className="no-print sticky top-3 z-40 mx-auto w-full max-w-6xl px-3 sm:top-4 sm:px-6">
        <div className={`flex items-center justify-between gap-2 rounded-2xl border border-[#DCE3E0] bg-white py-1.5 shadow-sm sm:h-14 sm:px-5 dark:border-[#303034] dark:bg-[#111113] ${homeLayout?'h-14 px-1.5':'h-12 px-2.5'}`}>
          {/* Logo */}
          <Link
            href="/"
            className={`flex min-w-0 shrink-0 items-center gap-2 pl-1 ${homeLayout ? 'max-sm:min-h-11' : ''}`}
          >
            <BrandLogo size="md" />
            <span className="truncate text-[14px] font-bold tracking-tight text-[#1D1D1F] sm:text-[15px] dark:text-[#F5F5F7]">
              Margenvo
            </span>
          </Link>

          {/* Center Nav (Desktop) */}
          <nav className="hidden items-center gap-1 md:flex">
            {PUBLIC_NAV.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${
                    active
                      ? 'bg-white/85 text-[#1D1D1F] shadow-sm dark:bg-white/[0.14] dark:text-[#F5F5F7]'
                      : 'text-zinc-600 hover:bg-white/40 hover:text-[#1D1D1F] dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:text-[#F5F5F7]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Actions — single-line safe on iPhone 375px/390px */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="hidden md:block">
              <ThemeSwitch compact layoutGroup="header-theme-pill" />
            </div>

            <Link
              href={isAuthenticated ? '/dashboard' : '/entrar'}
              className="hidden whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium text-zinc-700 transition hover:bg-black/[0.05] hover:text-[#1D1D1F] sm:inline-flex dark:text-zinc-200 dark:hover:bg-white/10"
            >
              {isAuthenticated ? 'Painel' : 'Entrar'}
            </Link>

            {homeLayout && (
              <a href="#simulacao-publica" onClick={event => { event.preventDefault(); handleOpenSimulator(); }}
                aria-haspopup="dialog"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-1.5 text-xs font-semibold text-[#066B62] hover:bg-[#087E73]/10 dark:text-[#5EEAD4] sm:hidden">
                <Calculator aria-hidden="true" className="h-4 w-4" /> Simulador
              </a>
            )}
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleOpenSimulator}
              className={`glass-shimmer ${homeLayout ? 'hidden sm:inline-flex' : 'inline-flex'} shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#087E73] px-3.5 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-[#066B62] sm:px-4 dark:bg-[#087E73] dark:hover:bg-[#066B62]`}
            >
              <Calculator className="h-3.5 w-3.5 shrink-0" />
              <span>
                <span className="hidden sm:inline">Abrir </span>Simulador
              </span>
            </motion.button>

            {/* Mobile iOS Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-zinc-700 transition hover:bg-black/[0.06] md:hidden dark:text-zinc-200 dark:hover:bg-white/10"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Floating iOS Mobile Menu Popover */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className={`${homeLayout ? 'max-sm:max-h-[calc(100dvh-6rem)] max-sm:overflow-y-auto' : ''} mt-2.5 rounded-2xl border border-[#DCE3E0] bg-white p-3.5 shadow-lg md:hidden dark:border-[#303034] dark:bg-[#171719]`}
            >
              <nav className={`flex flex-col gap-1 ${homeLayout ? 'max-sm:[&_a]:min-h-11 max-sm:[&_button]:min-h-11 max-sm:[&_button]:min-w-11 max-sm:[&_[role=radiogroup]]:max-w-full' : ''}`}>
                {homeLayout && <button type="button" onClick={handleOpenSimulator} className="flex items-center gap-2 rounded-2xl px-4 text-sm font-medium sm:hidden"><Calculator className="h-4 w-4"/>Simulador rápido</button>}
                {PUBLIC_NAV.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`rounded-2xl px-4 py-2.5 text-sm font-medium transition ${
                        active
                          ? 'bg-white/80 text-[#1D1D1F] shadow-sm dark:bg-white/[0.14] dark:text-[#F5F5F7]'
                          : 'text-zinc-700 hover:bg-white/50 dark:text-zinc-200 dark:hover:bg-white/[0.08]'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
                <div className="my-2 border-t border-black/[0.06] dark:border-white/[0.08]" />
                <div className={`flex items-center justify-between px-3 py-1 ${homeLayout ? 'max-sm:flex-col max-sm:gap-1 max-sm:px-0' : ''}`}>
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Aparência
                  </span>
                  <ThemeSwitch layoutGroup="mobile-header-theme-pill" />
                </div>
                <div className="my-2 border-t border-black/[0.06] dark:border-white/[0.08]" />
                <Link
                  href={isAuthenticated ? '/dashboard' : '/entrar'}
                  className="rounded-2xl bg-[#087E73]/10 px-4 py-2.5 text-center text-sm font-semibold text-[#087E73] transition hover:bg-[#087E73]/15 dark:bg-[#087E73]/15 dark:text-[#5EEAD4]"
                >
                  {homeLayout && <span className="sm:hidden">Acessar painel</span>}
                  <span className={homeLayout ? 'hidden sm:inline' : undefined}>{isAuthenticated ? 'Ir para o Painel' : 'Entrar ou criar conta'}</span>
                </Link>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {manageOwnSheet && (
        <LazyMiniSimulatorSheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
        />
      )}
    </>
  );
}
