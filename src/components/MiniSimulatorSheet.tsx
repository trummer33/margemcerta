'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, ShieldCheck, X } from 'lucide-react';
import {
  PENDING_SIM_STORAGE_KEY,
  calculatePricing,
  formatBRL,
  formatInteger,
  formatPercent,
} from '@/lib/pricing';
import {usePublicSimulator} from '@/hooks/usePublicSimulator';

const SHEET_CHANNELS = [
  {
    id: 'balcao',
    label: 'Balcão/Pix',
    rateLabel: '3,5%',
    commission: 0,
    payment: 3.5,
    anticipation: 0,
    fixedFee: 0,
  },
  {
    id: 'ifood-entrega',
    label: 'iFood',
    rateLabel: '27,7%',
    commission: 23.0,
    payment: 3.2,
    anticipation: 1.5,
    fixedFee: 0,
  },
  {
    id: 'cartao-3x',
    label: 'Cartão 3x',
    rateLabel: '11,5%',
    commission: 0,
    payment: 5.5,
    anticipation: 6.0,
    fixedFee: 0,
  },
  {
    id: 'shopee',
    label: 'Shopee',
    rateLabel: '20% + R$4,50',
    commission: 20.0,
    payment: 0,
    anticipation: 0,
    fixedFee: 4.5,
  },
  {
    id: 'ml-premium',
    label: 'M. Livre',
    rateLabel: '17,5% + R$6',
    commission: 17.5,
    payment: 0,
    anticipation: 0,
    fixedFee: 6.0,
  },
  {
    id: 'amazon',
    label: 'Amazon',
    rateLabel: '15% + R$5,50',
    commission: 15.0,
    payment: 0,
    anticipation: 0,
    fixedFee: 5.5,
  },
  {
    id: 'magalu',
    label: 'Magalu',
    rateLabel: '16% + R$5',
    commission: 16.0,
    payment: 0,
    anticipation: 0,
    fixedFee: 5.0,
  },
  {
    id: 'shein',
    label: 'Shein',
    rateLabel: '18%',
    commission: 18.0,
    payment: 0,
    anticipation: 0,
    fixedFee: 0,
  },
  {
    id: 'rappi',
    label: 'Rappi',
    rateLabel: '24,5%',
    commission: 21.0,
    payment: 3.5,
    anticipation: 0,
    fixedFee: 0,
  },
] as const;

type NichePresetId = 'delivery' | 'semijoias';

const NICHE_PRESETS: Record<
  NichePresetId,
  {
    label: string;
    productName: string;
    channelId: (typeof SHEET_CHANNELS)[number]['id'];
    costText: string;
    packagingText: string;
    packagingLabel: string;
    priceText: string;
    monthlyUnitsText: string;
    desiredMargin: number;
  }
> = {
  delivery: {
    label: 'Delivery (iFood)',
    productName: 'Combo Delivery',
    channelId: 'ifood-entrega',
    costText: '16,50',
    packagingText: '2,50',
    packagingLabel: 'Embalagem / cupom (R$)',
    priceText: '34,90',
    monthlyUnitsText: '150',
    desiredMargin: 25,
  },
  semijoias: {
    label: 'Semijoias (3x / Insta)',
    productName: 'Peça Semijoia',
    channelId: 'cartao-3x',
    costText: '24,00',
    packagingText: '5,50',
    packagingLabel: 'Caixinha / embalagem (R$)',
    priceText: '69,90',
    monthlyUnitsText: '80',
    desiredMargin: 30,
  },
};

const ESSENCIAL_PRICE_BRL = 79;

export interface MiniSimulatorSheetProps {
  open: boolean;
  onClose: () => void;
  onLoadInDemo?: (scenario: {
    productName: string;
    cmv: number;
    packagingCost?: number;
    channelSlug: string;
    sellingPrice: number;
    desiredMargin?: number;
    monthlyUnits?: number;
  }) => void;
}

export function MiniSimulatorSheet({
  open,
  onClose,
  onLoadInDemo,
}: MiniSimulatorSheetProps) {
  const {openSimulator,isLoading}=usePublicSimulator();
  const [mounted, setMounted] = useState(false);
  const [niche, setNiche] = useState<NichePresetId>('delivery');
  const [channelId, setChannelId] =
    useState<(typeof SHEET_CHANNELS)[number]['id']>(
      NICHE_PRESETS.delivery.channelId
    );
  const [costText, setCostText] = useState(NICHE_PRESETS.delivery.costText);
  const [packagingText, setPackagingText] = useState(
    NICHE_PRESETS.delivery.packagingText
  );
  const [priceText, setPriceText] = useState(NICHE_PRESETS.delivery.priceText);
  const [monthlyUnitsText, setMonthlyUnitsText] = useState(
    NICHE_PRESETS.delivery.monthlyUnitsText
  );
  const [desiredMargin, setDesiredMargin] = useState(
    NICHE_PRESETS.delivery.desiredMargin
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const applyNichePreset = (nextNiche: NichePresetId) => {
    const preset = NICHE_PRESETS[nextNiche];
    setNiche(nextNiche);
    setChannelId(preset.channelId);
    setCostText(preset.costText);
    setPackagingText(preset.packagingText);
    setPriceText(preset.priceText);
    setMonthlyUnitsText(preset.monthlyUnitsText);
    setDesiredMargin(preset.desiredMargin);
  };

  const selected =
    SHEET_CHANNELS.find((c) => c.id === channelId) ?? SHEET_CHANNELS[1];
  const activePreset = NICHE_PRESETS[niche];
  const cmv = Math.max(0, Number(costText.replace(',', '.')) || 0);
  const packagingCost = Math.max(
    0,
    Number(packagingText.replace(',', '.')) || 0
  );
  const sellingPrice = Math.max(0, Number(priceText.replace(',', '.')) || 0);
  const monthlyUnits = Math.max(
    0,
    Math.round(Number(monthlyUnitsText.replace(/[^0-9]/g, '')) || 0)
  );

  const result = useMemo(
    () =>
      calculatePricing({
        cmv,
        packagingCost,
        laborCost: 0,
        commissionRate: selected.commission,
        paymentFeeRate: selected.payment,
        anticipationFeeRate: selected.anticipation,
        fixedFee: selected.fixedFee,
        taxRate: 6.0,
        sellingPrice,
        desiredMargin,
      }),
    [cmv, packagingCost, sellingPrice, selected, desiredMargin]
  );

  const monthlyImpact = useMemo(() => {
    const monthlyProfit = result.netProfit * monthlyUnits;
    const targetUnitProfit =
      result.idealPrice !== null
        ? result.idealPrice * (desiredMargin / 100)
        : null;
    const monthlyGap =
      targetUnitProfit !== null
        ? Math.max(0, (targetUnitProfit - result.netProfit) * monthlyUnits)
        : 0;
    const monthlyLoss = result.netProfit < 0 ? Math.abs(monthlyProfit) : 0;
    const bleedingMonthly = monthlyLoss > 0 ? monthlyLoss : monthlyGap;
    const esencialMultiplier =
      bleedingMonthly >= ESSENCIAL_PRICE_BRL
        ? Math.floor(bleedingMonthly / ESSENCIAL_PRICE_BRL)
        : 0;

    return {
      monthlyProfit,
      monthlyGap,
      monthlyLoss,
      bleedingMonthly,
      esencialMultiplier,
    };
  }, [result.netProfit, result.idealPrice, monthlyUnits, desiredMargin]);

  const handleLoad = () => {
    const scenario = {
      productName: `${activePreset.productName} (${selected.label})`,
      cmv,
      packagingCost,
      laborCost:0,
      paidTrafficCost:0,
      taxRate:6,
      channelSlug: selected.id === 'cartao-3x' ? 'balcao' : selected.id,
      sellingPrice,
      desiredMargin,
      monthlyUnits,
    };
    if (onLoadInDemo) {
      onLoadInDemo(scenario);
      return;
    }
    if (isLoading) return;
    onClose();
    openSimulator(scenario);
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex h-[100dvh] w-full justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Mini simulador ao vivo"
        >
          {/* Translucent Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
          />

          {/* Frosted Glass Sheet */}
          <motion.aside
            initial={{ x: '100%', opacity: 0.9 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.9 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            className="relative z-10 flex h-[100dvh] max-h-[100dvh] w-full max-w-md flex-col justify-between border-l border-white/80 bg-white/95 p-5 shadow-2xl backdrop-blur-2xl backdrop-saturate-150 sm:rounded-l-3xl sm:p-7 dark:border-white/15 dark:bg-[#1C1C1E]/95"
          >
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-0.5 pb-4">
              {/* Header */}
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Simulador rápido de margem
                  </h2>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Teste 1 item agora e veja o impacto no mês
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar simulador"
                  className="rounded-full bg-black/[0.05] p-2 text-zinc-700 transition hover:bg-black/10 hover:text-[#1D1D1F] dark:bg-white/[0.1] dark:text-zinc-200 dark:hover:bg-white/15 dark:hover:text-[#F5F5F7]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* 1-Click Niche Presets (Delivery & Semijoias) */}
              <div>
                <span className="mb-1.5 block text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                  Cenário pronto (1 clique)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(['delivery', 'semijoias'] as const).map((presetKey) => {
                    const active = niche === presetKey;
                    return (
                      <button
                        key={presetKey}
                        type="button"
                        onClick={() => applyNichePreset(presetKey)}
                        className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                          active
                            ? 'border-[#0071E3] bg-[#0071E3]/10 text-[#0071E3] dark:border-[#0A84FF] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]'
                            : 'border-black/[0.08] bg-black/[0.03] text-zinc-700 hover:bg-black/[0.06] dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-zinc-300 dark:hover:bg-white/[0.1]'
                        }`}
                      >
                        {NICHE_PRESETS[presetKey].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* macOS Segmented Control with sliding layoutId pill */}
              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-200">
                  Canal de venda ({selected.rateLabel})
                </span>
                <div className="relative grid grid-cols-2 min-[400px]:grid-cols-4 rounded-xl border border-black/[0.08] bg-black/[0.05] p-1 dark:border-white/[0.1] dark:bg-white/[0.08]">
                  {SHEET_CHANNELS.map((ch) => {
                    const active = ch.id === channelId;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setChannelId(ch.id)}
                        aria-pressed={active}
                        className={`relative z-10 rounded-lg px-1 py-1.5 text-center text-[11px] font-medium transition-colors ${
                          active
                            ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                            : 'text-zinc-700 hover:text-[#1D1D1F] dark:text-zinc-300 dark:hover:text-[#F5F5F7]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="sheet-channel-pill"
                            transition={{
                              type: 'spring',
                              stiffness: 420,
                              damping: 32,
                            }}
                            className="absolute inset-0 -z-10 rounded-lg bg-white shadow-sm dark:bg-white/[0.18]"
                          />
                        )}
                        <span className="block truncate">{ch.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Inputs 2x2 */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="sheet-cost"
                    className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    Custo do produto (R$)
                  </label>
                  <input
                    id="sheet-cost"
                    type="text"
                    inputMode="decimal"
                    value={costText}
                    onChange={(e) =>
                      setCostText(e.target.value.replace(/[^0-9.,]/g, ''))
                    }
                    className="glass-input w-full px-3 py-2 font-mono text-sm font-medium tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sheet-packaging"
                    className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    {activePreset.packagingLabel}
                  </label>
                  <input
                    id="sheet-packaging"
                    type="text"
                    inputMode="decimal"
                    value={packagingText}
                    onChange={(e) =>
                      setPackagingText(e.target.value.replace(/[^0-9.,]/g, ''))
                    }
                    className="glass-input w-full px-3 py-2 font-mono text-sm font-medium tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sheet-price"
                    className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    Preço atual (R$)
                  </label>
                  <input
                    id="sheet-price"
                    type="text"
                    inputMode="decimal"
                    value={priceText}
                    onChange={(e) =>
                      setPriceText(e.target.value.replace(/[^0-9.,]/g, ''))
                    }
                    className="glass-input w-full px-3 py-2 font-mono text-sm font-medium tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sheet-units"
                    className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    Vendas/mês (un)
                  </label>
                  <input
                    id="sheet-units"
                    type="text"
                    inputMode="numeric"
                    value={monthlyUnitsText}
                    onChange={(e) =>
                      setMonthlyUnitsText(e.target.value.replace(/[^0-9]/g, ''))
                    }
                    className="glass-input w-full px-3 py-2 font-mono text-sm font-medium tabular-nums"
                  />
                </div>
              </div>

              {/* Animated Live Readout */}
              <motion.div
                key={`${channelId}-${result.netProfit.toFixed(2)}-${monthlyUnits}`}
                initial={{ opacity: 0.75, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className="glass-subpanel space-y-3.5 p-4"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Lucro líquido por venda
                    </span>
                    <p
                      className={`mt-1 font-mono text-3xl font-semibold tracking-tight tabular-nums ${
                        result.status === 'healthy'
                          ? 'text-[#16A34A] dark:text-[#30D158]'
                          : result.status === 'warning'
                            ? 'text-[#D97706] dark:text-[#FFD60A]'
                            : 'text-[#DC2626] dark:text-[#FF453A]'
                      }`}
                    >
                      {formatBRL(result.netProfit)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${
                      result.status === 'healthy'
                        ? 'bg-[#16A34A]/10 text-[#16A34A] dark:bg-[#30D158]/15 dark:text-[#30D158]'
                        : result.status === 'warning'
                          ? 'bg-[#D97706]/10 text-[#D97706] dark:bg-[#FFD60A]/15 dark:text-[#FFD60A]'
                          : 'bg-[#DC2626]/10 text-[#DC2626] dark:bg-[#FF453A]/15 dark:text-[#FF453A]'
                    }`}
                  >
                    {formatPercent(result.netMarginPct)}
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Preço ideal ({desiredMargin}% margem)
                  </span>
                  <span className="font-mono text-lg font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {result.idealPrice !== null
                      ? formatBRL(result.idealPrice)
                      : 'Inviável'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
                  <span>Taxas + Imposto (6%)</span>
                  <span className="font-mono font-medium tabular-nums">
                    -{formatBRL(result.totalDeductions)}
                  </span>
                </div>
              </motion.div>

              {/* Monthly Bleeding / Impact Callout */}
              {monthlyUnits > 0 && (
                <>
                  {monthlyImpact.monthlyLoss > 0 ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl bg-[#DC2626]/10 px-3.5 py-2.5 text-xs text-[#DC2626] dark:bg-[#FF453A]/15 dark:text-[#FF453A]"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        <strong>
                          Prejuízo de {formatBRL(monthlyImpact.monthlyLoss)}/mês
                        </strong>{' '}
                        em {formatInteger(monthlyUnits)} vendas neste canal
                        {monthlyImpact.esencialMultiplier >= 2
                          ? ` — ${monthlyImpact.esencialMultiplier}x o valor do Plano Essencial.`
                          : '.'}
                      </span>
                    </div>
                  ) : monthlyImpact.monthlyGap > 0 ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl bg-[#D97706]/10 px-3.5 py-2.5 text-xs text-[#B45309] dark:bg-[#FFD60A]/15 dark:text-[#FFD60A]"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        <strong>
                          Você deixa {formatBRL(monthlyImpact.monthlyGap)}/mês na
                          mesa
                        </strong>{' '}
                        abaixo da meta de {desiredMargin}% em{' '}
                        {formatInteger(monthlyUnits)} vendas
                        {monthlyImpact.esencialMultiplier >= 2
                          ? ` (${monthlyImpact.esencialMultiplier}x o Plano Essencial).`
                          : '.'}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2 rounded-xl bg-[#16A34A]/10 px-3.5 py-2.5 text-xs text-[#15803D] dark:bg-[#30D158]/15 dark:text-[#30D158]">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        Lucro projetado de{' '}
                        <strong>
                          {formatBRL(monthlyImpact.monthlyProfit)}/mês
                        </strong>{' '}
                        neste item. Qualquer alta em taxas ou insumos corrói essa
                        margem sem aviso.
                      </span>
                    </div>
                  )}
                </>
              )}

              {/* Bridge to Plano Essencial (R$ 79/mês) */}
              <div className="rounded-2xl border border-[#0071E3]/25 bg-[#0071E3]/[0.06] p-3.5 text-xs dark:border-[#0A84FF]/30 dark:bg-[#0A84FF]/[0.1]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Plano Essencial · R$ 79/mês
                  </span>
                  <Link
                    href="/precos"
                    onClick={onClose}
                    className="font-medium text-[#0071E3] hover:underline dark:text-[#0A84FF]"
                  >
                    Ver planos →
                  </Link>
                </div>
                <p className="mt-1 leading-relaxed text-zinc-600 dark:text-zinc-300">
                  Você simulou 1 item. Salve até 50 produtos do seu catálogo ou
                  cardápio e proteja sua margem sempre que taxas, insumos ou
                  promoções mudarem.
                </p>
              </div>
            </div>

            {/* Footer Action */}
            <div className="shrink-0 border-t border-black/[0.06] pt-3.5 pb-[max(0.25rem,env(safe-area-inset-bottom))] dark:border-white/[0.08]">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={handleLoad}
                disabled={isLoading}
                className="glass-shimmer inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#087E73] py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#066B62] dark:bg-[#087E73] dark:hover:bg-[#066B62]"
              >
                Salvar este cálculo e proteger meu catálogo
                <ArrowRight className="h-4 w-4" />
              </motion.button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
