'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Calculator,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  RotateCcw,
  Settings,
  Sparkles,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { OnboardingModal } from '@/components/OnboardingModal';
import { LeadCaptureModal } from '@/components/LeadCaptureModal';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/simulador', label: 'Simulador Cirúrgico', icon: Calculator },
  { href: '/produtos', label: 'Catálogo de Produtos', icon: Package },
  { href: '/auditoria', label: 'Auditoria & PDF', icon: FileText },
  { href: '/configuracoes', label: 'Canais e Custos Fixos', icon: Settings },
  { href: '/precos', label: 'Planos & Upgrade', icon: CreditCard },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    isAuthenticated,
    isLoading,
    isDemoMode,
    organization,
    user,
    theme,
    toggleTheme,
    signOut,
    resetDemoData,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isAuthenticated, isLoading, router]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="flex min-h-screen bg-[#F8FAFC] dark:bg-[#0A0A0B]">
        <div className="hidden w-64 border-r border-zinc-200 p-4 dark:border-zinc-800 lg:block">
          <div className="h-8 w-36 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
          <div className="mt-8 space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-10 w-full animate-pulse rounded-xl bg-zinc-200/70 dark:bg-zinc-900"
              />
            ))}
          </div>
        </div>
        <div className="flex-1 p-6 lg:p-8">
          <div className="h-8 w-56 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#111113]"
              />
            ))}
          </div>
          <div className="mt-6 h-80 animate-pulse rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#111113]" />
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    await signOut();
    router.replace('/login');
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-zinc-900 dark:bg-[#0A0A0B] dark:text-zinc-100">
      <OnboardingModal />
      <LeadCaptureModal />

      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r border-zinc-200 bg-white transition-all duration-200 dark:border-zinc-800 dark:bg-[#111113] ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-64'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-zinc-200 px-4 dark:border-zinc-800">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-zinc-950 shadow-sm shadow-emerald-500/20">
              <TrendingUp className="h-5 w-5 stroke-[2.5]" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block truncate text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                  MargemCerta
                </span>
                <span className="block truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                  {organization?.name || 'Precificação Inteligente'}
                </span>
              </div>
            )}
          </Link>

          <button
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {isDemoMode && !collapsed && (
          <div className="mx-3 mt-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <Sparkles className="h-3.5 w-3.5" />
                Modo Demonstração
              </span>
              <button
                onClick={resetDemoData}
                title="Restaurar dados originais"
                className="rounded p-1 text-emerald-600 hover:bg-emerald-500/20 dark:text-emerald-400"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-zinc-600 dark:text-zinc-400">
              Alterações salvas localmente no navegador.
            </p>
          </div>
        )}

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100'
                } ${collapsed ? 'justify-center px-0' : ''}`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
          {!collapsed && (
            <div className="mb-2 truncate px-2 text-xs text-zinc-500 dark:text-zinc-400">
              {user?.email}
            </div>
          )}
          <div
            className={`flex items-center gap-2 ${collapsed ? 'flex-col' : 'justify-between'}`}
          >
            <button
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
              className="flex items-center gap-2 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-zinc-700" />
              )}
              {!collapsed && <span>{theme === 'dark' ? 'Claro' : 'Escuro'}</span>}
            </button>

            <button
              onClick={handleLogout}
              title="Sair"
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-zinc-500 hover:bg-red-500/10 hover:text-red-500 dark:text-zinc-400"
            >
              <LogOut className="h-4 w-4" />
              {!collapsed && <span>Sair</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between border-b border-zinc-200 bg-white/95 px-4 backdrop-blur-md dark:border-zinc-800 dark:bg-[#111113]/95 lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-1.5 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            aria-label="Abrir menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500 text-zinc-950">
              <TrendingUp className="h-4 w-4 stroke-[2.5]" />
            </div>
            <span className="text-sm font-bold tracking-tight">MargemCerta</span>
          </Link>
        </div>

        <div className="flex items-center gap-1.5">
          {isDemoMode && (
            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-500">
              Demo
            </span>
          )}
          <button
            onClick={toggleTheme}
            className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            aria-label="Alternar tema"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl dark:bg-[#111113]">
            <div className="flex h-14 items-center justify-between border-b border-zinc-200 px-4 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500 text-zinc-950">
                  <TrendingUp className="h-4 w-4 stroke-[2.5]" />
                </div>
                <span className="text-sm font-bold">MargemCerta</span>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                aria-label="Fechar menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isDemoMode && (
              <div className="mx-3 mt-3 flex items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2">
                <span className="text-xs font-medium text-emerald-500">
                  Modo Demonstração
                </span>
                <button
                  onClick={resetDemoData}
                  className="text-xs font-medium text-emerald-500 underline"
                >
                  Resetar
                </button>
              </div>
            )}

            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                      active
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-zinc-200 p-4 dark:border-zinc-800">
              <p className="mb-3 truncate text-xs text-zinc-500 dark:text-zinc-400">
                {user?.email}
              </p>
              <button
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 py-2 text-xs font-medium text-red-500 hover:bg-red-500/10 dark:border-zinc-800"
              >
                <LogOut className="h-4 w-4" />
                Sair da conta
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main
        className={`min-w-0 flex-1 pt-14 transition-all duration-200 lg:pt-0 ${
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-64'
        }`}
      >
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
