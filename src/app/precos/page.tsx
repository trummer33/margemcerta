'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { renewalState, isLowerPlan } from '@/lib/renewal';
import { SubscriptionNotice } from '@/components/SubscriptionNotice';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';
import { LeadCaptureModal } from '@/components/LeadCaptureModal';
import { useApp } from '@/context/AppContext';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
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
    tagline: 'Para sair das planilhas com precisão.',
    monthlyPrice: 79,
    cta: 'Assinar Essencial',
    features: [
      'Até 50 SKUs ativos com auditoria contínua',
      'Até 50 exportações/mês (CSV, JSON e PDF)',
      'Simulador com Markup Divisor exato',
      'Presets de venda direta e marketplaces',
      '1 organização com isolamento de dados',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'Para escalar lucro em múltiplos canais.',
    monthlyPrice: 169,
    popular: true,
    cta: 'Assinar Plano Pro',
    features: [
      'SKUs e exportações ilimitadas (CSV, JSON e PDF)',
      'Laboratório Pro: simule preço, custo e comissão sem alterar o catálogo',
      'Impacto projetado no lucro e produtos a revisar',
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
    tagline: 'Para redes, grupos e múltiplos CNPJs.',
    monthlyPrice: 349,
    cta: 'Assinar Multi-Loja',
    features: [
      'Tudo do Plano Pro, incluindo o Laboratório Pro',
      'Painel Multi-Loja: compare margens e resultados das empresas próprias',
      'Simule cenários de preço, custo e comissão na rede',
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
    isAuthenticated,
    isDemoMode,
    organization,
    user,
    activePlanTier,
    planLimits,
    products,
    demoExportsUsed,
    activatePlan,
    refreshOrganizationPlan,
    openLeadModal,
    addToast,
  } = useApp();

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>(
    searchParams.get('cycle') === 'annual' ? 'annual' : 'monthly'
  );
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
      if (sessionId?.startsWith('cs_sim_') && activePlanTier !== returnedPlan) {
        // Fluxo sandbox: só ativa localmente se o webhook sandbox confirmar (200)
        fetch('/api/billing/webhook', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: `evt_${sessionId}`,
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
        })
          .then((res) => {
            if (res.ok) {
              return activatePlan(returnedPlan);
            }
          })
          .catch(() => {});
      } else if (sessionId && !sessionId.startsWith('cs_sim_')) {
        addToast({
          type: 'info',
          title: 'Aguardando confirmação do pagamento',
          description:
            'Seu plano será atualizado automaticamente assim que o provedor confirmar a transação.',
        });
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

  // Polling silencioso para ativar automaticamente o plano quando o Pix ao vivo for pago
  useEffect(() => {
    if (!pixData || pixData.mode !== 'live') return;
    let active = true;
    const interval = setInterval(async () => {
      const params=new URLSearchParams({organizationId:organization?.id??'',paymentId:pixData.paymentId});
      try {
        const session=(await createSupabaseBrowserClient()?.auth.getSession())?.data.session;
        const res=await fetch('/api/billing/pix?'+params.toString(),{cache:'no-store',headers:session?{Authorization:'Bearer '+session.access_token}:{}});
        const status=await res.json();
        if (!active || !res.ok || !status.paid) return;
        await refreshOrganizationPlan();
        addToast({type:'success',title:status.testMode?'Pagamento de teste confirmado':'Pagamento confirmado!',description:status.testMode?'Nenhum plano real foi alterado.':'Pagamento registrado no servidor.'});
        setPixData(null);
      } catch { /* Retry on the next poll. */ }

    }, 4000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [pixData, refreshOrganizationPlan, addToast, organization?.id]);

  const handleStartCheckout = async (planId: PlanTier) => {
    if(!isAuthenticated||isDemoMode){router.push('/entrar?mode=signup');return;}
    setLoadingPlan(planId);
    try {
      const session = (await createSupabaseBrowserClient()?.auth.getSession())?.data.session;
      const headers = new Headers({ 'Content-Type': 'application/json' });
      if (session?.access_token) headers.set('Authorization', 'Bearer ' + session.access_token);
      const res = await fetch('/api/billing/pix', {
        method: 'POST',
        headers,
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
    if (!pixData || pixData.mode !== 'sandbox') return;
    setConfirmingPix(true);
    try {
      const res = await fetch('/api/billing/pix/webhook', {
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
      if (!res.ok) {
        addToast({
          type: 'error',
          title: 'Pagamento não confirmado',
          description: 'Não foi possível validar o pagamento Pix.',
        });
        return;
      }
      await activatePlan(pixData.plan);
      setPixData(null);
    } finally {
      setConfirmingPix(false);
    }
  };

  const handleOpenCustomerPortal = async () => {
    if(!isAuthenticated||isDemoMode){router.push('/entrar?mode=login');return;}
    setPortalLoading(true);
    try {
      const res = await fetch('/api/billing/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationId: organization?.id ?? null,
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

  const renewal = isAuthenticated&&!isDemoMode ? renewalState(organization?.plan_tier, organization?.subscription_status, organization?.current_period_end,organization?.billing_cycle) : null;
  const content = (
    <div className="mx-auto max-w-5xl">
      <SubscriptionNotice />
      {/* Active Subscription Status Banner (authenticated only) */}
      {isAuthenticated&&!isDemoMode && (
        <div className="glass-card-ios mb-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#087E73]/15 text-[#087E73] dark:bg-[#087E73]/15 dark:text-[#5EEAD4]">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Plano Atual: {planLimits.label}
                </span>
                <span className="rounded-full bg-[#087E73]/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-[#087E73] dark:bg-[#087E73]/15 dark:text-[#5EEAD4]">
                  {activePlanTier === 'demo' ? 'Avaliação' : 'Ativo'}
                </span>
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                SKUs:{' '}
                <strong className="font-mono tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {products.length}/
                  {planLimits.maxProducts === null
                    ? 'Ilimitado'
                    : planLimits.maxProducts}
                </strong>{' '}
                · Exportações:{' '}
                <strong className="font-mono tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {demoExportsUsed}/
                  {planLimits.maxExportsPerMonth === null
                    ? 'Ilimitado'
                    : planLimits.maxExportsPerMonth}
                </strong>
              </p>
            </div>
          </div>

          <motion.button
            type="button"
            disabled={portalLoading}
            whileTap={{ scale: 0.96 }}
            onClick={handleOpenCustomerPortal}
            className="btn-apple-secondary rounded-full px-4 py-2 text-xs"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {portalLoading
              ? 'Abrindo portal...'
              : 'Gerenciar Assinatura (Portal)'}
          </motion.button>
        </div>
      )}

      {/* Header */}
      <div className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-[#1D1D1F] sm:text-4xl dark:text-[#F5F5F7]">
          Planos simples para crescer com margem
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm text-zinc-600 dark:text-zinc-400">
          Escolha o ideal para sua operação. Veja o valor mensal ou o total anual antes de pagar.
        </p>

        {/* Billing Cycle + Payment Method Toggles with Framer Motion layoutId */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <div className="glass-subpanel inline-flex items-center rounded-full p-1">
            {(['monthly', 'annual'] as const).map((cycle) => {
              const active = billingCycle === cycle;
              return (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => setBillingCycle(cycle)}
                  className={`relative rounded-full px-4 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                      : 'text-zinc-500 hover:text-[#1D1D1F] dark:text-zinc-400 dark:hover:text-[#F5F5F7]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="billing-cycle-pill"
                      transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 30,
                      }}
                      className="absolute inset-0 rounded-full bg-white/85 shadow-sm dark:bg-white/[0.15]"
                    />
                  )}
                  <span className="relative z-10">
                    {cycle === 'monthly' ? 'Mensal' : 'Anual (-20%)'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="glass-subpanel inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium">
            <QrCode className="h-3.5 w-3.5" />
            Pix disponível
          </div>
        </div>
        <div className="glass-panel mx-auto mt-5 max-w-2xl p-4 text-left">
          <h2 className="text-sm font-bold">Formas de pagamento</h2>
          <div className="mt-2 flex flex-wrap gap-2 text-xs"><span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"><QrCode className="h-4 w-4"/>Pix · disponível</span><span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"><CreditCard className="h-4 w-4"/>Cartão · indisponível</span><span className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">Boleto · indisponível</span></div>
          <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">O pagamento disponível é Pix pelo Mercado Pago, via QR Code ou Pix Copia e Cola. O plano é ativado após a confirmação do pagamento. Não há cobrança para experimentar a demonstração.</p>
          <a href="mailto:contato@margenvo.com.br" className="mt-2 inline-block text-xs font-semibold text-[#087E73] dark:text-[#5EEAD4]">Dúvidas sobre pagamento? contato@margenvo.com.br</a>
        </div>
      </div>

      {/* Pricing Grid */}
      <div id="planos" className="mt-10 scroll-mt-24 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {PLANS.map((plan, idx) => {
          const displayPrice =
            billingCycle === 'annual'
              ? Math.round(plan.monthlyPrice * 0.8)
              : plan.monthlyPrice;
          const isCurrent = isAuthenticated && activePlanTier === plan.id;
          const canRenew = (renewal?.kind === 'soon' || renewal?.kind === 'grace') && isCurrent;
          const disabledCurrent = isCurrent && !canRenew;
          const expiredPrevious = renewal?.kind === 'expired' && organization?.plan_tier === plan.id;
          const lowerOption = (renewal?.kind === 'expired' || renewal?.kind === 'grace') && isLowerPlan(organization?.plan_tier,plan.id);

          return (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: idx * 0.06 }}
              whileHover={{ y: -4 }}
              className={`glass-card-ios glass-shimmer relative flex flex-col p-6 transition ${
                plan.popular
                  ? 'ring-1 ring-[#087E73]/45 dark:ring-[#5EEAD4]/50'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {plan.name}
                </h2>
                {plan.popular && (
                  <span className="rounded-full bg-[#087E73]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#087E73] dark:bg-[#087E73]/15 dark:text-[#5EEAD4]">
                    Recomendado
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                {plan.tagline}
              </p>

              <div className="mt-6 flex items-baseline gap-1">
                <motion.span
                  key={`${plan.id}-${billingCycle}`}
                  initial={{ opacity: 0.6, y: 2 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16 }}
                  className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  {formatBRL(displayPrice)}
                </motion.span>
                <span className="text-xs text-zinc-500">/mês</span>
              </div>
              {billingCycle === 'annual' && (
                <p className="mt-1 font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                  {formatBRL(displayPrice * 12)}/ano
                </p>
              )}

              <ul className="mt-6 flex-1 space-y-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#087E73] dark:text-[#5EEAD4]" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <motion.button
                type="button"
                disabled={disabledCurrent || loadingPlan === plan.id}
                whileHover={disabledCurrent ? undefined : { scale: 1.03 }}
                whileTap={disabledCurrent ? undefined : { scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 450, damping: 18 }}
                onClick={() => handleStartCheckout(plan.id)}
                className={`mt-6 inline-flex w-full items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-medium transition disabled:opacity-50 ${
                  plan.popular
                    ? 'glass-shimmer bg-[#087E73] text-white shadow-sm hover:bg-[#066B62] dark:bg-[#087E73] dark:hover:bg-[#066B62]'
                    : 'border border-black/[0.08] bg-white/60 text-[#1D1D1F] hover:bg-white/85 dark:border-white/15 dark:bg-white/[0.08] dark:text-[#F5F5F7] dark:hover:bg-white/[0.14]'
                }`}
              >
                {loadingPlan === plan.id ? 'Redirecionando...' : disabledCurrent ? 'Plano Ativo' : canRenew || expiredPrevious ? 'Renovar via Pix' : lowerOption ? 'Mudar para este plano' : plan.cta}
                {!disabledCurrent && <ArrowRight className="h-3.5 w-3.5" />}
              </motion.button>
            </motion.div>
          );
        })}
      </div>

      {/* Enterprise Assurance Strip */}
      <div className="glass-card-ios mt-8 flex flex-col items-center justify-between gap-4 p-5 sm:flex-row">
        <div className="flex items-center gap-3">
          <div className="rounded-full bg-[#087E73]/10 p-2.5 text-[#087E73] dark:bg-[#087E73]/15 dark:text-[#5EEAD4]">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
              Precisa de implantação guiada para sua equipe?
            </p>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Importamos seu cardápio ou catálogo junto com você em 30 minutos.
            </p>
          </div>
        </div>
        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 450, damping: 18 }}
          onClick={() => openLeadModal('multi_loja')}
          className="btn-apple-secondary shrink-0 rounded-full px-4 py-2 text-xs"
        >
          <ShieldCheck className="h-4 w-4 text-[#087E73] dark:text-[#5EEAD4]" />
          Agendar Demonstração B2B
        </motion.button>
      </div>
    </div>
  );

  const modals = (
    <>

      {/* Managed Customer Portal Modal */}
      {portalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md">
          <div className="max-h-full overflow-y-auto glass-panel w-full max-w-md p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                Portal do Cliente — Assinatura
              </h2>
              <button
                type="button"
                onClick={() => setPortalModalOpen(false)}
                className="rounded-xl p-1 text-zinc-500 transition hover:bg-black/[0.06] dark:text-zinc-400 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="glass-subpanel p-3.5">
                <p className="text-zinc-500">Organização</p>
                <p className="mt-0.5 font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {organization?.name}
                </p>
                <p className="mt-2 text-zinc-500">Plano e Limites Ativos</p>
                <p className="mt-0.5 font-mono font-semibold text-[#087E73] dark:text-[#5EEAD4]">
                  {planLimits.label} ·{' '}
                  {planLimits.maxProducts === null
                    ? 'SKUs ilimitados'
                    : `Até ${planLimits.maxProducts} SKUs`}
                </p>
              </div>

              <p className="text-zinc-600 dark:text-zinc-400">
                Para alterar ou fazer upgrade do seu plano, selecione a opção
                desejada na página de planos e conclua o pagamento via Pix.
              </p>

              <div className="space-y-2 border-t border-zinc-500/20 pt-4">
                <h3 className="font-semibold">Atendimento por e-mail</h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Escolha o assunto para abrir seu aplicativo de e-mail.
                  Se ele não abrir, escreva para contato@margenvo.com.br.
                </p>
                <a
                  className="btn-apple-secondary w-full py-2 text-xs"
                  href={`mailto:contato@margenvo.com.br?subject=${encodeURIComponent('Margenvo | Suporte ao cliente')}&body=${encodeURIComponent('Olá, equipe Margenvo! Preciso de ajuda com a seguinte questão:\r\n\r\n')}`}
                >
                  Falar com o suporte
                </a>
                <a
                  className="btn-apple-secondary w-full py-2 text-xs"
                  href={`mailto:contato@margenvo.com.br?subject=${encodeURIComponent('Margenvo | Solicitação de nota fiscal')}&body=${encodeURIComponent('Olá, equipe Margenvo! Gostaria de solicitar a nota fiscal da minha assinatura.\r\nMês de referência: ')}`}
                >
                  Solicitar nota fiscal
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pix Payment Modal */}
      {pixData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md">
          <div className="glass-panel w-full max-w-md p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="h-5 w-5 text-[#087E73] dark:text-[#5EEAD4]" />
                <h2 className="text-base font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Pagamento Instantâneo via Pix
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPixData(null)}
                className="rounded-xl p-1 text-zinc-500 transition hover:bg-black/[0.06] dark:text-zinc-400 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="glass-subpanel flex items-center justify-between p-3.5">
                <span className="text-zinc-600 dark:text-zinc-400">
                  Total a pagar:
                </span>
                <span className="font-mono text-lg font-semibold tabular-nums text-[#087E73] dark:text-[#5EEAD4]">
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
                <label className="mb-1.5 block font-medium text-zinc-600 dark:text-zinc-400">
                  Pix Copia e Cola
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={pixData.qrCodeText}
                    className="glass-input flex-1 px-3 py-2 font-mono text-[11px]"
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
                    className="btn-apple-secondary px-3 py-2 text-xs"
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
                  className="btn-apple-primary w-full py-2.5 text-xs"
                >
                  {confirmingPix
                    ? 'Confirmando via webhook...'
                    : 'Confirmar Pagamento Pix (Modo Simulação)'}
                </button>
              ) : (
                <p className="text-center text-[11px] text-zinc-500 dark:text-zinc-400">
                  Assim que o banco confirmar o Pix, seu plano será ativado
                  automaticamente via webhook.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );

  if (isAuthenticated) {
    return (
      <AppShell>
        {content}
        {modals}
      </AppShell>
    );
  }

  return (
    <div className="min-h-screen text-[#1D1D1F] dark:text-[#F5F5F7]">
      <PublicHeader />
      <main className="px-4 pt-12 pb-8 sm:px-6 sm:pt-16">{content}</main>
      <PublicFooter />
      <LeadCaptureModal />
      {modals}
    </div>
  );
}

export default function PrecosPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#087E73] border-t-transparent dark:border-[#5EEAD4]" />
        </div>
      }
    >
      <PrecosContent />
    </Suspense>
  );
}
