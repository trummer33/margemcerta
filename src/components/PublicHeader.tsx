'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Calculator, Menu, TrendingUp, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { MiniSimulatorSheet } from '@/components/MiniSimulatorSheet';
import { ThemeSwitch } from '@/components/ThemeSwitch';

const PUBLIC_NAV = [
  { href: '/como-funciona', label: 'Como funciona' },
  { href: '/canais', label: 'Canais' },
  { href: '/precos', label: 'Preços' },
];

interface PublicHeaderProps {
  onOpenSimulator?: () => void;
  manageOwnSheet?: boolean;
}

export function PublicHeader({
  onOpenSimulator,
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
      <header className="no-print sticky top-3 z-40 mx-auto w-full max-w-5xl px-3 sm:top-4 sm:px-6">
        <div className="flex h-12 items-center justify-between gap-2 rounded-full border border-white/80 bg-white/85 px-2.5 py-1.5 shadow-[0_8px_32px_rgba(0,0,0,0.08)] backdrop-blur-2xl backdrop-saturate-150 sm:h-14 sm:px-5 dark:border-white/15 dark:bg-[#1C1C1E]/85 dark:shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
          {/* Logo */}
          <Link
            href="/"
            className="flex min-w-0 shrink-0 items-center gap-2 pl-1"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0071E3] text-white shadow-sm dark:bg-[#0A84FF]">
              <TrendingUp className="h-4 w-4 stroke-[2.4]" />
            </div>
            <span className="truncate text-[14px] font-bold tracking-tight text-[#1D1D1F] sm:text-[15px] dark:text-[#F5F5F7]">
              MargemCerta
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

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleOpenSimulator}
              className="glass-shimmer inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#0071E3] px-3.5 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-[#0077ED] sm:px-4 dark:bg-[#0A84FF] dark:hover:bg-[#1C8DFF]"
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
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-700 transition hover:bg-black/[0.06] md:hidden dark:text-zinc-200 dark:hover:bg-white/10"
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
              className="mt-2.5 rounded-[24px] border border-white/80 bg-white/95 p-3.5 shadow-[0_16px_40px_rgba(0,0,0,0.12)] backdrop-blur-2xl backdrop-saturate-150 md:hidden dark:border-white/15 dark:bg-[#1C1C1E]/95 dark:shadow-[0_16px_40px_rgba(0,0,0,0.5)]"
            >
              <nav className="flex flex-col gap-1">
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
                <div className="flex items-center justify-between px-3 py-1">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Aparência
                  </span>
                  <ThemeSwitch layoutGroup="mobile-header-theme-pill" />
                </div>
                <div className="my-2 border-t border-black/[0.06] dark:border-white/[0.08]" />
                <Link
                  href={isAuthenticated ? '/dashboard' : '/entrar'}
                  className="rounded-2xl bg-[#0071E3]/10 px-4 py-2.5 text-center text-sm font-semibold text-[#0071E3] transition hover:bg-[#0071E3]/15 dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]"
                >
                  {isAuthenticated ? 'Ir para o Painel' : 'Entrar ou criar conta'}
                </Link>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {manageOwnSheet && (
        <MiniSimulatorSheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
        />
      )}
    </>
  );
}
