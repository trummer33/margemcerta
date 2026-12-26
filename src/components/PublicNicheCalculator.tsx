'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';
import { MarginBadge } from '@/components/MarginBadge';
import {usePublicSimulator} from '@/hooks/usePublicSimulator';
import {
  calculatePricing,
  formatBRL,
  formatInteger,
  formatPercent,
} from '@/lib/pricing';

export interface NicheChannelPreset {
  id: string;
  label: string;
  channelSlug: string;
  commissionRate: number;
  paymentFeeRate: number;
  anticipationFeeRate: number;
  fixedFee: number;
  rateSummary: string;
  note: string;
}

export interface NicheCalculatorConfig {
  nicheTag: string;
  h1: string;
  subtitle: string;
  productNameDefault: string;
  channels: NicheChannelPreset[];
  defaultChannelId: string;
  defaults: {
    cmv: number;
    packagingCost: number;
    extraCost: number;
    taxRate: number;
    sellingPrice: number;
    desiredMargin: number;
    monthlyUnits: number;
  };
  labels: {
    cmv: string;
    cmvHint: string;
    packaging: string;
    packagingHint: string;
    extra: string;
    extraHint: string;
    price: string;
    units: string;
    comparisonTitle: string;
    comparisonSubtitle: string;
    bridgeBullets: string[];
  };
  faqs: Array<{ question: string; answer: string }>;
  crossLink: {
    href: string;
    label: string;
    description: string;
  };
}

const ESSENCIAL_PRICE_BRL = 79;

function parseDecimal(raw: string): number {
  const parsed = Number(raw.replace(',', '.'));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function toInputText(val: number): string {
  return String(val).replace('.', ',');
}

export function PublicNicheCalculator({
  config,
}: {
  config: NicheCalculatorConfig;
}) {
  const {openSimulator,isLoading}=usePublicSimulator();

  const initialChannel =
    config.channels.find((c) => c.id === config.defaultChannelId) ??
    config.channels[0];

  const [selectedChannelId, setSelectedChannelId] = useState(initialChannel.id);
  const [cmvText, setCmvText] = useState(toInputText(config.defaults.cmv));
  const [packagingText, setPackagingText] = useState(
    toInputText(config.defaults.packagingCost)
  );
  const [extraText, setExtraText] = useState(
    toInputText(config.defaults.extraCost)
  );
  const [channelRateText, setChannelRateText] = useState(
    toInputText(
      Number(
        (
          initialChannel.commissionRate +
          initialChannel.paymentFeeRate +
          initialChannel.anticipationFeeRate
        ).toFixed(2)
      )
    )
  );
  const [fixedFeeText, setFixedFeeText] = useState(
    toInputText(initialChannel.fixedFee)
  );
  const [taxRateText, setTaxRateText] = useState(
    toInputText(config.defaults.taxRate)
  );
  const [priceText, setPriceText] = useState(
    toInputText(config.defaults.sellingPrice)
  );
  const [desiredMarginText, setDesiredMarginText] = useState(
    toInputText(config.defaults.desiredMargin)
  );
  const [unitsText, setUnitsText] = useState(
    String(config.defaults.monthlyUnits)
  );

  const selectedChannel =
    config.channels.find((c) => c.id === selectedChannelId) ??
    config.channels[0];

  const handleSelectChannel = (ch: NicheChannelPreset) => {
    setSelectedChannelId(ch.id);
    setChannelRateText(
      toInputText(
        Number(
          (
            ch.commissionRate +
            ch.paymentFeeRate +
            ch.anticipationFeeRate
          ).toFixed(2)
        )
      )
    );
    setFixedFeeText(toInputText(ch.fixedFee));
  };

  const cmv = parseDecimal(cmvText);
  const packagingCost = parseDecimal(packagingText);
  const extraCost = parseDecimal(extraText);
  const totalChannelRate = parseDecimal(channelRateText);
  const fixedFee = parseDecimal(fixedFeeText);
  const taxRate = parseDecimal(taxRateText);
  const sellingPrice = parseDecimal(priceText);
  const desiredMargin = parseDecimal(desiredMarginText);
  const monthlyUnits = Math.max(
    0,
    Math.round(Number(unitsText.replace(/[^0-9]/g, '')) || 0)
  );

  const result = useMemo(
    () =>
      calculatePricing({
        cmv,
        packagingCost: packagingCost + extraCost,
        laborCost: 0,
        commissionRate: totalChannelRate,
        paymentFeeRate: 0,
        anticipationFeeRate: 0,
        fixedFee,
        taxRate,
        sellingPrice,
        desiredMargin,
      }),
    [
      cmv,
      packagingCost,
      extraCost,
      totalChannelRate,
      fixedFee,
      taxRate,
      sellingPrice,
      desiredMargin,
    ]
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
      esencialMultiplier,
    };
  }, [result.netProfit, result.idealPrice, monthlyUnits, desiredMargin]);

  const channelComparison = useMemo(
    () =>
      config.channels.map((ch) => {
        const calc = calculatePricing({
          cmv,
          packagingCost: packagingCost + extraCost,
          laborCost: 0,
          commissionRate: ch.commissionRate,
          paymentFeeRate: ch.paymentFeeRate,
          anticipationFeeRate: ch.anticipationFeeRate,
          fixedFee: ch.fixedFee,
          taxRate,
          sellingPrice,
          desiredMargin,
        });
        return { channel: ch, calc };
      }),
    [
      config.channels,
      cmv,
      packagingCost,
      extraCost,
      taxRate,
      sellingPrice,
      desiredMargin,
    ]
  );

  const handleSaveScenario = () => {
    const scenario = {
      productName: `${config.productNameDefault} (${selectedChannel.label})`,
      cmv,
      packagingCost: packagingCost + extraCost,
      channelSlug: selectedChannel.channelSlug,
      sellingPrice,
      desiredMargin,
      taxRate,
      monthlyUnits,
    };
    if (isLoading) return;
    openSimulator(scenario);
  };

  return (
    <div className="min-h-screen text-[#1D1D1F] dark:text-[#F5F5F7]">
      <PublicHeader />

      <main className="mx-auto max-w-5xl px-4 pt-10 pb-16 sm:px-6 sm:pt-14">
        {/* Hero */}
        <section className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/60 px-3.5 py-1 text-xs font-medium text-[#0071E3] backdrop-blur-xl dark:border-white/15 dark:bg-white/[0.08] dark:text-[#0A84FF]">
            <Calculator className="h-3.5 w-3.5" />
            {config.nicheTag}
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
            {config.h1}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-zinc-600 sm:text-base dark:text-zinc-400">
            {config.subtitle}
          </p>
        </section>

        {/* Interactive Calculator */}
        <section
          aria-label="Calculadora interativa"
          className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          {/* Left: Inputs */}
          <div className="glass-panel space-y-5 p-5 sm:p-6 lg:col-span-7">
            <div>
              <span className="mb-2 block text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                1. Escolha o canal de venda
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {config.channels.map((ch) => {
                  const active = ch.id === selectedChannelId;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => handleSelectChannel(ch)}
                      className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
                        active
                          ? 'border-[#0071E3] bg-[#0071E3]/10 dark:border-[#0A84FF] dark:bg-[#0A84FF]/15'
                          : 'border-black/[0.08] bg-white/50 hover:bg-white/80 dark:border-white/[0.1] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {ch.label}
                        </span>
                        <span className="font-mono text-[11px] font-medium text-[#0071E3] dark:text-[#0A84FF]">
                          {ch.rateSummary}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                        {ch.note}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4 border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
              <span className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                2. Informe custos, taxas e volume
              </span>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="niche-cmv"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    {config.labels.cmv}
                  </label>
                  <span className="mb-1.5 block text-[11px] text-zinc-500 dark:text-zinc-400">
                    {config.labels.cmvHint}
                  </span>
                  <input
                    id="niche-cmv"
                    type="text"
                    inputMode="decimal"
                    value={cmvText}
                    onChange={(e) =>
                      setCmvText(e.target.value.replace(/[^0-9.,]/g, ''))
                    }
                    className="glass-input w-full px-3.5 py-2 font-mono text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="niche-packaging"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    {config.labels.packaging}
                  </label>
                  <span className="mb-1.5 block text-[11px] text-zinc-500 dark:text-zinc-400">
                    {config.labels.packagingHint}
                  </span>
                  <input
                    id="niche-packaging"
                    type="text"
                    inputMode="decimal"
                    value={packagingText}
                    onChange={(e) =>
                      setPackagingText(e.target.value.replace(/[^0-9.,]/g, ''))
                    }
                    className="glass-input w-full px-3.5 py-2 font-mono text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="niche-extra"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    {config.labels.extra}
                  </label>
                  <span className="mb-1.5 block text-[11px] text-zinc-500 dark:text-zinc-400">
                    {config.labels.extraHint}
                  </span>
                  <input
                    id="niche-extra"
                    type="text"
                    inputMode="decimal"
                    value={extraText}
                    onChange={(e) =>
                      setExtraText(e.target.value.replace(/[^0-9.,]/g, ''))
                    }
                    className="glass-input w-full px-3.5 py-2 font-mono text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="niche-price"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    {config.labels.price}
                  </label>
                  <span className="mb-1.5 block text-[11px] text-zinc-500 dark:text-zinc-400">
                    Quanto você cobra hoje do cliente
                  </span>
                  <input
                    id="niche-price"
                    type="text"
                    inputMode="decimal"
                    value={priceText}
                    onChange={(e) =>
                      setPriceText(e.target.value.replace(/[^0-9.,]/g, ''))
                    }
                    className="glass-input w-full px-3.5 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label
                    htmlFor="niche-channel-rate"
                    className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-300"
                  >
                    Taxa canal (%)
                  </label>
                  <input
                    id="niche-channel-rate"
                    type="text"
                    inputMode="decimal"
                    value={channelRateText}
                    onChange={(e) =>
                      setChannelRateText(
                        e.target.value.replace(/[^0-9.,]/g, '')
                      )
                    }
                    className="glass-input w-full px-3 py-2 font-mono text-xs tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="niche-fixed-fee"
                    className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-300"
                  >
                    Taxa fixa (R$)
                  </label>
                  <input
                    id="niche-fixed-fee"
                    type="text"
                    inputMode="decimal"
                    value={fixedFeeText}
                    onChange={(e) =>
                      setFixedFeeText(e.target.value.replace(/[^0-9.,]/g, ''))
                    }
                    className="glass-input w-full px-3 py-2 font-mono text-xs tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="niche-tax"
                    className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-300"
                  >
                    Imposto (%)
                  </label>
                  <input
                    id="niche-tax"
                    type="text"
                    inputMode="decimal"
                    value={taxRateText}
                    onChange={(e) =>
                      setTaxRateText(e.target.value.replace(/[^0-9.,]/g, ''))
                    }
                    className="glass-input w-full px-3 py-2 font-mono text-xs tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="niche-margin"
                    className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-300"
                  >
                    Margem alvo (%)
                  </label>
                  <input
                    id="niche-margin"
                    type="text"
                    inputMode="decimal"
                    value={desiredMarginText}
                    onChange={(e) =>
                      setDesiredMarginText(
                        e.target.value.replace(/[^0-9.,]/g, '')
                      )
                    }
                    className="glass-input w-full px-3 py-2 font-mono text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="max-w-xs">
                <label
                  htmlFor="niche-units"
                  className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-200"
                >
                  {config.labels.units}
                </label>
                <input
                  id="niche-units"
                  type="text"
                  inputMode="numeric"
                  value={unitsText}
                  onChange={(e) =>
                    setUnitsText(e.target.value.replace(/[^0-9]/g, ''))
                  }
                  className="glass-input w-full px-3.5 py-2 font-mono text-sm tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Right: Live Result + Monthly Bleeding + Essencial Bridge */}
          <div className="space-y-5 lg:col-span-5">
            <div className="glass-panel space-y-4 p-5 sm:p-6">
              {result.validationError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl bg-[#DC2626]/10 p-3 text-xs text-[#DC2626] dark:bg-[#FF453A]/15 dark:text-[#FF453A]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{result.validationError}</span>
                </div>
              )}

              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    Lucro líquido por venda ({selectedChannel.label})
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
                <MarginBadge
                  marginPct={result.netMarginPct}
                  status={result.status}
                  size="md"
                />
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
                <div>
                  <span className="block text-xs text-zinc-600 dark:text-zinc-400">
                    Preço ideal ({formatPercent(desiredMargin, 0)} de margem)
                  </span>
                  <span className="mt-0.5 block font-mono text-2xl font-semibold tabular-nums">
                    {result.idealPrice !== null
                      ? formatBRL(result.idealPrice)
                      : 'Inviável'}
                  </span>
                </div>
                {result.idealPrice !== null && (
                  <button
                    type="button"
                    onClick={() =>
                      setPriceText(toInputText(Number(result.idealPrice!.toFixed(2))))
                    }
                    className="btn-apple-secondary shrink-0 px-3 py-1.5 text-xs"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Testar preço
                  </button>
                )}
              </div>

              <div className="space-y-2 border-t border-black/[0.06] pt-4 text-xs dark:border-white/[0.08]">
                <div className="flex justify-between">
                  <span className="text-zinc-600 dark:text-zinc-400">
                    Custo + embalagem/extras
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatBRL(result.totalUnitCost)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-600 dark:text-zinc-400">
                    Taxas ({formatPercent(result.totalFeeRatePct)}
                    {fixedFee > 0 ? ` + ${formatBRL(fixedFee)}` : ''})
                  </span>
                  <span className="font-mono tabular-nums text-[#D97706] dark:text-[#FFD60A]">
                    -{formatBRL(result.feeAmount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-600 dark:text-zinc-400">
                    Imposto ({formatPercent(taxRate)})
                  </span>
                  <span className="font-mono tabular-nums">
                    -{formatBRL(result.taxAmount)}
                  </span>
                </div>
              </div>

              {monthlyUnits > 0 && (
                <>
                  {monthlyImpact.monthlyLoss > 0 ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl bg-[#DC2626]/10 p-3 text-xs text-[#DC2626] dark:bg-[#FF453A]/15 dark:text-[#FF453A]"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        <strong>
                          Prejuízo de {formatBRL(monthlyImpact.monthlyLoss)}/mês
                        </strong>{' '}
                        em {formatInteger(monthlyUnits)} vendas
                        {monthlyImpact.esencialMultiplier >= 2
                          ? ` — ${monthlyImpact.esencialMultiplier}x o valor do Plano Essencial.`
                          : '.'}
                      </span>
                    </div>
                  ) : monthlyImpact.monthlyGap > 0 ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl bg-[#D97706]/10 p-3 text-xs text-[#B45309] dark:bg-[#FFD60A]/15 dark:text-[#FFD60A]"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        <strong>
                          Você deixa {formatBRL(monthlyImpact.monthlyGap)}/mês na
                          mesa
                        </strong>{' '}
                        abaixo da meta de {formatPercent(desiredMargin, 0)} em{' '}
                        {formatInteger(monthlyUnits)} vendas
                        {monthlyImpact.esencialMultiplier >= 2
                          ? ` (${monthlyImpact.esencialMultiplier}x o Plano Essencial).`
                          : '.'}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2 rounded-xl bg-[#16A34A]/10 p-3 text-xs text-[#15803D] dark:bg-[#30D158]/15 dark:text-[#30D158]">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        Lucro projetado de{' '}
                        <strong>
                          {formatBRL(monthlyImpact.monthlyProfit)}/mês
                        </strong>{' '}
                        neste item. Monitore custos e taxas para não perder essa
                        margem.
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Bridge to Plano Essencial (R$ 79/mês) */}
            <div className="glass-panel border border-[#0071E3]/25 bg-[#0071E3]/[0.05] p-5 dark:border-[#0A84FF]/30 dark:bg-[#0A84FF]/[0.09]">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#0071E3] dark:text-[#0A84FF]">
                Plano Essencial · R$ 79/mês
              </p>
              <h2 className="mt-1 text-base font-semibold tracking-tight">
                Não fique recalculando 1 produto por vez na planilha
              </h2>
              <ul className="mt-3 space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                {config.labels.bridgeBullets.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0071E3] dark:text-[#0A84FF]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleSaveScenario}
                  className="btn-apple-primary w-full py-2.5 text-xs"
                >
                  Salvar este cálculo e proteger meu catálogo
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <Link
                  href="/precos"
                  className="btn-apple-secondary w-full py-2 text-xs"
                >
                  Assinar Plano Essencial (R$ 79/mês) via Pix
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Channel Comparison Table */}
        <section className="mt-12">
          <div className="mb-4">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              {config.labels.comparisonTitle}
            </h2>
            <p className="mt-1 text-xs text-zinc-600 sm:text-sm dark:text-zinc-400">
              {config.labels.comparisonSubtitle}
            </p>
          </div>

          <div className="glass-panel overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="border-b border-black/[0.06] text-zinc-500 dark:border-white/[0.08] dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Canal</th>
                  <th className="px-4 py-3 font-medium">Taxas</th>
                  <th className="px-4 py-3 text-right font-medium">
                    Lucro / venda
                  </th>
                  <th className="px-4 py-3 text-right font-medium">Margem</th>
                  <th className="px-4 py-3 text-right font-medium">
                    Preço ideal ({formatPercent(desiredMargin, 0)})
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {channelComparison.map(({ channel, calc }) => (
                  <tr
                    key={channel.id}
                    className={
                      channel.id === selectedChannelId
                        ? 'bg-[#0071E3]/[0.06] dark:bg-[#0A84FF]/[0.1]'
                        : ''
                    }
                  >
                    <td className="px-4 py-3 font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {channel.label}
                    </td>
                    <td className="px-4 py-3 font-mono text-zinc-600 dark:text-zinc-400">
                      {channel.rateSummary}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                        calc.netProfit >= 0
                          ? 'text-[#16A34A] dark:text-[#30D158]'
                          : 'text-[#DC2626] dark:text-[#FF453A]'
                      }`}
                    >
                      {formatBRL(calc.netProfit)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <MarginBadge
                        marginPct={calc.netMarginPct}
                        status={calc.status}
                        size="sm"
                      />
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-medium tabular-nums">
                      {calc.idealPrice !== null
                        ? formatBRL(calc.idealPrice)
                        : 'Inviável'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* SEO FAQ Section */}
        <section className="mt-12">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            Dúvidas frequentes sobre precificação
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {config.faqs.map((faq) => (
              <article key={faq.question} className="glass-panel p-5">
                <h3 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {faq.question}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {faq.answer}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Cross-link */}
        <section className="mt-10">
          <Link
            href={config.crossLink.href}
            className="glass-panel flex flex-col items-start justify-between gap-3 p-5 transition hover:border-[#0071E3]/40 sm:flex-row sm:items-center"
          >
            <div>
              <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {config.crossLink.label}
              </p>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                {config.crossLink.description}
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#0071E3] dark:text-[#0A84FF]">
              Abrir calculadora
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
