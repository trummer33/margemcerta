'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowRight, Calculator } from 'lucide-react';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';
import { MarginBadge } from '@/components/MarginBadge';
import { ChannelBadge } from '@/components/ChannelBadge';
import { LazyMiniSimulatorSheet } from '@/components/LazyMiniSimulatorSheet';
import { useApp } from '@/context/AppContext';
import {
  PENDING_SIM_STORAGE_KEY,
  calculatePricing,
  formatBRL,
  formatPercent,
} from '@/lib/pricing';

interface PublicChannel {
  key: string;
  shortLabel: string;
  name: string;
  slug: string;
  presetId?: string;
  commission: number;
  payment: number;
  anticipation: number;
  fixedFee: number;
  notes: string;
}

const CHANNELS: PublicChannel[] = [
  {
    key: 'balcao',
    shortLabel: 'Balcão',
    name: 'Balcão / WhatsApp',
    slug: 'balcao',
    commission: 0,
    payment: 3.5,
    anticipation: 0,
    fixedFee: 0,
    notes: 'Cenário ilustrativo de venda direta com taxa de pagamento.',
  },
  {
    key: 'revenda',
    shortLabel: 'Revenda',
    name: 'Revendedora / consignado',
    slug: 'revendedora',
    presetId: 'preset:revendedora',
    commission: 30,
    payment: 4,
    anticipation: 0,
    fixedFee: 0,
    notes: 'Exemplo de comissão e taxa de pagamento de revenda.',
  },
  {
    key: 'atacado',
    shortLabel: 'Atacado',
    name: 'Atacado',
    slug: 'atacado',
    presetId: 'preset:atacado',
    commission: 0,
    payment: 0,
    anticipation: 0,
    fixedFee: 0,
    notes: 'Exemplo de venda direta em lote, sem comissão ou taxa de pagamento.',
  },
  {
    key: 'ifood',
    shortLabel: 'iFood',
    name: 'iFood Entrega',
    slug: 'ifood-entrega',
    commission: 23,
    payment: 3.2,
    anticipation: 0,
    fixedFee: 0,
    notes: 'Exemplo de comissão e pagamento online no plano Entrega.',
  },
  {
    key: 'ml',
    shortLabel: 'Mercado Livre',
    name: 'Mercado Livre Premium',
    slug: 'ml-premium',
    commission: 17.5,
    payment: 0,
    anticipation: 0,
    fixedFee: 6,
    notes: 'Exemplo de comissão e tarifa fixa em anúncio Premium.',
  },
  {
    key: 'shopee',
    shortLabel: 'Shopee',
    name: 'Shopee Padrão',
    slug: 'shopee',
    commission: 20,
    payment: 0,
    anticipation: 0,
    fixedFee: 4.5,
    notes: 'Exemplo de comissão e tarifa por item em marketplace.',
  },
  {
    key: 'amazon',
    shortLabel: 'Amazon',
    name: 'Amazon Brasil',
    slug: 'amazon',
    commission: 15,
    payment: 0,
    anticipation: 0,
    fixedFee: 5.5,
    notes: 'Exemplo de comissão e tarifa unitária, que variam por categoria.',
  },
  {
    key: 'magalu',
    shortLabel: 'Magalu',
    name: 'Magalu Marketplace',
    slug: 'magalu',
    commission: 16,
    payment: 0,
    anticipation: 0,
    fixedFee: 5,
    notes: 'Exemplo de comissão e taxa fixa; consulte seu contrato.',
  },
  {
    key: 'shein',
    shortLabel: 'Shein',
    name: 'Shein Marketplace',
    slug: 'shein',
    commission: 18,
    payment: 0,
    anticipation: 0,
    fixedFee: 0,
    notes: 'Exemplo de comissão em marketplace de moda.',
  },
  {
    key: 'rappi',
    shortLabel: 'Rappi',
    name: 'Rappi Entrega',
    slug: 'rappi',
    commission: 21,
    payment: 3.5,
    anticipation: 0,
    fixedFee: 0,
    notes: 'Exemplo de comissão e pagamento em aplicativo de entrega.',
  },
  {
    key: '99food',
    shortLabel: '99Food',
    name: '99Food',
    slug: '99food',
    commission: 10.9,
    payment: 3.2,
    anticipation: 0,
    fixedFee: 0,
    notes: 'Exemplo de comissão e taxa de pagamento.',
  },
  {
    key: 'nuvemshop',
    shortLabel: 'Nuvemshop',
    name: 'Nuvemshop / Loja Própria',
    slug: 'nuvemshop',
    commission: 0,
    payment: 3.99,
    anticipation: 0,
    fixedFee: 0,
    notes: 'Exemplo de venda em loja própria com taxa de pagamento.',
  },
];

export default function CanaisPage() {
  const router = useRouter();
  const { isAuthenticated } = useApp();

  const [selectedKey, setSelectedKey] = useState<string>('balcao');
  const [costDraft, setCostDraft] = useState('50');
  const [priceDraft, setPriceDraft] = useState('100');
  const [sheetOpen, setSheetOpen] = useState(false);

  const unitCost = Math.max(0, Number(costDraft.replace(',', '.')) || 0);
  const sellingPrice = Math.max(0, Number(priceDraft.replace(',', '.')) || 0);

  const evaluated = useMemo(() => {
    const rows = CHANNELS.map((ch) => {
      const calc = calculatePricing({
        cmv: unitCost,
        packagingCost: 0,
        laborCost: 0,
        commissionRate: ch.commission,
        paymentFeeRate: ch.payment,
        anticipationFeeRate: ch.anticipation,
        fixedFee: ch.fixedFee,
        taxRate: 6,
        sellingPrice,
        desiredMargin: 25,
      });
      return { ch, calc };
    });

    let bestKey = rows[0].ch.key;
    let bestProfit = -Infinity;
    rows.forEach(({ ch, calc }) => {
      if (calc.netProfit > bestProfit) {
        bestProfit = calc.netProfit;
        bestKey = ch.key;
      }
    });

    return { rows, bestKey };
  }, [unitCost, sellingPrice]);

  const activeRow =
    evaluated.rows.find((r) => r.ch.key === selectedKey) ?? evaluated.rows[0];

  const handleLoadInDemo = (ch: PublicChannel) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(
        PENDING_SIM_STORAGE_KEY,
        JSON.stringify({
          productName: 'Cenário Comparador',
          cmv: unitCost,
          packagingCost: 0,
          laborCost: 0,
          channelSlug: ch.slug,
          ...(ch.presetId ? { channelId: ch.presetId } : {}),
          sellingPrice,
          desiredMargin: 25,
          taxRate: 6,
        })
      );
    }
    router.push(isAuthenticated ? '/simulador' : '/entrar?mode=signup');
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
            Comparador de Canais
          </span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">
            Veja onde seu produto deixa mais lucro líquido.
          </h1>
          <p className="mt-3 text-sm text-zinc-600 sm:text-base dark:text-zinc-400">
            Compare venda direta, revenda, atacado, loja própria, marketplaces e aplicativos de entrega com cálculo instantâneo por Markup Divisor.
          </p>
        </div>

        <p className="mx-auto mt-4 max-w-2xl rounded-xl border border-zinc-200 bg-white/60 p-3 text-center text-xs leading-relaxed text-zinc-600 dark:border-zinc-700 dark:bg-white/[0.05] dark:text-zinc-300">Valores e taxas ilustrativos, não são tabelas oficiais. A simulação usa imposto de 6%, sem custos fixos ou anúncios. Confirme suas taxas e ajuste-as no simulador completo.</p>

        {/* Interactive iOS Segmented Control + Quick Inputs */}
        <div className="glass-card-ios mt-10 p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            {/* iOS Segmented Control */}
            <div className="glass-subpanel inline-grid grid-cols-2 gap-1 rounded-2xl p-1 sm:grid-cols-4">
              {CHANNELS.map((ch) => {
                const active = selectedKey === ch.key;
                return (
                  <button
                    key={ch.key}
                    type="button"
                    onClick={() => setSelectedKey(ch.key)}
                    className={`relative rounded-xl px-4 py-2 text-xs font-medium transition ${
                      active
                        ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                        : 'text-zinc-600 hover:text-[#1D1D1F] dark:text-zinc-400 dark:hover:text-[#F5F5F7]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="canais-segment-pill"
                        transition={{
                          type: 'spring',
                          stiffness: 380,
                          damping: 30,
                        }}
                        className="absolute inset-0 rounded-xl bg-white/90 shadow-sm dark:bg-white/[0.15]"
                      />
                    )}
                    <span className="relative z-10 whitespace-nowrap">
                      {ch.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Quick Cost & Price Inputs */}
            <div className="grid grid-cols-2 gap-3 sm:w-auto">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  Custo total (R$)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={costDraft}
                  onChange={(e) =>
                    setCostDraft(e.target.value.replace(/[^0-9.,]/g, ''))
                  }
                  className="glass-input w-full px-3 py-2 font-mono text-sm tabular-nums sm:w-32"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  Preço venda (R$)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={priceDraft}
                  onChange={(e) =>
                    setPriceDraft(e.target.value.replace(/[^0-9.,]/g, ''))
                  }
                  className="glass-input w-full px-3 py-2 font-mono text-sm tabular-nums sm:w-32"
                />
              </div>
            </div>
          </div>

          {/* Focused Channel Detail */}
          <div className="glass-subpanel mt-6 flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <ChannelBadge slug={activeRow.ch.slug} name={activeRow.ch.name} />
                <h2 className="text-lg font-semibold tracking-tight">
                  {activeRow.ch.name}
                </h2>
                <MarginBadge
                  marginPct={activeRow.calc.netMarginPct}
                  status={activeRow.calc.status}
                />
              </div>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                {activeRow.ch.notes} Taxa do cenário:{' '}
                <span className="font-mono font-medium tabular-nums">
                  {formatPercent(activeRow.calc.totalFeeRatePct)}
                  {activeRow.ch.fixedFee > 0
                    ? ` + ${formatBRL(activeRow.ch.fixedFee)}`
                    : ''}
                </span>{' '}
                · Imposto base 6,0%.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <div>
                <span className="block text-[11px] text-zinc-500">
                  Lucro estimado
                </span>
                <motion.span
                  key={`${activeRow.ch.key}-${activeRow.calc.netProfit.toFixed(2)}`}
                  initial={{ opacity: 0.6, y: 2 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16 }}
                  className={`font-mono text-2xl font-semibold tabular-nums ${
                    activeRow.calc.netProfit >= 0
                      ? 'text-[#16A34A] dark:text-[#30D158]'
                      : 'text-[#DC2626] dark:text-[#FF453A]'
                  }`}
                >
                  {formatBRL(activeRow.calc.netProfit)}
                </motion.span>
              </div>
              <div>
                <span className="block text-[11px] text-zinc-500">
                  Preço ideal (25%)
                </span>
                <span className="font-mono text-2xl font-semibold tabular-nums">
                  {activeRow.calc.idealPrice !== null
                    ? formatBRL(activeRow.calc.idealPrice)
                    : 'Inviável'}
                </span>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => handleLoadInDemo(activeRow.ch)}
                className="glass-shimmer inline-flex items-center gap-1.5 rounded-full bg-[#087E73] px-4 py-2.5 text-xs font-medium text-white shadow-sm hover:bg-[#066B62] dark:bg-[#087E73]"
              >
                Simular no app
                <ArrowRight className="h-3.5 w-3.5" />
              </motion.button>
            </div>
          </div>
        </div>

        {/* All Channels Side-by-Side */}
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {evaluated.rows.map(({ ch, calc }) => {
            const isWinner = ch.key === evaluated.bestKey;
            const isSelected = ch.key === selectedKey;
            return (
              <motion.button
                key={ch.key}
                type="button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setSelectedKey(ch.key)}
                className={`glass-card-ios glass-shimmer flex flex-col justify-between p-6 text-left transition ${
                  isSelected
                    ? 'ring-1 ring-[#087E73]/50 dark:ring-[#5EEAD4]/55'
                    : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ChannelBadge slug={ch.slug} name={ch.name} size="sm" />
                      <h3 className="truncate text-sm font-semibold tracking-tight">
                        {ch.name}
                      </h3>
                    </div>
                    {isWinner && (
                      <span className="shrink-0 rounded-full bg-[#087E73]/15 px-2 py-0.5 text-[10px] font-medium text-[#087E73] dark:bg-[#087E73]/15 dark:text-[#5EEAD4]">
                        Melhor no cenário
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                    {formatPercent(calc.totalFeeRatePct)}
                    {ch.fixedFee > 0 ? ` + ${formatBRL(ch.fixedFee)}` : ''}
                  </p>

                  <div className="mt-5">
                    <span className="block text-[11px] text-zinc-500">
                      Lucro estimado
                    </span>
                    <p
                      className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                        calc.netProfit >= 0
                          ? 'text-[#16A34A] dark:text-[#30D158]'
                          : 'text-[#DC2626] dark:text-[#FF453A]'
                      }`}
                    >
                      {formatBRL(calc.netProfit)}
                    </p>
                    <div className="mt-2">
                      <MarginBadge
                        marginPct={calc.netMarginPct}
                        status={calc.status}
                        showLabel={false}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
                  <span className="block text-[11px] text-zinc-500">
                    Preço ideal (25%)
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums">
                    {calc.idealPrice !== null
                      ? formatBRL(calc.idealPrice)
                      : 'Inviável'}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>

        <div className="mt-10 text-center">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => setSheetOpen(true)}
            className="inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/60 px-5 py-2.5 text-xs font-medium text-[#1D1D1F] backdrop-blur-xl transition hover:bg-white/85 dark:border-white/15 dark:bg-white/[0.08] dark:text-[#F5F5F7]"
          >
            <Calculator className="h-3.5 w-3.5 text-[#087E73] dark:text-[#5EEAD4]" />
            Abrir Mini Simulador flutuante
          </motion.button>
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
