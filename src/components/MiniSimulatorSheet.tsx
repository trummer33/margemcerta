'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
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
    rateLabel: '27,7%',
    commission: 23.0,
    payment: 3.2,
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
    rateLabel: '20% + R$4,50',
    commission: 20.0,
    payment: 0,
    anticipation: 0,
    fixedFee: 4.5,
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

export interface MiniSimulatorSheetProps {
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
  const { isAuthenticated } = useApp();
  const [mounted, setMounted] = useState(false);
  const [channelId, setChannelId] =
    useState<(typeof SHEET_CHANNELS)[number]['id']>('balcao');
  const [costText, setCostText] = useState('50,00');
  const [priceText, setPriceText] = useState('100,00');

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

  const selected =
    SHEET_CHANNELS.find((c) => c.id === channelId) ?? SHEET_CHANNELS[0];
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
    onClose();
    router.push(isAuthenticated ? '/simulador' : '/entrar?mode=signup');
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
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-0.5 pb-4">
              {/* Header */}
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Mini simulador ao vivo
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar simulador"
                  className="rounded-full bg-black/[0.05] p-2 text-zinc-700 transition hover:bg-black/10 hover:text-[#1D1D1F] dark:bg-white/[0.1] dark:text-zinc-200 dark:hover:bg-white/15 dark:hover:text-[#F5F5F7]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* macOS Segmented Control with sliding layoutId pill */}
              <div>
                <span className="mb-2 block text-xs font-medium text-zinc-700 dark:text-zinc-200">
                  Canal de venda (taxa ilustrativa: {selected.rateLabel})
                </span>
                <div className="relative grid grid-cols-4 rounded-xl border border-black/[0.08] bg-black/[0.05] p-1 dark:border-white/[0.1] dark:bg-white/[0.08]">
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
                        <span className="block whitespace-nowrap">{ch.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="text-xs text-zinc-500 dark:text-zinc-400">Prévia ilustrativa. Ajuste suas taxas, impostos e demais custos no simulador completo.</p>

              {/* Inputs */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="sheet-cost"
                    className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-200"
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
                    className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-200"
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
                    <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Lucro estimado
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
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Preço ideal (25% margem)
                  </span>
                  <span className="font-mono text-lg font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {result.idealPrice !== null
                      ? formatBRL(result.idealPrice)
                      : 'Inviável'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
                  <span>Taxas + imposto ilustrativo (6%)</span>
                  <span className="font-mono font-medium tabular-nums">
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
            <div className="shrink-0 border-t border-black/[0.06] pt-4 pb-[max(0.25rem,env(safe-area-inset-bottom))] dark:border-white/[0.08]">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={handleLoad}
                className="glass-shimmer inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#087E73] py-3 text-sm font-medium text-white shadow-sm transition hover:bg-[#066B62] dark:bg-[#087E73] dark:hover:bg-[#066B62]"
              >
                {isAuthenticated
                  ? 'Abrir no Simulador completo'
                  : 'Criar conta e simular grátis'}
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
