'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  FileText,
  Scale,
} from 'lucide-react';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';
import { TiltGlassCard } from '@/components/TiltGlassCard';
import { LazyMiniSimulatorSheet } from '@/components/LazyMiniSimulatorSheet';
import { useApp } from '@/context/AppContext';

const PILLARS = [
  {
    id: 'markup',
    step: '01',
    title: 'Markup Divisor real',
    subtitle: 'A margem desejada é calculada sobre o preço de venda.',
    desc: 'Em vez de multiplicar o custo por uma taxa aproximada, dividimos pelo complemento real das taxas, impostos e margem desejada.',
    formula: 'Preço Ideal = Custo Total ÷ (1 − (Taxas% + Imposto% + Margem%))',
    bullets: [
      'Considera CMV, embalagem, mão de obra, tráfego pago e rateio fixo quando informado.',
      'Inclui comissão, pagamento, antecipação e taxa fixa por pedido',
      'Bloqueia automaticamente combinações matemáticas inviáveis (≥ 100%)',
    ],
    icon: Calculator,
    iconColor: 'text-[#087E73] dark:text-[#5EEAD4]',
    haloLight: 'rgba(0, 113, 227, 0.20)',
    haloDark: 'rgba(10, 132, 255, 0.26)',
    orbClass: 'bg-[#38BDF8]/30 dark:bg-[#087E73]/30',
  },
  {
    id: 'reconciliacao',
    step: '02',
    title: 'Reconciliação de canais',
    subtitle: 'Compare a taxa contratada com a taxa efetiva do extrato.',
    desc: 'Importe extratos compatíveis de iFood, Mercado Livre ou Shopee. O Margenvo aponta diferenças entre as taxas cadastradas e as observadas, estimando o impacto mensal no caixa.',
    formula: 'Divergência = Taxa Efetiva do Extrato − Taxa Cadastrada',
    bullets: [
      'Presets de taxas de iFood, Mercado Livre e Shopee (ajustáveis conforme contrato)',
      'Alerta imediato no Dashboard quando a divergência ≥ 0,5%',
      'Histórico de reajustes com data, preço anterior e novo',
    ],
    icon: Scale,
    iconColor: 'text-[#6366F1] dark:text-[#818CF8]',
    haloLight: 'rgba(99, 102, 241, 0.20)',
    haloDark: 'rgba(129, 140, 248, 0.26)',
    orbClass: 'bg-[#818CF8]/30 dark:bg-[#6366F1]/30',
  },
  {
    id: 'auditoria',
    step: '03',
    title: 'Auditoria em 1 clique',
    subtitle: 'Diagnóstico executivo pronto para PDF ou WhatsApp.',
    desc: 'Descubra os 3 itens mais críticos do catálogo, o prejuízo mensal estimado e o canal vencedor por SKU em um relatório limpo e compartilhável.',
    formula: 'Link público somente leitura (72h) + Resumo WhatsApp + PDF A4',
    bullets: [
      'Identifica itens em prejuízo ou risco (margem abaixo de 10%)',
      'Copia resumo formatado em pt-BR para enviar no WhatsApp',
      'Aplica preço sugerido em lote com 1 clique no catálogo',
    ],
    icon: FileText,
    iconColor: 'text-[#0EA5E9] dark:text-[#38BDF8]',
    haloLight: 'rgba(14, 165, 233, 0.20)',
    haloDark: 'rgba(56, 189, 248, 0.26)',
    orbClass: 'bg-[#67E8F9]/30 dark:bg-[#0EA5E9]/30',
  },
];

export default function ComoFuncionaPage() {
  const router = useRouter();
  const { isAuthenticated } = useApp();
  const prefersReducedMotion = useReducedMotion();
  const [sheetOpen, setSheetOpen] = useState(false);

  const handleStart = () => {
    if (isAuthenticated) {
      router.push('/dashboard');
      return;
    }
    router.push('/entrar?mode=signup');
  };

  return (
    <div className="min-h-screen text-[#1D1D1F] dark:text-[#F5F5F7]">
      <PublicHeader
        onOpenSimulator={() => setSheetOpen(true)}
        manageOwnSheet={false}
      />

      <main className="mx-auto max-w-5xl px-4 pt-12 pb-8 sm:px-6 sm:pt-16">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex rounded-full border border-white/70 bg-white/55 px-3.5 py-1 text-xs font-medium text-[#087E73] backdrop-blur-xl dark:border-white/15 dark:bg-white/[0.08] dark:text-[#5EEAD4]">
            Como funciona
          </span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">
            Três ferramentas para precificar com mais clareza.
          </h1>
          <p className="mt-3 text-sm text-zinc-600 sm:text-base dark:text-zinc-400">
            Precificação baseada nas informações do negócio, comparação com extratos compatíveis e diagnóstico para orientar decisões.
          </p>
        </div>

        <div className="mt-12 space-y-6">
          {PILLARS.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <motion.div
                key={pillar.id}
                id={pillar.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.45,
                  delay: idx * 0.06,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <TiltGlassCard
                  glowColor={pillar.haloLight}
                  glowColorDark={pillar.haloDark}
                  className="p-6 sm:p-8"
                >
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
                    <div className="lg:col-span-7">
                      <div className="flex items-center gap-3">
                        <div className="relative inline-flex items-center justify-center">
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute -inset-3 rounded-full blur-2xl ${pillar.orbClass}`}
                          />
                          <Icon
                            className={`relative h-7 w-7 stroke-[1.75] ${pillar.iconColor}`}
                          />
                        </div>
                        <span className="font-mono text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          PASSO {pillar.step}
                        </span>
                      </div>

                      <h2 className="mt-4 text-2xl font-semibold tracking-tight">
                        {pillar.title}
                      </h2>
                      <p className="mt-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">
                        {pillar.subtitle}
                      </p>
                      <p className="mt-2.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                        {pillar.desc}
                      </p>

                      <div className="glass-subpanel mt-4 inline-block px-3.5 py-2 font-mono text-xs text-[#087E73] dark:text-[#5EEAD4]">
                        {pillar.formula}
                      </div>
                    </div>

                    <div className="lg:col-span-5">
                      <ul className="space-y-3">
                        {pillar.bullets.map((b) => (
                          <li
                            key={b}
                            className="flex items-start gap-2.5 text-xs text-zinc-700 sm:text-sm dark:text-zinc-300"
                          >
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A] dark:text-[#30D158]" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </TiltGlassCard>
              </motion.div>
            );
          })}
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={handleStart}
            className="glass-shimmer inline-flex items-center gap-2 rounded-full bg-[#087E73] px-6 py-3 text-sm font-medium text-white shadow-sm hover:bg-[#066B62] dark:bg-[#087E73] dark:hover:bg-[#066B62]"
          >
            Testar no Modo Demo
            <ArrowRight className="h-4 w-4" />
          </motion.button>
          <Link
            href="/canais"
            className="inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/55 px-6 py-3 text-sm font-medium text-[#1D1D1F] backdrop-blur-xl transition hover:bg-white/80 dark:border-white/15 dark:bg-white/[0.08] dark:text-[#F5F5F7] dark:hover:bg-white/[0.14]"
          >
            Comparar Canais
          </Link>
        </div>
      </main>

      <PublicFooter />

      <LazyMiniSimulatorSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
      />
    </div>
  );
}
