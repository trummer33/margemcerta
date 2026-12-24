'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calculator,
  ChartNoAxesCombined,
  Building2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  RotateCcw,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { BrandLogo } from '@/components/BrandLogo';
import { OnboardingModal } from '@/components/OnboardingModal';
import { LeadCaptureModal } from '@/components/LeadCaptureModal';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { SubscriptionNotice } from '@/components/SubscriptionNotice';
import { getPlanEntitlements } from '@/lib/plans';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/simulador', label: 'Simulador', icon: Calculator },
  { href: '/produtos', label: 'Produtos', icon: Package },
  { href: '/auditoria', label: 'Auditoria', icon: FileText },
  { href: '/configuracoes', label: 'Configurações', icon: Settings },
];

const displayCompanyName = (name: string) => name.replace(/^\p{L}/u, (letter) => letter.toLocaleUpperCase('pt-BR'));

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    isAuthenticated,
    isLoading,
    isDemoMode,
    activePlanTier,
    canAccessAdmin,
    adminCommercialOperator,
    adminIdentity,
    organization,
    organizations,
    switchOrganization,
    user,
    signOut,
    resetDemoData,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const activePlanLabel = activePlanTier === 'demo' ? 'Gratuito' : getPlanEntitlements(activePlanTier).label;
  const adminLabel = !canAccessAdmin ? null : adminIdentity === 'primary' ? 'João Vitor · Proprietário' : adminIdentity === 'secondary' ? `Pedro · ${adminCommercialOperator?'Comercial':'Proprietário'}` : 'Administrador';
  const internalWorkspace = canAccessAdmin && organization?.internal_license === true;
  const premiumItems = !isDemoMode && activePlanTier === 'multi_loja'
    ? [{href:'/pro',label:'Laboratório Pro',icon:ChartNoAxesCombined},{href:'/multiloja',label:'Multi-Loja',icon:Building2}]
    : !isDemoMode && activePlanTier === 'pro' ? [{href:'/pro',label:'Laboratório Pro',icon:ChartNoAxesCombined}] : [];
  const navItems = [...NAV_ITEMS, ...premiumItems, { href: '/precos', label: 'Planos', icon: CreditCard }, ...(canAccessAdmin ? [{href:'/admin',label:adminCommercialOperator?'Admin · Comercial':'Admin',icon:ShieldCheck}] : [])];

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/entrar?next=' + encodeURIComponent(pathname || '/dashboard'));
    }
  }, [isAuthenticated, isLoading, router, pathname]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="flex min-h-screen">
        <div className="glass-chrome hidden w-56 border-r p-4 lg:block">
          <div className="h-7 w-28 animate-pulse rounded-lg bg-black/10 dark:bg-white/10" />
          <div className="mt-8 space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-9 w-full animate-pulse rounded-xl bg-black/[0.06] dark:bg-white/[0.06]"
              />
            ))}
          </div>
        </div>
        <div className="flex-1 p-6 lg:p-10">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="h-8 w-48 animate-pulse rounded-lg bg-black/10 dark:bg-white/10" />
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="glass-panel h-28 animate-pulse"
                />
              ))}
            </div>
            <div className="glass-panel h-80 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    if (await signOut()) router.replace('/entrar');
  };

  return (
    <div className="flex min-h-screen text-[#1D1D1F] dark:text-[#F5F5F7]">
      <OnboardingModal />
      <LeadCaptureModal />

      {/* Frosted Liquid Glass Desktop Sidebar */}
      <aside
        className={`glass-chrome hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r transition-all duration-200 ${
          collapsed ? 'lg:w-[68px]' : 'lg:w-56'
        }`}
      >
        <div className={`flex shrink-0 items-center ${collapsed ? 'flex-col gap-1 py-3' : 'h-16 justify-between gap-2 px-3'}`}>
          <Link
            href="/dashboard"
            aria-label="Margenvo — Dashboard"
            title={collapsed ? 'Margenvo' : undefined}
            className={`flex items-center gap-2.5 ${collapsed ? 'shrink-0 justify-center' : 'min-w-0'}`}
          >
            <BrandLogo size="md" />
            {!collapsed && (
              <div className="min-w-0">
                <span className="block truncate text-sm font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Margenvo
                </span>
              </div>
            )}
          </Link>

          <button
            onClick={() => setCollapsed((c) => !c)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-black/[0.06] hover:text-[#1D1D1F] dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-[#F5F5F7]"
            aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
            aria-expanded={!collapsed}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {!collapsed && organization?.name && (
          <div className="mx-2.5 mb-2 rounded-xl border border-black/[0.09] bg-white/65 px-3 py-2.5 dark:border-white/[0.12] dark:bg-white/[0.07]">
            {adminLabel && <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300"><ShieldCheck className="h-3.5 w-3.5 shrink-0"/>{adminLabel}</p>}
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-400">{internalWorkspace?'Ambiente interno':'Empresa ativa'}</p>
            {organizations.length > 1 ? (
              <select
                aria-label="Selecionar unidade"
                value={organization.id}
                onChange={(e) => switchOrganization(e.target.value)}
                className="glass-input w-full min-h-10 px-2 py-1 text-sm font-semibold"
              >
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {displayCompanyName(org.name)}
                  </option>
                ))}
              </select>
            ) : (
              <p title={organization.name} className="break-words text-sm font-bold leading-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                {internalWorkspace?'Área de trabalho e testes':displayCompanyName(organization.name)}
              </p>
            )}
            <p className="mt-2 inline-flex rounded-full border border-blue-500/20 bg-blue-500/10 px-2 py-0.5 text-xs font-semibold text-[#0061C2] dark:text-[#69ACFF]">{internalWorkspace?'Licença interna vitalícia':`Plano ${activePlanLabel}`}</p>
          </div>
        )}

        <nav className="flex-1 min-h-0 overflow-y-auto space-y-1 px-2.5 py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2.5 min-h-11 rounded-xl px-2.5 py-2 text-sm font-medium transition-all ${
                  active
                    ? 'bg-white/75 text-[#1D1D1F] shadow-sm dark:bg-white/[0.12] dark:text-[#F5F5F7]'
                    : 'text-zinc-600 hover:bg-white/40 hover:text-[#1D1D1F] dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-[#F5F5F7]'
                } ${collapsed ? 'justify-center px-0' : ''}`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active
                      ? 'text-[#087E73] dark:text-[#5EEAD4]'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-2.5 border-t border-black/[0.06] p-2.5 dark:border-white/[0.08]">
          {isDemoMode && !collapsed && (
            <div className="glass-subpanel flex items-center justify-between px-2.5 py-1.5 text-[11px] text-zinc-600 dark:text-zinc-400">
              <span>Modo Demo</span>
              <button
                onClick={resetDemoData}
                title="Restaurar dados originais"
                className="text-zinc-500 transition hover:text-[#087E73] dark:hover:text-[#5EEAD4]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {isDemoMode&&!collapsed&&<Link href="/entrar?mode=signup" className="btn-apple-primary w-full px-2.5 py-2 text-xs">Criar conta grátis</Link>}
          {!collapsed && user?.email && (
            <p className="truncate px-2 text-[11px] text-zinc-500 dark:text-zinc-400">
              {user.email}
            </p>
          )}

          {!collapsed && (
            <div className="flex justify-center">
              <ThemeSwitch layoutGroup="sidebar-theme-pill" />
            </div>
          )}

          <button
            onClick={handleLogout}
            title="Sair"
            className={`flex w-full items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-[#DC2626]/10 hover:text-[#DC2626] dark:text-zinc-400 dark:hover:bg-[#FF453A]/15 dark:hover:text-[#FF453A] ${
              collapsed ? 'justify-center' : 'justify-center'
            }`}
          >
            <LogOut className="h-4 w-4" />
            {!collapsed && <span>Sair da conta</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Glass Header */}
      <div className="no-print glass-chrome fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between border-b px-3.5 lg:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <button
            onClick={() => setMobileOpen(true)}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl p-2 text-zinc-600 transition hover:bg-black/[0.06] dark:text-zinc-300 dark:hover:bg-white/10"
            aria-label="Abrir menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/dashboard" className="flex min-w-0 items-center gap-2">
            <BrandLogo size="sm" />
            <span className="truncate text-sm font-bold tracking-tight">
              Margenvo
            </span>
          </Link>
        </div>

        <ThemeSwitch compact layoutGroup="mobile-app-theme-pill" />
      </div>

      {/* Animated Frosted Glass Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex h-[100dvh] lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/35 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 340, damping: 32 }}
              className="relative z-10 flex h-[100dvh] w-64 max-w-[82vw] flex-col border-r border-white/70 bg-white/95 shadow-2xl backdrop-blur-2xl backdrop-saturate-150 dark:border-white/15 dark:bg-[#1C1C1E]/95"
            >
              <div className="flex h-14 items-center justify-between border-b border-black/[0.06] px-4 dark:border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <BrandLogo size="sm" />
                  <span className="text-sm font-semibold">Margenvo</span>
                </div>
                <button
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-xl p-2 text-zinc-500 transition hover:bg-black/[0.06] dark:text-zinc-400 dark:hover:bg-white/10"
                  aria-label="Fechar menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {organization?.name && (
                <div className="mx-3 mt-3 rounded-xl border border-black/[0.09] bg-white/65 px-3 py-3 dark:border-white/[0.12] dark:bg-white/[0.07]">
                  {adminLabel && <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300"><ShieldCheck className="h-3.5 w-3.5 shrink-0"/>{adminLabel}</p>}
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-400">{internalWorkspace?'Ambiente interno':'Empresa ativa'}</p>
                  {organizations.length > 1 ? (
                    <select aria-label="Selecionar unidade" value={organization.id} onChange={(e) => switchOrganization(e.target.value)} className="glass-input min-h-11 w-full px-2 py-1 text-base font-semibold">
                      {organizations.map((org) => <option key={org.id} value={org.id}>{displayCompanyName(org.name)}</option>)}
                    </select>
                  ) : (
                    <p title={organization.name} className="break-words text-base font-bold leading-tight">{internalWorkspace?'Área de trabalho e testes':displayCompanyName(organization.name)}</p>
                  )}
                  <p className="mt-2 inline-flex rounded-full border border-blue-500/20 bg-blue-500/10 px-2 py-0.5 text-xs font-semibold text-[#0061C2] dark:text-[#69ACFF]">{internalWorkspace?'Licença interna vitalícia':`Plano ${activePlanLabel}`}</p>
                </div>
              )}

              <nav className="flex-1 min-h-0 overflow-y-auto space-y-1 p-3">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active =
                    pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center gap-2.5 min-h-12 rounded-xl px-3 py-3 text-[15px] font-semibold transition ${
                        active
                          ? 'bg-white/75 text-[#1D1D1F] shadow-sm dark:bg-white/[0.12] dark:text-[#F5F5F7]'
                          : 'text-zinc-600 hover:bg-white/40 dark:text-zinc-400 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 ${
                          active
                            ? 'text-[#087E73] dark:text-[#5EEAD4]'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className="border-t border-black/[0.06] p-4 dark:border-white/[0.08]">
                {isDemoMode&&<Link href="/entrar?mode=signup" className="btn-apple-primary mb-2.5 w-full py-2 text-xs">Criar conta grátis</Link>}
                {isDemoMode && (
                  <button
                    onClick={resetDemoData}
                    className="btn-apple-secondary mb-2.5 w-full py-2 text-xs"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restaurar dados Demo
                  </button>
                )}
                <button
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#DC2626]/20 bg-[#DC2626]/10 py-2 text-xs font-medium text-[#DC2626] transition hover:bg-[#DC2626]/15 dark:border-[#FF453A]/25 dark:bg-[#FF453A]/10 dark:text-[#FF453A]"
                >
                  <LogOut className="h-4 w-4" />
                  Sair da conta
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main
        className={`min-w-0 flex-1 pt-16 transition-all duration-200 lg:pt-0 ${
          collapsed ? 'lg:pl-[68px]' : 'lg:pl-56'
        }`}
      >
        <div className="app-workspace mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
          {pathname !== '/precos' && <SubscriptionNotice />}
          {children}
        </div>
      </main>
    </div>
  );
}
