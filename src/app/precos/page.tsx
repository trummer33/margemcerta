'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  QrCode,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useApp } from '@/context/AppContext';
import { formatBRL } from '@/lib/pricing';
import type { PlanTier } from '@/lib/plans';
import type { CommercialLead } from '@/lib/types';

interface PlanTierCard {
  id: CommercialLead['plan_interest'];
  name: string;
  tagline: string;
  monthlyPrice: number;
  popular?: boolean;
  cta: string;
  features: string[];
}

const PLANS: PlanTierCard[] = [
  {
    id: 'essencial',
    name: 'Essencial',
    tagline: 'Ideal para restaurantes e lojas individuais saindo das planilhas.',
    monthlyPrice: 79,
    cta: 'Assinar Essencial',
    features: [
      'Até 50 SKUs ativos com auditoria contínua',
      'Até 50 exportações/mês (CSV, JSON e PDF)',
      'Simulador Cirúrgico com Markup Divisor exato',
      'Presets de iFood, Mercado Livre, Shopee e Balcão',
      '1 organização com isolamento de dados',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline:
      'Para operações em escala que precisam eliminar prejuízo e maximizar caixa.',
    monthlyPrice: 169,
    popular: true,
    cta: 'Assinar Plano Pro',
    features: [
      'SKUs e exportações ilimitadas (CSV, JSON e PDF)',
      'Modo Reverso + Impacto de Antecipação e Taxa Fixa',
      'Reconciliação de extratos iFood / ML / Shopee',
      'Link partilhável de auditoria + Resumo WhatsApp',
      'Aplicação de Preço Sugerido em lote com Histórico',
      'Rateio automático de custos fixos mensais',
    ],
  },
  {
    id: 'multi_loja',
    name: 'Multi-Loja',
    tagline:
      'Redes de franquias, dark kitchens e sellers com múltiplos CNPJs.',
    monthlyPrice: 349,
    cta: 'Assinar Multi-Loja',
    features: [
      'Tudo do Plano Pro sem limites',
      'Múltiplas lojas/CNPJs com controle de equipe',
      'Onboarding assistido e revisão de ficha técnica',
      'Comparador multi-canal personalizado por contrato',
      'Suporte prioritário via WhatsApp dedicado',
    ],
  },
];

interface PixCheckoutData {
  plan: PlanTier;
  mode: 'live' | 'sandbox';
  provider: string;
  paymentId: string;
  amountBRL: number;
  qrCodeText: string;
  qrCodeBase64: string | null;
  expiresAt: string;
}

function PrecosContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    organization,
    user,
    activePlanTier,
    planLimits,
    products,
    demoExportsUsed,
    activatePlan,
    openLeadModal,
    addToast,
  } = useApp();

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>(
    'annual'
  );
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'pix'>('card');
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalModalOpen, setPortalModalOpen] = useState(false);
  const [pixData, setPixData] = useState<PixCheckoutData | null>(null);
  const [confirmingPix, setConfirmingPix] = useState(false);

  // Handle checkout return (?checkout=success&plan=...&session_id=...)
  useEffect(() => {
    const status = searchParams.get('checkout');
    const returnedPlan = searchParams.get('plan') as PlanTier | null;
    const sessionId = searchParams.get('session_id');
    const openPortal = searchParams.get('portal');

    if (openPortal === 'open') {
      setPortalModalOpen(true);
    }

    if (
      status === 'success' &&
      returnedPlan &&
      (returnedPlan === 'essencial' ||
        returnedPlan === 'pro' ||
        returnedPlan === 'multi_loja')
    ) {
      if (activePlanTier !== returnedPlan) {
        // Trigger idempotent webhook sync + activate locally
        fetch('/api/billing/webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: `evt_${sessionId || Date.now()}`,
            type: 'checkout.session.completed',
            data: {
              object: {
                client_reference_id: organization?.id,
                metadata: {
                  organization_id: organization?.id,
                  plan_tier: returnedPlan,
                },
              },
            },
          }),
        }).catch(() => {});

        activatePlan(returnedPlan);
      }
      router.replace('/precos');
    } else if (status === 'canceled') {
      addToast({
        type: 'info',
        title: 'Checkout cancelado',
        description: 'Nenhuma cobrança foi realizada.',
      });
      router.replace('/precos');
    }
  }, [
    searchParams,
    activePlanTier,
    organization?.id,
    activatePlan,
    addToast,
    router,
  ]);

  const handleStartCheckout = async (planId: PlanTier) => {
    setLoadingPlan(planId);
    try {
      if (paymentMethod === 'pix') {
        const res = await fetch('/api/billing/pix', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            plan: planId,
            cycle: billingCycle,
            organizationId: organization?.id ?? null,
            email: user?.email ?? null,
          }),
        });
        const data = (await res.json()) as Partial<PixCheckoutData> & {
          error?: string;
        };

        if (!res.ok || !data.qrCodeText || !data.paymentId) {
          addToast({
            type: 'error',
            title: 'Erro ao gerar Pix',
            description: data.error || 'Tente novamente em instantes.',
          });
          return;
        }

        setPixData({
          plan: planId,
          mode: data.mode === 'live' ? 'live' : 'sandbox',
          provider: data.provider || 'pix',
          paymentId: data.paymentId,
          amountBRL: Number(data.amountBRL) || 0,
          qrCodeText: data.qrCodeText,
          qrCodeBase64: data.qrCodeBase64 ?? null,
          expiresAt: data.expiresAt || new Date().toISOString(),
        });
        return;
      }

      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: planId,
          cycle: billingCycle,
          organizationId: organization?.id ?? null,
          email: user?.email ?? null,
        }),
      });
      const data = (await res.json()) as {
        url?: string;
        error?: string;
        mode?: string;
      };

      if (!res.ok || !data.url) {
        addToast({
          type: 'error',
          title: 'Erro ao iniciar checkout',
          description: data.error || 'Tente novamente em instantes.',
        });
        return;
      }

      if (data.url.startsWith('http')) {
        window.location.href = data.url;
      } else {
        router.push(data.url);
      }
    } catch {
      addToast({
        type: 'error',
        title: 'Falha de conexão no checkout',
      });
    } finally {
      setLoadingPlan(null);
    }
  };

  const handleConfirmPix = async () => {
    if (!pixData) return;
    setConfirmingPix(true);
    try {
      await fetch('/api/billing/pix/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: pixData.paymentId,
          provider: pixData.provider,
          paymentId: pixData.paymentId,
          organizationId: organization?.id ?? null,
          planTier: pixData.plan,
        }),
      });
      await activatePlan(pixData.plan);
      setPixData(null);
    } finally {
      setConfirmingPix(false);
    }
  };

  const handleOpenCustomerPortal = async () => {
    setPortalLoading(true);
    try {
      const res = await fetch('/api/billing/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stripeCustomerId: organization?.stripe_customer_id ?? null,
        }),
      });
      const data = (await res.json()) as { url?: string; mode?: string };
      if (data.mode === 'stripe' && data.url) {
        window.location.href = data.url;
      } else {
        setPortalModalOpen(true);
      }
    } catch {
      setPortalModalOpen(true);
    } finally {
      setPortalLoading(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl">
        {/* Active Subscription Status Banner */}
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-[#111113]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                  Plano Atual: {planLimits.label}
                </span>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-500">
                  {activePlanTier === 'demo' ? 'Avaliação' : 'Ativo'}
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                SKUs:{' '}
                <strong className="font-mono">
                  {products.length}/
                  {planLimits.maxProducts === null
                    ? 'Ilimitado'
                    : planLimits.maxProducts}
                </strong>{' '}
                · Exportações:{' '}
                <strong className="font-mono">
                  {demoExportsUsed}/
                  {planLimits.maxExportsPerMonth === null
                    ? 'Ilimitado'
                    : planLimits.maxExportsPerMonth}
                </strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={portalLoading}
            onClick={handleOpenCustomerPortal}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-300 bg-zinc-50 px-4 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {portalLoading
              ? 'Abrindo portal...'
              : 'Gerenciar Assinatura (Portal)'}
          </button>
        </div>

        {/* Header */}
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <Sparkles className="h-3.5 w-3.5" />
            Planos Comerciais MargemCerta
          </span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl dark:text-zinc-50">
            Recupere o investimento já na primeira semana de reajuste.
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">
            Ativação imediata com sincronização automática de limites por
            organização. Sem fidelidade forçada.
          </p>

          {/* Billing Cycle + Payment Method Toggles */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <div className="inline-flex items-center rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-[#111113]">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  billingCycle === 'monthly'
                    ? 'bg-zinc-900 text-white dark:bg-zinc-800'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                Mensal
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('annual')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  billingCycle === 'annual'
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                Anual
                <span className="rounded bg-black/15 px-1.5 py-0.5 text-[10px] font-bold">
                  -20%
                </span>
              </button>
            </div>

            <div className="inline-flex items-center rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-[#111113]">
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  paymentMethod === 'card'
                    ? 'bg-zinc-900 text-white dark:bg-zinc-800'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <CreditCard className="h-3.5 w-3.5" />
                Cartão
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('pix')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  paymentMethod === 'pix'
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <QrCode className="h-3.5 w-3.5" />
                Pix Nacional
              </button>
            </div>
          </div>
        </div>

        {/* Pricing Grid */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {PLANS.map((plan) => {
            const displayPrice =
              billingCycle === 'annual'
                ? Math.round(plan.monthlyPrice * 0.8)
                : plan.monthlyPrice;
            const isCurrent = activePlanTier === plan.id;

            return (
              <div
                key={plan.id}
                className={`relative flex flex-col rounded-2xl border p-6 transition ${
                  plan.popular
                    ? 'border-emerald-500 bg-white shadow-xl shadow-emerald-500/10 dark:bg-[#111113]'
                    : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#111113]'
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-3 right-5 inline-flex items-center gap-1 rounded-full bg-emerald-500 px-3 py-0.5 text-[11px] font-bold text-zinc-950">
                    <Zap className="h-3 w-3" />
                    Mais Popular
                  </span>
                )}

                <div>
                  <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                    {plan.name}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                    {plan.tagline}
                  </p>
                </div>

                <div className="mt-5 flex items-baseline gap-1">
                  <span className="font-mono text-3xl font-bold text-zinc-900 dark:text-zinc-50">
                    {formatBRL(displayPrice)}
                  </span>
                  <span className="text-xs text-zinc-500">/mês</span>
                </div>
                {billingCycle === 'annual' && (
                  <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                    Cobrado anualmente ({formatBRL(displayPrice * 12)}/ano)
                  </p>
                )}

                <ul className="mt-6 flex-1 space-y-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  disabled={isCurrent || loadingPlan === plan.id}
                  onClick={() => handleStartCheckout(plan.id)}
                  className={`mt-6 inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-50 ${
                    plan.popular
                      ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                      : 'border border-zinc-300 bg-zinc-50 text-zinc-900 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {isCurrent
                    ? 'Plano Ativo'
                    : loadingPlan === plan.id
                      ? 'Redirecionando...'
                      : plan.cta}
                  {!isCurrent && <ArrowRight className="h-3.5 w-3.5" />}
                </button>
              </div>
            );
          })}
        </div>

        {/* Enterprise Assurance Strip */}
        <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:flex-row dark:border-zinc-800 dark:bg-[#111113]">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-500/10 p-2.5 text-emerald-500">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Precisa de implantação guiada para sua equipe financeira?
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Importamos seu cardápio ou catálogo de marketplace junto com
                você em 30 minutos.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openLeadModal('multi_loja')}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-600 hover:bg-emerald-500 hover:text-zinc-950 dark:text-emerald-400"
          >
            <ShieldCheck className="h-4 w-4" />
            Agendar Demonstração B2B
          </button>
        </div>
      </div>

      {/* Managed Customer Portal Modal */}
      {portalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111113]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                Portal do Cliente — Assinatura
              </h2>
              <button
                type="button"
                onClick={() => setPortalModalOpen(false)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
                <p className="text-zinc-500">Organização</p>
                <p className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
                  {organization?.name}
                </p>
                <p className="mt-2 text-zinc-500">Plano e Limites Ativos</p>
                <p className="mt-0.5 font-mono font-semibold text-emerald-500">
                  {planLimits.label} ·{' '}
                  {planLimits.maxProducts === null
                    ? 'SKUs ilimitados'
                    : `Até ${planLimits.maxProducts} SKUs`}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['essencial', 'pro', 'multi_loja'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={async () => {
                      await activatePlan(tier);
                      setPortalModalOpen(false);
                    }}
                    className={`rounded-xl border py-2 text-xs font-semibold transition ${
                      activePlanTier === tier
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-500'
                        : 'border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {tier === 'essencial'
                      ? 'Essencial'
                      : tier === 'pro'
                        ? 'Pro'
                        : 'Multi-Loja'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setPortalModalOpen(false);
                  openLeadModal(
                    activePlanTier === 'demo' ? 'pro' : activePlanTier
                  );
                }}
                className="w-full rounded-xl border border-zinc-300 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
              >
                Solicitar nota fiscal / suporte financeiro
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Pix Payment Modal */}
      {pixData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111113]">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="h-5 w-5 text-emerald-500" />
                <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                  Pagamento Instantâneo via Pix
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPixData(null)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
                <span className="text-zinc-500">Total a pagar:</span>
                <span className="font-mono text-lg font-bold text-emerald-500">
                  {formatBRL(pixData.amountBRL)}
                </span>
              </div>

              {pixData.qrCodeBase64 && (
                <div className="flex justify-center rounded-xl bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`data:image/png;base64,${pixData.qrCodeBase64}`}
                    alt="QR Code Pix"
                    className="h-44 w-44"
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block font-medium text-zinc-500">
                  Pix Copia e Cola
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={pixData.qrCodeText}
                    className="flex-1 rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-2 font-mono text-[11px] text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(pixData.qrCodeText);
                        addToast({
                          type: 'success',
                          title: 'Código Pix copiado!',
                        });
                      } catch {
                        addToast({
                          type: 'warning',
                          title: 'Selecione e copie o código Pix manualmente',
                        });
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copiar
                  </button>
                </div>
              </div>

              {pixData.mode === 'sandbox' ? (
                <button
                  type="button"
                  disabled={confirmingPix}
                  onClick={handleConfirmPix}
                  className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  {confirmingPix
                    ? 'Confirmando via webhook...'
                    : 'Confirmar Pagamento Pix (Modo Simulação)'}
                </button>
              ) : (
                <p className="text-center text-[11px] text-zinc-500">
                  Assim que o banco confirmar o Pix, seu plano será ativado
                  automaticamente via webhook.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function PrecosPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0A0A0B]">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
        </div>
      }
    >
      <PrecosContent />
    </Suspense>
  );
}
