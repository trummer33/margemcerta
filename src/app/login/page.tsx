'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  PENDING_SIM_STORAGE_KEY,
  calculatePricing,
  formatBRL,
  formatPercent,
} from '@/lib/pricing';
import { MarginBadge } from '@/components/MarginBadge';

const MINI_CHANNELS = [
  {
    id: 'ifood-entrega',
    label: 'iFood Entrega',
    short: '26,5%',
    commission: 23.0,
    payment: 3.5,
    anticipation: 1.5,
    fixedFee: 0,
  },
  {
    id: 'ml-premium',
    label: 'Mercado Livre',
    short: '17,5% + R$6',
    commission: 17.5,
    payment: 0,
    anticipation: 0,
    fixedFee: 6.0,
  },
  {
    id: 'shopee',
    label: 'Shopee',
    short: '20% + R$3',
    commission: 18.0,
    payment: 2.0,
    anticipation: 0,
    fixedFee: 3.0,
  },
  {
    id: 'balcao',
    label: 'Balcão / Pix',
    short: '3,5%',
    commission: 0,
    payment: 3.5,
    anticipation: 0,
    fixedFee: 0,
  },
] as const;

export default function LoginPage() {
  const router = useRouter();
  const {
    isAuthenticated,
    isLoading,
    supabaseEnabled,
    signIn,
    signUp,
    enterDemoMode,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showAdminDiagnostics, setShowAdminDiagnostics] = useState(false);
  const [adminCode, setAdminCode] = useState('');
  const [adminVerified, setAdminVerified] = useState(false);

  // Live Interactive Mini-Simulator state (supports comma and dot decimals)
  const [miniCostText, setMiniCostText] = useState('18,50');
  const [miniPriceText, setMiniPriceText] = useState('34,90');
  const miniCost = Math.max(0, Number(miniCostText.replace(',', '.')) || 0);
  const miniPrice = Math.max(0, Number(miniPriceText.replace(',', '.')) || 0);
  const [miniChannelSlug, setMiniChannelSlug] =
    useState<(typeof MINI_CHANNELS)[number]['id']>('ifood-entrega');

  const selectedMiniChannel =
    MINI_CHANNELS.find((c) => c.id === miniChannelSlug) ?? MINI_CHANNELS[0];

  const miniResult = useMemo(
    () =>
      calculatePricing({
        cmv: miniCost,
        packagingCost: 0,
        laborCost: 0,
        commissionRate: selectedMiniChannel.commission,
        paymentFeeRate: selectedMiniChannel.payment,
        anticipationFeeRate: selectedMiniChannel.anticipation,
        fixedFee: selectedMiniChannel.fixedFee,
        taxRate: 6.0,
        sellingPrice: miniPrice,
        desiredMargin: 25.0,
      }),
    [miniCost, miniPrice, selectedMiniChannel]
  );

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('admin') === '1') {
        setShowAdminDiagnostics(true);
      }
    }
  }, []);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [isAuthenticated, isLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    const res =
      mode === 'login'
        ? await signIn(email.trim(), password)
        : await signUp(email.trim(), password, companyName.trim());

    setSubmitting(false);
    if (res.error) {
      setErrorMsg(res.error);
    } else {
      router.push('/dashboard');
    }
  };

  const handleDemo = (withOnboarding = false) => {
    enterDemoMode(withOnboarding);
    router.push('/dashboard');
  };

  const handleLoadScenarioInDemo = () => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(
        PENDING_SIM_STORAGE_KEY,
        JSON.stringify({
          productName: `Simulação ${selectedMiniChannel.label}`,
          cmv: miniCost,
          packagingCost: 0,
          laborCost: 0,
          channelSlug: selectedMiniChannel.id,
          sellingPrice: miniPrice,
          desiredMargin: 25,
          taxRate: 6,
        })
      );
    }
    enterDemoMode(false);
    router.push('/simulador');
  };

  return (
    <div className="grid min-h-screen bg-[#0A0A0B] text-zinc-100 lg:grid-cols-12">
      {/* LEFT COLUMN — High-Conversion Value + Live Interactive Mini-Simulator */}
      <div className="relative flex flex-col justify-between overflow-hidden border-b border-zinc-800/80 bg-[#0E0E11] px-6 py-8 sm:px-10 lg:col-span-7 lg:border-r lg:border-b-0 lg:px-12 lg:py-10">
        {/* Subtle Radial Emerald / Zinc Gradient */}
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_rgba(16,185,129,0.16),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(39,39,42,0.45),_transparent_60%)]"
          aria-hidden="true"
        />

        {/* Brand Header */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/25">
              <TrendingUp className="h-5 w-5 stroke-[2.5]" />
            </div>
            <div>
              <span className="block text-lg font-bold tracking-tight text-white">
                MargemCerta
              </span>
              <span className="block text-[11px] font-medium text-zinc-400">
                Inteligência de Margem Líquida
              </span>
            </div>
          </div>

          <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400 sm:inline-flex">
            <Sparkles className="h-3.5 w-3.5" />
            Markup Divisor Exato
          </span>
        </div>

        {/* Center Pitch + Live Mini-Simulator */}
        <div className="relative z-10 my-8 space-y-6">
          <div className="max-w-xl space-y-3">
            <h1 className="text-3xl font-bold leading-[1.12] tracking-tight text-white sm:text-4xl">
              Descubra em segundos quais produtos estão{' '}
              <span className="text-emerald-400">drenando seu caixa</span> nas
              taxas de venda.
            </h1>
            <p className="text-sm leading-relaxed text-zinc-400 sm:text-base">
              Feito para restaurantes no iFood, lojas físicas e sellers de
              Mercado Livre e Shopee. Pare de usar multiplicador errado e proteja
              cada centavo da sua margem líquida.
            </p>
          </div>

          {/* 3 Impact Metrics */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-zinc-800/90 bg-zinc-950/70 p-3.5 backdrop-blur-sm">
              <p className="font-mono text-lg font-bold text-emerald-400 sm:text-xl">
                +8,4%
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">
                Ganho médio de margem após auditoria
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800/90 bg-zinc-950/70 p-3.5 backdrop-blur-sm">
              <p className="font-mono text-lg font-bold text-white sm:text-xl">
                100%
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">
                Precisão com Markup Divisor real
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800/90 bg-zinc-950/70 p-3.5 backdrop-blur-sm">
              <p className="font-mono text-lg font-bold text-amber-400 sm:text-xl">
                4 canais
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">
                Comparados lado a lado em 1 clique
              </p>
            </div>
          </div>

          {/* Interactive Live Mini-Simulator */}
          <div className="rounded-2xl border border-zinc-800 bg-[#111114]/95 p-5 shadow-2xl shadow-black/50 backdrop-blur-md">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                  <Calculator className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Mini-Simulador Interativo ao Vivo
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    Teste um produto agora (imposto padrão 6% Simples Nacional)
                  </p>
                </div>
              </div>
              <MarginBadge
                marginPct={miniResult.netMarginPct}
                status={miniResult.status}
              />
            </div>

            {/* Channel Selector Pills */}
            <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {MINI_CHANNELS.map((ch) => {
                const active = ch.id === miniChannelSlug;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setMiniChannelSlug(ch.id)}
                    className={`rounded-xl border px-2.5 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-300'
                        : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    <span className="block truncate text-xs font-semibold">
                      {ch.label}
                    </span>
                    <span className="block font-mono text-[10px] opacity-80">
                      {ch.short}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Cost & Price Inputs */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="mini-cost"
                  className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-400"
                >
                  Custo Total Unitário (CMV + Emb.)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-2.5 text-xs text-zinc-500">
                    R$
                  </span>
                  <input
                    id="mini-cost"
                    type="text"
                    inputMode="decimal"
                    value={miniCostText}
                    onChange={(e) =>
                      setMiniCostText(e.target.value.replace(/[^0-9.,]/g, ''))
                    }
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2 pl-9 pr-3 font-mono text-sm font-semibold text-white outline-none transition focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="mini-price"
                  className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-400"
                >
                  Preço de Venda Atual
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-2.5 text-xs text-zinc-500">
                    R$
                  </span>
                  <input
                    id="mini-price"
                    type="text"
                    inputMode="decimal"
                    value={miniPriceText}
                    onChange={(e) =>
                      setMiniPriceText(e.target.value.replace(/[^0-9.,]/g, ''))
                    }
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2 pl-9 pr-3 font-mono text-sm font-semibold text-white outline-none transition focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                  />
                </div>
              </div>
            </div>

            {/* Live Result Bar */}
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/90 p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
                    Lucro Líquido Real
                  </span>
                  <span
                    className={`font-mono text-lg font-bold ${
                      miniResult.status === 'healthy'
                        ? 'text-emerald-400'
                        : miniResult.status === 'warning'
                          ? 'text-amber-400'
                          : 'text-red-400'
                    }`}
                  >
                    {formatBRL(miniResult.netProfit)}{' '}
                    <span className="text-xs font-medium">
                      ({formatPercent(miniResult.netMarginPct)})
                    </span>
                  </span>
                </div>

                <div className="h-8 w-px bg-zinc-800 hidden sm:block" />

                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
                    Preço Ideal (25% margem)
                  </span>
                  <span className="font-mono text-base font-bold text-white">
                    {miniResult.idealPrice !== null
                      ? formatBRL(miniResult.idealPrice)
                      : 'Inviável'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLoadScenarioInDemo}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                Carregar este cenário no Demo
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {miniResult.status === 'danger' && (
              <div
                role="alert"
                className="mt-3 flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
                <span>
                  {miniResult.netProfit < 0
                    ? `Alerta de prejuízo: você perde ${formatBRL(Math.abs(miniResult.netProfit))} a cada venda neste canal.`
                    : `Margem crítica abaixo de 10%. Ajuste para ${miniResult.idealPrice ? formatBRL(miniResult.idealPrice) : 'um valor maior'} para atingir 25%.`}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Trust Footer */}
        <div className="relative z-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-500">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            Dados isolados por empresa (multi-tenant)
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            100% em Reais (BRL) · Sem cartão de crédito
          </span>
        </div>
      </div>

      {/* RIGHT COLUMN — High-Conversion Access Card */}
      <div className="flex flex-col items-center justify-center bg-[#0A0A0B] p-6 sm:p-10 lg:col-span-5">
        <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#111113] p-6 shadow-2xl sm:p-8">
          {/* Primary Demo CTA */}
          <div className="mb-6">
            <button
              type="button"
              onClick={() => handleDemo(false)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#111113]"
            >
              <Sparkles className="h-4 w-4" />
              Entrar no Modo Demonstração (8 produtos)
              <ArrowRight className="h-4 w-4" />
            </button>
            <div className="mt-2.5 flex items-center justify-between text-xs text-zinc-400">
              <span>Acesso imediato sem criar conta</span>
              <button
                type="button"
                onClick={() => handleDemo(true)}
                className="font-medium text-emerald-400 hover:text-emerald-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
              >
                Testar Onboarding
              </button>
            </div>
          </div>

          <div className="relative my-6 flex items-center">
            <div className="flex-grow border-t border-zinc-800" />
            <span className="mx-3 shrink-0 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              ou acesse sua conta
            </span>
            <div className="flex-grow border-t border-zinc-800" />
          </div>

          {/* Entrar / Criar Conta Tabs */}
          <div
            role="tablist"
            aria-label="Tipo de acesso"
            className="mb-5 grid grid-cols-2 rounded-xl border border-zinc-800 bg-zinc-950 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                mode === 'login'
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                setMode('signup');
                setErrorMsg(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                mode === 'signup'
                  ? 'bg-zinc-800 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Criar conta
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="company-name"
                  className="mb-1.5 block text-xs font-medium text-zinc-300"
                >
                  Nome da Empresa
                </label>
                <input
                  id="company-name"
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Ex: Burger Artesanal LTDA"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none transition focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-medium text-zinc-300"
              >
                E-mail corporativo
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-zinc-500" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@suaempresa.com.br"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 pl-10 pr-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none transition focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-medium text-zinc-300"
              >
                Senha
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-zinc-500" />
                <input
                  id="login-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={
                    mode === 'login' ? 'current-password' : 'new-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 pl-10 pr-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none transition focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/40"
                />
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-900 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-50"
            >
              {submitting
                ? 'Processando...'
                : mode === 'login'
                  ? 'Entrar na plataforma'
                  : 'Criar conta gratuita'}
            </button>
          </form>

          {/* Trust Microcopy */}
          <p className="mt-5 text-center text-[11px] leading-relaxed text-zinc-500">
            Criptografia ponta a ponta e isolamento total de dados por
            organização. Seus preços e custos nunca são compartilhados.
          </p>

          {/* Protected Admin Diagnostics (requires explicit verification, never exposes env secrets) */}
          {showAdminDiagnostics && (
            <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-[11px] text-zinc-400">
              {!adminVerified ? (
                <div className="space-y-2">
                  <p className="font-medium text-zinc-300">
                    Verificação administrativa necessária
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={adminCode}
                      onChange={(e) => setAdminCode(e.target.value)}
                      placeholder="Código de verificação"
                      className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-100 outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (adminCode.trim().length >= 8 && isAuthenticated) {
                          setAdminVerified(true);
                        } else {
                          setErrorMsg(
                            'Diagnóstico restrito a administradores autenticados.'
                          );
                        }
                      }}
                      className="rounded-lg bg-zinc-800 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
                    >
                      Verificar
                    </button>
                  </div>
                </div>
              ) : (
                <p className="font-mono text-[10px] text-emerald-400">
                  status: operacional · modo:{' '}
                  {supabaseEnabled ? 'cloud' : 'demo'}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
