'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Calculator,
  Check,
  FileBarChart2,
  Layers,
  Scale,
  Gem,
  Shirt,
  Droplets,
  ShoppingBag,
} from 'lucide-react';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';
import { TiltGlassCard } from '@/components/TiltGlassCard';
import { MiniSimulatorSheet } from '@/components/MiniSimulatorSheet';
import { HeroGrowthAnimation } from '@/components/HeroGrowthAnimation';
import { useApp } from '@/context/AppContext';
import { formatBRL, formatPercent, calculatePricing } from '@/lib/pricing';

const SHORTCUT_CARDS = [
  {
    href: '/como-funciona',
    title: 'Markup Divisor exato',
    desc: 'Calcule o preço sugerido a partir dos custos, taxas e margem que você informar.',
    icon: Calculator,
    iconColor: 'text-[#0071E3] dark:text-[#0A84FF]',
    haloLight: 'rgba(0, 113, 227, 0.22)',
    haloDark: 'rgba(10, 132, 255, 0.28)',
    orbClass: 'bg-[#38BDF8]/30 dark:bg-[#0A84FF]/30',
  },
  {
    href: '/canais',
    title: 'Canais lado a lado',
    desc: 'Compare venda direta, revenda, marketplaces e outros canais para avaliar o que sobra em cada venda.',
    icon: Layers,
    iconColor: 'text-[#6366F1] dark:text-[#818CF8]',
    haloLight: 'rgba(99, 102, 241, 0.20)',
    haloDark: 'rgba(129, 140, 248, 0.28)',
    orbClass: 'bg-[#818CF8]/30 dark:bg-[#6366F1]/30',
  },
  {
    href: '/como-funciona#auditoria',
    title: 'Auditoria e reconciliação',
    desc: 'Identifique diferenças de taxas nos extratos compatíveis e gere um diagnóstico compartilhável.',
    icon: FileBarChart2,
    iconColor: 'text-[#0EA5E9] dark:text-[#38BDF8]',
    haloLight: 'rgba(14, 165, 233, 0.20)',
    haloDark: 'rgba(56, 189, 248, 0.26)',
    orbClass: 'bg-[#67E8F9]/30 dark:bg-[#0EA5E9]/30',
  },
];

const HOME_PLANS = [
  {
    id: 'essencial',
    name: 'Essencial',
    monthly: 79,
    summary: 'Para sair das planilhas com precisão.',
    bullets: [
      'Até 50 SKUs ativos',
      'Simulador com Markup Divisor',
      'Presets de venda direta e marketplaces',
    ],
    cta: 'Começar Essencial',
    popular: false,
  },
  {
    id: 'pro',
    name: 'Pro',
    monthly: 169,
    summary: 'Para escalar lucro em múltiplos canais.',
    bullets: [
      'SKUs e exportações ilimitadas',
      'Laboratório Pro: simule cenários e impacto no lucro',
      'Reconciliação de taxas e Modo Reverso',
      'Auditoria em PDF e link para WhatsApp',
    ],
    cta: 'Assinar Plano Pro',
    popular: true,
  },
  {
    id: 'multi_loja',
    name: 'Multi-Loja',
    monthly: 349,
    summary: 'Para redes, grupos e múltiplas empresas.',
    bullets: [
      'Painel Multi-Loja: compare margens e resultados das suas empresas',
      'Inclui o Laboratório Pro',
      'Múltiplas lojas e CNPJs isolados',
      'Onboarding assistido da ficha técnica',
      'Suporte prioritário dedicado',
    ],
    cta: 'Escolher Multi-Loja',
    popular: false,
  },
];

const EXAMPLE_PRICING = calculatePricing({
  cmv:45,packagingCost:5,laborCost:0,commissionRate:10,paymentFeeRate:2,
  anticipationFeeRate:0,fixedFee:0,taxRate:6,sellingPrice:100,desiredMargin:25,
});
const ELASTIC_SPRING = {
  type: 'spring' as const,
  stiffness: 450,
  damping: 18,
};

export default function HomePage() {
  const router = useRouter();
  const { isAuthenticated } = useApp();
  const prefersReducedMotion = useReducedMotion();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>(
    'monthly'
  );

  const handleGetStarted = () => {
    router.push(isAuthenticated ? '/dashboard' : '/entrar');
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden text-[#1D1D1F] dark:text-[#F5F5F7]">
      {/* Additional seeded vertical light spots along the page scroll */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute top-[620px] left-[8%] h-72 w-72 rounded-full bg-[#60A5FA]/30 blur-3xl dark:bg-[#2563EB]/25" />
        <div className="absolute top-[1020px] right-[6%] h-80 w-80 rounded-full bg-[#A78BFA]/30 blur-3xl dark:bg-[#4F46E5]/25" />
        <div className="absolute top-[1540px] left-[22%] h-72 w-72 rounded-full bg-[#38BDF8]/25 blur-3xl dark:bg-[#0284C7]/25" />
      </div>

      <PublicHeader
        onOpenSimulator={() => setSheetOpen(true)}
        manageOwnSheet={false}
      />

      <main className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        {/* 1. HERO (Short, Staggered, Perfectly Centered on iPhone & Desktop) */}
        <section className="pt-10 pb-10 text-center sm:pt-16 sm:pb-14">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto flex max-w-3xl flex-col items-center"
          >
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/70 bg-white/55 px-3.5 py-1 text-[11px] font-medium text-[#0071E3] backdrop-blur-xl sm:text-xs dark:border-white/15 dark:bg-white/[0.08] dark:text-[#0A84FF]">
              <Scale className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                Precificação para negócios de todos os portes
              </span>
            </span>

            <h1 className="mt-5 text-[2rem] font-bold leading-[1.1] tracking-tight text-[#1D1D1F] sm:text-5xl md:text-6xl md:leading-[1.06] dark:text-[#F5F5F7]">
              Descubra sua margem real antes de vender.
            </h1>

            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-zinc-600 sm:text-lg dark:text-zinc-400">
              Calcule custos, comissões, impostos e tráfego pago. Compare cenários de venda e encontre o preço sugerido para a margem que você deseja.
            </p>

            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.45,
                delay: 0.1,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="mt-7 flex w-full flex-col items-center justify-center gap-3 sm:mt-8 sm:w-auto sm:flex-row"
            >
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                transition={ELASTIC_SPRING}
                onClick={handleGetStarted}
                className="glass-shimmer inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0071E3] px-6 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#0077ED] sm:w-auto dark:bg-[#0A84FF] dark:hover:bg-[#1C8DFF]"
              >
                {isAuthenticated ? 'Ir para o Dashboard' : 'Criar conta grátis'}
                <ArrowRight className="h-4 w-4" />
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                transition={ELASTIC_SPRING}
                onClick={() => setSheetOpen(true)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/75 bg-white/60 px-6 py-3 text-sm font-medium text-[#1D1D1F] shadow-sm backdrop-blur-xl transition hover:bg-white/85 sm:w-auto dark:border-white/15 dark:bg-white/[0.08] dark:text-[#F5F5F7] dark:hover:bg-white/[0.14]"
              >
                <Calculator className="h-4 w-4 text-[#0071E3] dark:text-[#0A84FF]" />
                Abrir Simulador
              </motion.button>
            </motion.div>
          </motion.div>

          {/* Animated 60fps Liquid Glass Growth Chart (replaces static image) */}
          <motion.div
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0, y: 18, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{
              duration: 0.55,
              delay: 0.16,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="mt-9 sm:mt-12"
          >
            <HeroGrowthAnimation />
          </motion.div>
        </section>

        {/* 2. 3 SHORTCUT CARDS BELOW HERO — Free minimalist icons + diffuse radial light + 3D Tilt */}
        <section className="py-5 sm:py-10">
          <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-3">
            {SHORTCUT_CARDS.map((card, idx) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={card.title}
                  initial={
                    prefersReducedMotion ? false : { opacity: 0, y: 16 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.45,
                    delay: 0.14 + idx * 0.08,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <Link href={card.href} className="block h-full">
                    <TiltGlassCard
                      glowColor={card.haloLight}
                      glowColorDark={card.haloDark}
                      className="p-6 sm:p-7"
                    >
                      <div className="flex h-full flex-col justify-between">
                        <div>
                          <div className="relative mb-5 inline-flex items-center justify-center">
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none absolute -inset-3 rounded-full blur-2xl transition-opacity duration-300 group-hover:opacity-100 ${card.orbClass}`}
                            />
                            <Icon
                              className={`relative h-7 w-7 stroke-[1.75] ${card.iconColor}`}
                            />
                          </div>

                          <h2 className="text-lg font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                            {card.title}
                          </h2>
                          <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                            {card.desc}
                          </p>
                        </div>

                        <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#0071E3] dark:text-[#0A84FF]">
                          <span>Explorar</span>
                          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                        </div>
                      </div>
                    </TiltGlassCard>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="nichos-titulo" className="py-8 sm:py-12">
          <div className="mx-auto max-w-2xl text-center">
            <h2 id="nichos-titulo" className="text-2xl font-bold tracking-tight sm:text-3xl">Custos diferentes, uma visão de margem</h2>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Escolha a ficha de custo adequada ao seu negócio no simulador completo.</p>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
            {[
              { icon: Gem, title: 'Semijoias', desc: 'Peça bruta, banho, pedras e perdas.' },
              { icon: Droplets, title: 'Perfumaria', desc: 'Volume, custo de insumos, frasco e perdas.' },
              { icon: Shirt, title: 'Confecção', desc: 'Tecido, aviamentos, mão de obra e desperdício.' },
              { icon: ShoppingBag, title: 'Custo geral', desc: 'Varejo, alimentação, serviços e revenda.' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="glass-card-ios flex items-start gap-3 p-4 sm:flex-col">
                <span className="rounded-xl bg-[#0071E3]/10 p-2.5 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <div>
                  <h3 className="text-sm font-semibold">{title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Demonstração antes da comparação de planos */}
        <section aria-labelledby="exemplo-titulo" className="py-10 sm:py-14">
          <div className="glass-panel grid items-center gap-8 p-6 sm:p-10 md:grid-cols-2 md:gap-12">
            <div className="text-center md:text-left">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Na prática</p>
              <h2 id="exemplo-titulo" className="text-2xl font-bold tracking-tight sm:text-4xl">Entenda quanto sobra em cada venda</h2>
              <p className="mt-3 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">Veja como o custo do produto, as taxas e os impostos afetam a margem. Experimente com os números da sua empresa. O resultado considera apenas os custos que você informou.</p>
            </div>
            <aside aria-label="Exemplo de precificação" className="mx-auto w-full max-w-md rounded-2xl border border-zinc-200 bg-white/85 p-5 text-left shadow-sm dark:border-zinc-700 dark:bg-[#18181B]">
              <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Exemplo ilustrativo</span><Calculator className="h-5 w-5 text-emerald-600 dark:text-emerald-400"/></div>
              <h3 className="mt-3 text-lg font-bold">Uma venda de R$ 100</h3>
              <dl className="mt-4 space-y-2.5 text-sm"><div className="flex justify-between gap-2"><dt className="text-zinc-600 dark:text-zinc-400">Produto e embalagem</dt><dd className="font-semibold">{formatBRL(EXAMPLE_PRICING.totalUnitCost)}</dd></div><div className="flex justify-between gap-2"><dt className="text-zinc-600 dark:text-zinc-400">Taxas e impostos</dt><dd className="font-semibold">{formatBRL(EXAMPLE_PRICING.totalDeductions)}</dd></div></dl>
              <div className="mt-4 rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/50"><p className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">Quanto sobra no cenário</p><div className="mt-1 flex flex-wrap gap-2 items-baseline justify-between"><strong className="text-2xl font-bold text-emerald-800 dark:text-emerald-200">{formatBRL(EXAMPLE_PRICING.netProfit)}</strong><span className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{formatPercent(EXAMPLE_PRICING.netMarginPct)}</span></div></div>
              <p className="mt-3 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">Valores fictícios, sem gastos fixos ou anúncios neste cenário.</p>
              <button type="button" onClick={()=>setSheetOpen(true)} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 px-3 py-2.5 text-sm font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">Simular meus números <ArrowRight className="h-4 w-4"/></button>
            </aside>
          </div>
        </section>

        {/* 3. PENULTIMATE SECTION - PLANOS E ASSINATURAS */}
        <motion.section
          id="planos"
          initial={
            prefersReducedMotion
              ? false
              : { opacity: 0, y: 20, scale: 0.98, filter: 'blur(6px)' }
          }
          whileInView={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="py-12 sm:py-20"
        >
          <div className="mb-8 text-center sm:mb-10">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#1D1D1F] sm:text-4xl dark:text-[#F5F5F7]">
                Planos simples para crescer com margem
              </h2>
              <p className="mt-2.5 text-sm text-zinc-600 sm:text-base dark:text-zinc-400">
                Escolha o ideal para sua operação e mude quando quiser.
              </p>

              {/* Animated Mensal / Anual Toggle */}
              <div className="mt-5 inline-flex items-center rounded-full border border-white/70 bg-white/55 p-1 backdrop-blur-xl sm:mt-6 dark:border-white/15 dark:bg-white/[0.06]">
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
                          layoutId="home-billing-pill"
                          transition={{
                            type: 'spring',
                            stiffness: 380,
                            damping: 30,
                          }}
                          className="absolute inset-0 rounded-full bg-white/90 shadow-sm dark:bg-white/[0.16]"
                        />
                      )}
                      <span className="relative z-10">
                        {cycle === 'monthly' ? 'Mensal' : 'Anual (-20%)'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

          </div>

          <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
            {HOME_PLANS.map((plan) => {
              const price =
                billingCycle === 'annual'
                  ? Math.round(plan.monthly * 0.8)
                  : plan.monthly;
              return (
                <div
                  key={plan.id}
                  className={`glass-card-ios glass-shimmer flex flex-col p-6 ${
                    plan.popular
                      ? 'ring-1 ring-[#0071E3]/45 dark:ring-[#0A84FF]/50'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {plan.name}
                    </h3>
                    {plan.popular && (
                      <span className="rounded-full bg-[#0071E3]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]">
                        Recomendado
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                    {plan.summary}
                  </p>

                  <div className="mt-5 flex items-baseline gap-1">
                    <motion.span
                      key={`${plan.id}-${billingCycle}`}
                      initial={{ opacity: 0.65, y: 2 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.16 }}
                      className="font-mono text-3xl font-bold tracking-tight tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]"
                    >
                      {formatBRL(price)}
                    </motion.span>
                    <span className="text-xs text-zinc-500">/mês</span>
                  </div>

                  {billingCycle === 'annual' && <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{formatBRL(price * 12)} cobrados por ano</p>}
                  <ul className="mt-5 flex-1 space-y-2.5 text-sm text-zinc-700 dark:text-zinc-300">
                    {plan.bullets.map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0071E3] dark:text-[#0A84FF]" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>

                  <motion.div
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.94 }}
                    transition={ELASTIC_SPRING}
                    className="mt-6"
                  >
                    <Link
                      href={`/precos?cycle=${billingCycle}`}
                      className={`inline-flex w-full items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-medium transition ${
                        plan.popular
                          ? 'glass-shimmer bg-[#0071E3] text-white shadow-sm hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1C8DFF]'
                          : 'border border-black/[0.08] bg-white/60 text-[#1D1D1F] hover:bg-white/85 dark:border-white/15 dark:bg-white/[0.08] dark:text-[#F5F5F7] dark:hover:bg-white/[0.14]'
                      }`}
                    >
                      {plan.cta}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </motion.div>
                </div>
              );
            })}
          </div>
        </motion.section>

        {/* 4. FINAL CTA */}
        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="pb-4"
        >
          <div className="glass-card-ios flex flex-col items-center justify-between gap-5 p-6 text-center sm:flex-row sm:p-10 sm:text-left">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#1D1D1F] sm:text-2xl dark:text-[#F5F5F7]">
                Pronto para enxergar seu lucro líquido?
              </h2>
              <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                Crie sua conta gratuita com e-mail e senha em menos de 1 minuto.
              </p>
            </div>

            <div className="flex w-full shrink-0 flex-wrap items-center justify-center gap-2.5 sm:w-auto">
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                transition={ELASTIC_SPRING}
                onClick={handleGetStarted}
                className="glass-shimmer inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0071E3] px-6 py-3 text-sm font-medium text-white shadow-sm hover:bg-[#0077ED] sm:w-auto dark:bg-[#0A84FF] dark:hover:bg-[#1C8DFF]"
              >
                {isAuthenticated ? 'Acessar Painel' : 'Criar conta agora'}
                <ArrowRight className="h-4 w-4" />
              </motion.button>
            </div>
          </div>
        </motion.section>
      </main>

      <PublicFooter />

      <MiniSimulatorSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
      />
    </div>
  );
}
