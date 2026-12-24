'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowLeft, Check } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { MarginBadge } from '@/components/MarginBadge';
import { ChannelBadge } from '@/components/ChannelBadge';
import { useApp } from '@/context/AppContext';
import {
  ACTIVE_SIM_STORAGE_KEY,
  PENDING_SIM_STORAGE_KEY,
  calculatePricing,
  formatBRL,
  formatPercent,
} from '@/lib/pricing';
import { JEWELRY_CHANNEL_PRESETS } from '@/lib/semijewelry';
import { DEMO_CHANNELS } from '@/lib/demo-data';
import type { SalesChannel } from '@/lib/types';

interface ActiveSimSnapshot {
  productName: string;
  cmv: number;
  packagingCost: number;
  laborCost: number;
  paidTrafficCost?: number;
  jewelry?: import('@/lib/semijewelry').SemijewelryCost | null;
  niche?: import('@/lib/niche-cost').NicheCost | null;
  category?: string;
  taxRate: number;
  sellingPrice: number;
  desiredMargin: number;
  monthlyUnits: number;
  selectedChannelId?: string;
}

const DEFAULT_SNAPSHOT: ActiveSimSnapshot = {
  productName: 'Novo produto',
  cmv: 0,
  packagingCost: 0,
  laborCost: 0,
  taxRate: 6.0,
  sellingPrice: 0,
  desiredMargin: 25.0,
  monthlyUnits: 0,
};

const CORE_CHANNEL_GROUPS = [
  {
    key: 'balcao',
    label: 'Balcão / WhatsApp',
    match: (c: SalesChannel) =>
      c.slug === 'balcao' ||
      c.name.toLowerCase().includes('balcão') ||
      c.name.toLowerCase().includes('balcao'),
  },
  {
    key: 'ifood',
    label: 'iFood',
    match: (c: SalesChannel) =>
      c.slug === 'ifood-entrega' || c.name.toLowerCase().includes('ifood'),
  },
  {
    key: 'ml',
    label: 'Mercado Livre',
    match: (c: SalesChannel) =>
      c.slug === 'ml-premium' ||
      c.slug === 'ml-classico' ||
      c.name.toLowerCase().includes('mercado livre'),
  },
  {
    key: 'shopee',
    label: 'Shopee',
    match: (c: SalesChannel) =>
      c.slug === 'shopee' || c.name.toLowerCase().includes('shopee'),
  },
];

export default function SimuladorCanaisPage() {
  const router = useRouter();
  const {
    channels,
    allocatedFixedCostPerUnit,
    totalMonthlyFixedCosts,
    addToast,
  } = useApp();

  const [snapshot, setSnapshot] = useState<ActiveSimSnapshot>(DEFAULT_SNAPSHOT);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(ACTIVE_SIM_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ActiveSimSnapshot>;
        setSnapshot((prev) => ({
          ...prev,
          ...parsed,
        }));
      }
    } catch {
      // Keep defaults
    }
  }, []);

  const primaryChannels = useMemo(() => {
    const standard = channels.length > 0 ? channels : DEMO_CHANNELS;
    const source:SalesChannel[] = (snapshot.jewelry||snapshot.niche) ? [...standard,...JEWELRY_CHANNEL_PRESETS.map(c=>({...c,organization_id:'',slug:c.id,color:'#64748b',is_default:false}))] : standard;
    const picked: SalesChannel[] = [];
    const usedIds = new Set<string>();

    CORE_CHANNEL_GROUPS.forEach((group) => {
      const found = source.find((c) => !usedIds.has(c.id) && group.match(c));
      if (found) {
        picked.push(found);
        usedIds.add(found.id);
      }
    });

    source.forEach((c) => {
      if (!usedIds.has(c.id)) {
        picked.push(c);
        usedIds.add(c.id);
      }
    });

    return picked;
  }, [channels,snapshot.jewelry,snapshot.niche]);

  const evaluated = useMemo(() => {
    const rows = primaryChannels.map((channel) => {
      const calc = calculatePricing({
        cmv: snapshot.cmv,
        packagingCost: snapshot.packagingCost,
        laborCost: snapshot.laborCost,
        paidTrafficCost: snapshot.paidTrafficCost ?? 0,
        allocatedFixedCost: allocatedFixedCostPerUnit,
        commissionRate: channel.commission_rate,
        paymentFeeRate: channel.payment_fee_rate,
        anticipationFeeRate: channel.anticipation_fee_rate,
        fixedFee: channel.fixed_fee,
        taxRate: snapshot.taxRate,
        sellingPrice: snapshot.sellingPrice,
        desiredMargin: snapshot.desiredMargin,
        totalMonthlyFixedCosts,
      });
      return { channel, calc };
    });

    let bestId: string | null = null;
    let bestProfit = -Infinity;
    rows.forEach(({ channel, calc }) => {
      if (calc.netProfit > bestProfit) {
        bestProfit = calc.netProfit;
        bestId = channel.id;
      }
    });

    return { rows, bestId };
  }, [
    primaryChannels,
    snapshot,
    allocatedFixedCostPerUnit,
    totalMonthlyFixedCosts,
  ]);

  const handleUseChannel = (channel: SalesChannel) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(
        PENDING_SIM_STORAGE_KEY,
        JSON.stringify({
          ...snapshot,
          channelId: channel.id,
          channelSlug: channel.slug,
        })
      );
    }
    addToast({
      type: 'info',
      title: `Canal ${channel.name} selecionado`,
    });
    router.push('/simulador');
  };

  const totalUnitCost =
    snapshot.cmv +
    snapshot.packagingCost +
    snapshot.laborCost +
    (snapshot.paidTrafficCost ?? 0) +
    allocatedFixedCostPerUnit;

  return (
    <AppShell>
      {/* Clean Header */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/simulador"
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 transition hover:text-[#1D1D1F] dark:text-zinc-400 dark:hover:text-[#F5F5F7]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar ao Simulador
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            Comparação por Canal
          </h1>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
              {snapshot.productName}
            </span>{' '}
            · Custo{' '}
            <span className="font-mono tabular-nums">
              {formatBRL(totalUnitCost)}
            </span>{' '}
            {snapshot.paidTrafficCost ? <span> · Tráfego pago {formatBRL(snapshot.paidTrafficCost)}/un (mesma hipótese em todos os canais)</span> : null}
            · Venda{' '}
            <span className="font-mono tabular-nums">
              {formatBRL(snapshot.sellingPrice)}
            </span>{' '}
            · Meta{' '}
            <span className="font-mono tabular-nums">
              {formatPercent(snapshot.desiredMargin)}
            </span>
          </p>
        </div>
      </div>

      {/* 4 Channels Side-by-Side */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {evaluated.rows.map(({ channel, calc }, idx) => {
          const isWinner = channel.id === evaluated.bestId;
          return (
            <motion.div
              key={channel.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: idx * 0.05 }}
              whileHover={{ y: -3 }}
              className={`glass-panel flex flex-col justify-between p-6 transition ${
                isWinner
                  ? 'ring-1 ring-[#0071E3]/40 dark:ring-[#0A84FF]/45'
                  : ''
              }`}
            >
              <div>
                <div className="mb-2 min-h-[22px]">
                  {isWinner && (
                    <span className="inline-flex items-center rounded-full bg-[#0071E3]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]">
                      Mais lucrativo
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <ChannelBadge
                    slug={channel.slug}
                    name={channel.name}
                    size="sm"
                  />
                  <h2 className="text-sm font-semibold leading-snug tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {channel.name}
                  </h2>
                </div>

                <p className="mt-1.5 font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                  Taxa: {formatPercent(calc.totalFeeRatePct)}
                  {channel.fixed_fee > 0
                    ? ` + ${formatBRL(channel.fixed_fee)}`
                    : ''}
                </p>

                <div className="mt-6">
                  <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                    Lucro líquido
                  </span>
                  <p
                    className={`mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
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
                    />
                  </div>
                </div>

                <div className="mt-6 border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
                  <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                    Preço ideal ({formatPercent(snapshot.desiredMargin)})
                  </span>
                  <span className="mt-1 block font-mono text-base font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {calc.idealPrice !== null
                      ? formatBRL(calc.idealPrice)
                      : 'Inviável'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleUseChannel(channel)}
                className={`mt-6 w-full py-2 text-xs ${
                  isWinner ? 'btn-apple-primary' : 'btn-apple-secondary'
                }`}
              >
                <Check className="h-3.5 w-3.5" />
                Usar no simulador
              </button>
            </motion.div>
          );
        })}
      </div>
    </AppShell>
  );
}
