'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, X } from 'lucide-react';
import {
  PENDING_SIM_STORAGE_KEY,
  calculatePricing,
  formatBRL,
  formatPercent,
} from '@/lib/pricing';
import { useApp } from '@/context/AppContext';

const SHEET_CHANNELS = [
  {
    id: 'balcao',
    label: 'Balcão',
    rateLabel: '3,5%',
    commission: 0,
    payment: 3.5,
    anticipation: 0,
    fixedFee: 0,
  },
  {
    id: 'ifood-entrega',
    label: 'iFood',
    rateLabel: '26,5%',
    commission: 23.0,
    payment: 3.5,
    anticipation: 1.5,
    fixedFee: 0,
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
    id: 'shopee',
    label: 'Shopee',
    rateLabel: '20% + R$3',
    commission: 18.0,
    payment: 2.0,
    anticipation: 0,
    fixedFee: 3.0,
  },
] as const;

interface MiniSimulatorSheetProps {
  open: boolean;
  onClose: () => void;
  onLoadInDemo?: (scenario: {
    productName: string;
    cmv: number;
    channelSlug: string;
    sellingPrice: number;
  }) => void;
}

export function MiniSimulatorSheet({
  open,
  onClose,
  onLoadInDemo,
}: MiniSimulatorSheetProps) {
  const router = useRouter();
  const { isAuthenticated, enterDemoMode } = useApp();
  const [channelId, setChannelId] =
    useState<(typeof SHEET_CHANNELS)[number]['id']>('ifood-entrega');
  const [costText, setCostText] = useState('18,50');
  const [priceText, setPriceText] = useState('34,90');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const selected =
    SHEET_CHANNELS.find((c) => c.id === channelId) ?? SHEET_CHANNELS[1];
  const cmv = Math.max(0, Number(costText.replace(',', '.')) || 0);
  const sellingPrice = Math.max(0, Number(priceText.replace(',', '.')) || 0);

  const result = useMemo(
    () =>
      calculatePricing({
        cmv,
        packagingCost: 0,
        laborCost: 0,
        commissionRate: selected.commission,
        paymentFeeRate: selected.payment,
        anticipationFeeRate: selected.anticipation,
        fixedFee: selected.fixedFee,
        taxRate: 6.0,
        sellingPrice,
        desiredMargin: 25.0,
      }),
    [cmv, sellingPrice, selected]
  );

  const handleLoad = () => {
    const scenario = {
      productName: `Cenário ${selected.label}`,
      cmv,
      channelSlug: selected.id,
      sellingPrice,
    };
    if (onLoadInDemo) {
      onLoadInDemo(scenario);
      return;
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem(PENDING_SIM_STORAGE_KEY, JSON.stringify(scenario));
    }
    if (!isAuthenticated) {
      enterDemoMode();
    }
    onClose();
    router.push('/simulador');
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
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
            className="fixed inset-0 bg-black/25 backdrop-blur-sm"
          />

          {/* Frosted Glass Sheet */}
          <motion.aside
            initial={{ x: '100%', opacity: 0.85 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.85 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            className="glass-panel relative z-10 flex h-full w-full max-w-md flex-col justify-between rounded-none rounded-l-3xl p-6 sm:p-7"
          >
            <div className="space-y-6 overflow-y-auto pr-0.5">
              {/* Header */}
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Mini simulador ao vivo
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar simulador"
                  className="rounded-full p-1.5 text-zinc-500 transition hover:bg-black/5 hover:text-[#1D1D1F] dark:hover:bg-white/10 dark:hover:text-[#F5F5F7]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* macOS Segmented Control with sliding layoutId pill */}
              <div>
                <span className="mb-2 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Canal de venda ({selected.rateLabel})
                </span>
                <div className="relative grid grid-cols-4 rounded-xl border border-black/[0.06] bg-black/[0.04] p-1 dark:border-white/[0.08] dark:bg-white/[0.06]">
                  {SHEET_CHANNELS.map((ch) => {
                    const active = ch.id === channelId;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setChannelId(ch.id)}
                        className={`relative z-10 rounded-lg px-1.5 py-2 text-center text-xs font-medium transition-colors ${
                          active
                            ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                            : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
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
                            className="absolute inset-0 -z-10 rounded-lg bg-white/85 shadow-sm dark:bg-white/[0.14]"
                          />
                        )}
                        <span className="block whitespace-nowrap">{ch.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Inputs */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="sheet-cost"
                    className="mb-1.5 block text-xs font-medium text-zinc-500 dark:text-zinc-400"
                  >
                    Custo unitário (R$)
                  </label>
                  <input
                    id="sheet-cost"
                    type="text"
                    inputMode="decimal"
                    value={costText}
                    onChange={(e) =>
                      setCostText(e.target.value.replace(/[^0-9.,]/g, ''))
                    }
                    className="glass-input w-full px-3.5 py-2.5 font-mono text-sm font-medium tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sheet-price"
                    className="mb-1.5 block text-xs font-medium text-zinc-500 dark:text-zinc-400"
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
                    className="glass-input w-full px-3.5 py-2.5 font-mono text-sm font-medium tabular-nums"
                  />
                </div>
              </div>

              {/* Animated Live Readout */}
              <motion.div
                key={`${channelId}-${result.netProfit.toFixed(2)}`}
                initial={{ opacity: 0.75, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className="glass-subpanel space-y-4 p-5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                      Lucro líquido real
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

                <div className="flex items-center justify-between border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    Preço ideal (25% margem)
                  </span>
                  <span className="font-mono text-lg font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {result.idealPrice !== null
                      ? formatBRL(result.idealPrice)
                      : 'Inviável'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                  <span>Taxas + Imposto (6%)</span>
                  <span className="font-mono tabular-nums">
                    -{formatBRL(result.totalDeductions)}
                  </span>
                </div>
              </motion.div>

              {result.status === 'danger' && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl bg-[#DC2626]/10 px-3.5 py-2.5 text-xs text-[#DC2626] dark:bg-[#FF453A]/15 dark:text-[#FF453A]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {result.netProfit < 0
                      ? `Prejuízo de ${formatBRL(Math.abs(result.netProfit))} por venda neste canal.`
                      : `Margem abaixo de 10%. Reajuste para ${result.idealPrice ? formatBRL(result.idealPrice) : 'um valor maior'}.`}
                  </span>
                </div>
              )}
            </div>

            {/* Footer Action */}
            <div className="border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={handleLoad}
                className="glass-shimmer inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0071E3] py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#1C8DFF]"
              >
                Carregar este cenário no Demo
                <ArrowRight className="h-4 w-4" />
              </motion.button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
