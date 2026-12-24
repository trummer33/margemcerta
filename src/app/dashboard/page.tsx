'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Calculator,
  ChevronDown,
  Download,
  FileJson,
  Package,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '@/components/AppShell';
import { DemoLimitBanner } from '@/components/DemoLimitBanner';
import { MarginBadge } from '@/components/MarginBadge';
import { useApp } from '@/context/AppContext';
import { DEMO_PRODUCTS } from '@/lib/demo-data';
import {
  calculateProductMetrics,
  formatBRL,
  formatPercent,
  getMarginStatus,
} from '@/lib/pricing';

type ChannelGroupFilter =
  | 'all'
  | 'balcao'
  | 'revenda'
  | 'loja_propria'
  | 'ifood'
  | 'mercado_livre'
  | 'shopee';

type PeriodKey = '7d' | '30d' | '90d' | '12m';

const CHANNEL_FILTERS: Array<{ key: ChannelGroupFilter; label: string }> = [
  { key: 'all', label: 'Todos' },
  { key: 'balcao', label: 'Balcão / WhatsApp' },
  { key: 'revenda', label: 'Revenda / consignado' },
  { key: 'loja_propria', label: 'Loja própria / online' },
  { key: 'mercado_livre', label: 'Mercado Livre' },
  { key: 'shopee', label: 'Shopee' },
  { key: 'ifood', label: 'iFood' },
];

const PERIOD_OPTIONS: Array<{
  key: PeriodKey;
  label: string;
  multiplier: number;
}> = [
  { key: '7d', label: '7 dias', multiplier: 7 / 30 },
  { key: '30d', label: '30 dias', multiplier: 1 },
  { key: '90d', label: '90 dias', multiplier: 3 },
  { key: '12m', label: '12 meses', multiplier: 12 },
];

function matchesChannelGroup(
  channelName: string,
  filter: ChannelGroupFilter
): boolean {
  if (filter === 'all') return true;
  const lower = channelName.toLowerCase();
  if (filter === 'balcao') {
    return (
      lower.includes('balcão') ||
      lower.includes('balcao') ||
      lower.includes('whatsapp')
    );
  }
  if (filter === 'revenda') return lower.includes('revend') || lower.includes('consign') || lower.includes('atacado');
  if (filter === 'loja_propria') return lower.includes('nuvemshop') || lower.includes('loja própria') || lower.includes('loja propria') || lower.includes('online');
  if (filter === 'ifood') return lower.includes('ifood');
  if (filter === 'mercado_livre')
    return lower.includes('mercado livre') || lower.includes('ml');
  if (filter === 'shopee') return lower.includes('shopee');
  return true;
}

export default function DashboardPage() {
  const {
    products,
    organization,
    canAccessAdmin,
    reconciliations,
    totalMonthlyFixedCosts,
    allocatedFixedCostPerUnit,
    theme,
    trackExport,
    bulkImportProducts,
    addToast,
  } = useApp();

  const [seedingSamples, setSeedingSamples] = useState(false);

  const [channelGroup, setChannelGroup] = useState<ChannelGroupFilter>('all');
  const [period, setPeriod] = useState<PeriodKey>('30d');
  const [chartGroupBy, setChartGroupBy] = useState<'channel' | 'product'>(
    'channel'
  );
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const activePeriod =
    PERIOD_OPTIONS.find((p) => p.key === period) ?? PERIOD_OPTIONS[1];

  const enrichedProducts = useMemo(() => {
    return products
      .filter((p) => matchesChannelGroup(p.channel_name, channelGroup))
      .map((product) => {
        const metrics = calculateProductMetrics(
          product,
          allocatedFixedCostPerUnit,
          totalMonthlyFixedCosts
        );
        const periodUnits =
          Math.max(0, product.monthly_units_sold || 0) *
          activePeriod.multiplier;
        const grossRevenue = product.selling_price * periodUnits;
        const totalFeesAndCosts =
          (metrics.totalUnitCost + metrics.totalDeductions) * periodUnits;
        const periodNetProfit = metrics.netProfit * periodUnits;

        return {
          product,
          metrics,
          units: periodUnits,
          grossRevenue,
          totalFeesAndCosts,
          periodNetProfit,
        };
      });
  }, [
    products,
    channelGroup,
    allocatedFixedCostPerUnit,
    totalMonthlyFixedCosts,
    activePeriod.multiplier,
  ]);

  const kpis = useMemo(() => {
    const totalGross = enrichedProducts.reduce(
      (acc, i) => acc + i.grossRevenue,
      0
    );
    const totalNetProfit = enrichedProducts.reduce(
      (acc, i) => acc + i.periodNetProfit,
      0
    );
    const totalUnits = enrichedProducts.reduce((acc, i) => acc + i.units, 0);
    const totalPaidTraffic = enrichedProducts.reduce((acc,i)=>acc+i.metrics.paidTrafficCost*i.units,0);
    const totalNetRevenueAfterFees = enrichedProducts.reduce(
      (acc, i) => acc + i.metrics.netRevenueAfterFees * i.units,
      0
    );

    const avgMarginPct =
      totalGross > 0
        ? (totalNetProfit / totalGross) * 100
        : enrichedProducts.length > 0
          ? enrichedProducts.reduce(
              (acc, i) => acc + i.metrics.netMarginPct,
              0
            ) / enrichedProducts.length
          : 0;

    const realAvgTicket =
      totalUnits > 0
        ? totalNetRevenueAfterFees / totalUnits
        : enrichedProducts.length > 0
          ? enrichedProducts.reduce(
              (acc, i) => acc + i.metrics.netRevenueAfterFees,
              0
            ) / enrichedProducts.length
          : 0;

    const dangerItems = enrichedProducts.filter(
      (i) => i.metrics.status === 'danger'
    );
    const negativeCount = enrichedProducts.filter(
      (i) => i.metrics.netProfit < 0
    ).length;

    return {
      totalGross,
      totalNetProfit,
      totalPaidTraffic,
      avgMarginPct,
      realAvgTicket,
      dangerCount: dangerItems.length,
      negativeCount,
      dangerItems,
    };
  }, [enrichedProducts]);

  const chartData = useMemo(() => {
    if (chartGroupBy === 'channel') {
      const map = new Map<
        string,
        {
          name: string;
          faturamentoBruto: number;
          taxasCustos: number;
          lucroLiquido: number;
        }
      >();

      enrichedProducts.forEach((item) => {
        const key = item.product.channel_name || 'Outros';
        const existing = map.get(key) || {
          name: key,
          faturamentoBruto: 0,
          taxasCustos: 0,
          lucroLiquido: 0,
        };
        existing.faturamentoBruto += item.grossRevenue;
        existing.taxasCustos += item.totalFeesAndCosts;
        existing.lucroLiquido += item.periodNetProfit;
        map.set(key, existing);
      });

      return Array.from(map.values()).map((d) => ({
        ...d,
        faturamentoBruto: Number(d.faturamentoBruto.toFixed(2)),
        taxasCustos: Number(d.taxasCustos.toFixed(2)),
        lucroLiquido: Number(d.lucroLiquido.toFixed(2)),
      }));
    }

    return enrichedProducts.slice(0, 8).map((item) => ({
      name:
        item.product.name.length > 16
          ? `${item.product.name.slice(0, 16)}…`
          : item.product.name,
      faturamentoBruto: Number(item.grossRevenue.toFixed(2)),
      taxasCustos: Number(item.totalFeesAndCosts.toFixed(2)),
      lucroLiquido: Number(item.periodNetProfit.toFixed(2)),
    }));
  }, [enrichedProducts, chartGroupBy]);

  const topProfitable = useMemo(() => {
    return [...enrichedProducts]
      .sort((a, b) => b.metrics.netMarginPct - a.metrics.netMarginPct)
      .slice(0, 5);
  }, [enrichedProducts]);

  const topVillains = useMemo(() => {
    return [...enrichedProducts]
      .sort((a, b) => a.metrics.netMarginPct - b.metrics.netMarginPct)
      .slice(0, 5);
  }, [enrichedProducts]);

  const handleExportExecutiveReport = async (format: 'csv' | 'json') => {
    setExportOpen(false);
    const allowed = await trackExport();
    if (!allowed) return;
    const generatedAt = new Date().toISOString();

    if (format === 'json') {
      const payload = {
        empresa: organization?.name || 'Minha Empresa',
        gerado_em: generatedAt,
        filtro_canal:
          CHANNEL_FILTERS.find((c) => c.key === channelGroup)?.label ?? 'Todos',
        periodo_simulado: activePeriod.label,
        resumo_executivo: {
          produtos_analisados: enrichedProducts.length,
          faturamento_bruto_estimado: Number(kpis.totalGross.toFixed(2)),
          lucro_liquido_estimado: Number(kpis.totalNetProfit.toFixed(2)),
          margem_liquida_media_pct: Number(kpis.avgMarginPct.toFixed(2)),
          ticket_medio_real: Number(kpis.realAvgTicket.toFixed(2)),
          itens_em_zona_de_prejuizo_ou_risco: kpis.dangerCount,
        },
        itens_em_prejuizo_ou_risco: kpis.dangerItems.map(
          ({ product, metrics }) => ({
            produto: product.name,
            canal: product.channel_name,
            preco_atual: Number(product.selling_price.toFixed(2)),
            preco_sugerido:
              metrics.idealPrice !== null
                ? Number(metrics.idealPrice.toFixed(2))
                : null,
            margem_atual_pct: Number(metrics.netMarginPct.toFixed(2)),
            trafego_pago_unitario: metrics.paidTrafficCost,
          })
        ),
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `margemcerta-relatorio-executivo-${period}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      const header = [
        'Produto',
        'SKU',
        'Canal',
        'Preco Atual (R$)',
        'Preco Sugerido (R$)',
        'Lucro Unit (R$)',
        'Margem Atual (%)',
        `Lucro Periodo (${activePeriod.label})`,
        'Tráfego pago por unidade (R$)',
      ];

      const rows = enrichedProducts.map(({ product, metrics, periodNetProfit }) =>
        [
          `"${product.name.replace(/"/g, '""')}"`,
          product.sku,
          `"${product.channel_name.replace(/"/g, '""')}"`,
          product.selling_price.toFixed(2).replace('.', ','),
          metrics.idealPrice !== null
            ? metrics.idealPrice.toFixed(2).replace('.', ',')
            : 'Inviavel',
          metrics.netProfit.toFixed(2).replace('.', ','),
          metrics.netMarginPct.toFixed(2).replace('.', ','),
          periodNetProfit.toFixed(2).replace('.', ','),
          metrics.paidTrafficCost.toFixed(4).replace('.',','),
        ].join(';')
      );

      const csv = '\uFEFF' + [header.join(';'), ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `margemcerta-relatorio-executivo-${period}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }

    addToast({
      type: 'success',
      title: `Relatório ${format.toUpperCase()} exportado`,
    });
  };

  const gridColor =
    theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';
  const tickColor = theme === 'dark' ? '#A1A1AA' : '#64748B';
  const grossTopColor = theme === 'dark' ? '#38BDF8' : '#0EA5E9';
  const grossBottomColor = theme === 'dark' ? '#6366F1' : '#4F46E5';
  const feesTopColor = theme === 'dark' ? '#FB7185' : '#F43F5E';
  const feesBottomColor = theme === 'dark' ? '#F59E0B' : '#F97316';
  const profitBarColor = theme === 'dark' ? '#34D399' : '#047857';
  const lossBarColor = theme === 'dark' ? '#FB7185' : '#BE123C';

  const divergentReconciliations = useMemo(
    () => reconciliations.filter((r) => Math.abs(r.divergencePct) >= 0.5),
    [reconciliations]
  );

  const springCard = {
    type: 'spring' as const,
    stiffness: 340,
    damping: 26,
  };

  return (
    <AppShell>
      <DemoLimitBanner />

      {divergentReconciliations.length > 0 && (
        <motion.div
          role="alert"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card-ios mb-6 flex flex-col gap-3 border-[#D97706]/30 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#FFD60A]/30"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706] dark:text-[#FFD60A]" />
            <div className="text-xs">
              <p className="font-semibold text-[#D97706] dark:text-[#FFD60A]">
                Divergência de Taxas Detectada (
                {divergentReconciliations.length}{' '}
                {divergentReconciliations.length === 1 ? 'canal' : 'canais'})
              </p>
              <div className="mt-1 space-y-0.5 text-zinc-600 dark:text-zinc-400">
                {divergentReconciliations.map((rec) => (
                  <p key={rec.id}>
                    <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {rec.channelName}
                    </span>
                    : {formatPercent(rec.expectedRatePct)} →{' '}
                    <span className="font-mono font-semibold tabular-nums text-[#D97706] dark:text-[#FFD60A]">
                      {formatPercent(rec.effectiveRatePct)}
                    </span>{' '}
                    ({formatBRL(rec.monthlyImpactBRL)}/mês)
                  </p>
                ))}
              </div>
            </div>
          </div>
          <Link
            href="/produtos"
            className="shrink-0 text-xs font-medium text-[#0071E3] hover:underline dark:text-[#0A84FF]"
          >
            Revisar →
          </Link>
        </motion.div>
      )}

      {products.length === 0 && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card-ios mb-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
              Comece adicionando seu catálogo
            </h2>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              Cadastre seu 1.º produto ou adicione 5 exemplos fictícios de nichos variados para conhecer o gráfico e os alertas. Os exemplos serão salvos somente ao clicar no botão e podem ser removidos no catálogo.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/produtos"
              className="btn-apple-primary rounded-full px-4 py-2 text-xs"
            >
              Cadastrar 1.º produto
            </Link>
            <button
              type="button"
              disabled={seedingSamples}
              onClick={async () => {
                setSeedingSamples(true);
                if (products.length > 0) {
                  setSeedingSamples(false);
                  return;
                }
                const samples = DEMO_PRODUCTS.map((item) => ({
                  name: item.name,
                  sku: item.sku,
                  category: item.category,
                  cmv: item.cmv,
                  packaging_cost: item.packaging_cost,
                  labor_cost: item.labor_cost,
                  semijewelry_cost: item.semijewelry_cost ?? null,
                  ...(item.niche_cost ? { niche_cost: item.niche_cost } : {}),
                  paid_traffic_cost: item.paid_traffic_cost ?? 0,
                  channel_id: null,
                  channel_name: item.channel_name,
                  commission_rate: item.commission_rate,
                  payment_fee_rate: item.payment_fee_rate,
                  anticipation_fee_rate: item.anticipation_fee_rate,
                  fixed_fee: item.fixed_fee,
                  tax_rate: item.tax_rate,
                  selling_price: item.selling_price,
                  desired_margin: item.desired_margin,
                  monthly_units_sold: item.monthly_units_sold,
                }));
                try {
                  await bulkImportProducts(samples);
                } finally {
                  setSeedingSamples(false);
                }
              }}
              className="btn-apple-secondary rounded-full px-4 py-2 text-xs disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
              {seedingSamples ? 'Carregando...' : 'Adicionar 5 exemplos fictícios'}
            </button>
          </div>
        </motion.div>
      )}

      {products.some((p) => p.sku?.startsWith('DEMO-')) && (
        <div role="status" className="glass-card-ios mb-6 flex flex-col gap-2 border-[#D97706]/30 p-4 text-xs sm:flex-row sm:items-center sm:justify-between dark:border-[#FFD60A]/30">
          <p className="text-zinc-700 dark:text-zinc-300"><strong>Exemplos fictícios no catálogo.</strong> As projeções incluem os itens com código DEMO-. Remova esses exemplos pelo catálogo antes de usar seus indicadores reais.</p>
          <Link href="/produtos" className="shrink-0 font-semibold text-[#0071E3] hover:underline dark:text-[#0A84FF]">Revisar produtos →</Link>
        </div>
      )}

      {/* Clean Single-Line Header */}
      <div className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1D1D1F] sm:text-[28px] dark:text-[#F5F5F7]">
            Dashboard
          </h1>
          <p className="mt-0.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {canAccessAdmin && organization?.internal_license ? 'Área interna de trabalho e testes' : organization?.name || 'Visão executiva'} · {activePeriod.label}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por canal"
            value={channelGroup}
            onChange={(e) =>
              setChannelGroup(e.target.value as ChannelGroupFilter)
            }
            className="glass-input rounded-full px-3.5 py-2 text-xs font-medium"
          >
            {CHANNEL_FILTERS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Período simulado"
            value={period}
            onChange={(e) => setPeriod(e.target.value as PeriodKey)}
            className="glass-input rounded-full px-3.5 py-2 text-xs font-medium"
          >
            {PERIOD_OPTIONS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>

          <div ref={exportRef} className="relative">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              disabled={enrichedProducts.length === 0}
              onClick={() => setExportOpen((o) => !o)}
              className="btn-apple-secondary rounded-full px-3.5 py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </motion.button>

            {exportOpen && (
              <div className="glass-panel absolute right-0 z-20 mt-1.5 w-44 p-1">
                <button
                  type="button"
                  onClick={() => handleExportExecutiveReport('csv')}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs text-[#1D1D1F] transition hover:bg-black/[0.05] dark:text-[#F5F5F7] dark:hover:bg-white/[0.08]"
                >
                  <Download className="h-3.5 w-3.5 text-zinc-500" />
                  Exportar CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleExportExecutiveReport('json')}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs text-[#1D1D1F] transition hover:bg-black/[0.05] dark:text-[#F5F5F7] dark:hover:bg-white/[0.08]"
                >
                  <FileJson className="h-3.5 w-3.5 text-zinc-500" />
                  Exportar JSON
                </button>
              </div>
            )}
          </div>

          <Link
            href="/simulador"
            className="glass-shimmer inline-flex items-center gap-1.5 rounded-full bg-[#0071E3] px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-[#0077ED] active:scale-[0.96] dark:bg-[#0A84FF] dark:hover:bg-[#1C8DFF]"
          >
            <Calculator className="h-3.5 w-3.5" />
            Simular preço
          </Link>
        </div>
      </div>

      {enrichedProducts.length === 0 ? (
        <div className="glass-card-ios flex flex-col items-center justify-center p-12 text-center">
          <Package className="h-8 w-8 text-zinc-400" />
          <h2 className="mt-4 text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Nenhum produto neste filtro
          </h2>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            Cadastre seu primeiro produto ou simule um preço para ver os gráficos.
          </p>
          <div className="mt-5">
            {channelGroup !== 'all' ? (
              <button
                type="button"
                onClick={() => setChannelGroup('all')}
                className="btn-apple-primary rounded-full px-5 py-2.5 text-xs"
              >
                Ver todos os canais
              </button>
            ) : (
              <Link
                href="/simulador"
                className="btn-apple-primary rounded-full px-5 py-2.5 text-xs"
              >
                Abrir Simulador
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={springCard}
            className={`rounded-[24px] border p-5 sm:p-7 ${kpis.totalNetProfit > 0 ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-700/70 dark:bg-emerald-950/70' : kpis.totalNetProfit < 0 ? 'border-red-300 bg-red-50 dark:border-red-700/70 dark:bg-red-950/70' : 'border-zinc-200 bg-white/85 dark:border-zinc-700 dark:bg-zinc-900'}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Lucro líquido estimado · {activePeriod.label}</p>
                <motion.p key={`profit-${channelGroup}-${period}`} initial={{ opacity: 0.4, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className={`mt-2 break-words font-mono text-4xl font-extrabold leading-tight tracking-tight tabular-nums sm:text-5xl ${kpis.totalNetProfit > 0 ? 'text-emerald-800 dark:text-emerald-300' : kpis.totalNetProfit < 0 ? 'text-red-800 dark:text-red-300' : 'text-zinc-800 dark:text-zinc-100'}`}>
                  {formatBRL(kpis.totalNetProfit)}
                </motion.p>
                <p className="mt-2 text-sm font-medium text-zinc-600 dark:text-zinc-300">{kpis.totalNetProfit > 0 ? 'Resultado positivo' : kpis.totalNetProfit < 0 ? 'Resultado em prejuízo' : 'Resultado zerado'}</p>
              </div>
              <div className="w-full rounded-xl bg-white/65 px-4 py-3 sm:w-auto dark:bg-black/20">
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Faturamento bruto estimado</p>
                <p className="mt-1 text-lg font-bold tabular-nums">{formatBRL(kpis.totalGross)}</p>
              </div>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">Base: {enrichedProducts.length} {enrichedProducts.length === 1 ? 'produto' : 'produtos'} · vendas estimadas, não valores recebidos.</p>
          </motion.div>
          {/* Indicadores complementares */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="glass-card-ios p-5 sm:p-6">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Tráfego pago estimado</p>
              <p className="mt-2.5 break-words font-mono text-[2rem] font-bold leading-none tracking-tight tabular-nums">{formatBRL(kpis.totalPaidTraffic)}</p>
              <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">Custo por unidade × volume estimado · já descontado do lucro.</p>
            </div>
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ ...springCard, delay: 0 }}
              whileHover={{ y: -3, scale: 1.01 }}
              className="glass-card-ios p-5 sm:p-6"
            >
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Margem líquida média
              </p>
              <motion.p
                key={`avg-${channelGroup}-${period}`}
                initial={{ opacity: 0.4, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="mt-2.5 font-mono text-[2rem] font-bold leading-none tracking-tight tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                {formatPercent(kpis.avgMarginPct)}
              </motion.p>
              <div className="mt-3">
                <MarginBadge
                  marginPct={kpis.avgMarginPct}
                  status={getMarginStatus(kpis.avgMarginPct)}
                />
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ ...springCard, delay: 0.05 }}
              whileHover={{ y: -3, scale: 1.01 }}
              className="glass-card-ios p-5 sm:p-6"
            >
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Ticket médio real
              </p>
              <motion.p
                key={`ticket-${channelGroup}-${period}`}
                initial={{ opacity: 0.4, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="mt-2.5 font-mono text-[2rem] font-bold leading-none tracking-tight tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                {formatBRL(kpis.realAvgTicket)}
              </motion.p>
              <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
                Líquido pós-taxas
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ ...springCard, delay: 0.1 }}
              whileHover={{ y: -3, scale: 1.01 }}
            >
              <Link
                href="/produtos?status=danger"
                className="glass-card-ios group block h-full p-5 transition sm:p-6"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Em zona de risco
                  </p>
                  <ArrowUpRight className="h-4 w-4 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF]" />
                </div>
                <motion.p
                  key={`danger-${channelGroup}-${period}`}
                  initial={{ opacity: 0.4, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className={`mt-2.5 font-mono text-[2rem] font-bold leading-none tracking-tight tabular-nums ${
                    kpis.dangerCount > 0
                      ? 'text-[#DC2626] dark:text-[#FF453A]'
                      : 'text-[#16A34A] dark:text-[#30D158]'
                  }`}
                >
                  {kpis.dangerCount}
                </motion.p>
                <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
                  {kpis.dangerCount > 0
                    ? `${kpis.negativeCount} no prejuízo`
                    : 'Catálogo saudável'}
                </p>
              </Link>
            </motion.div>


          </div>

          {/* Animated Intuitive Main Chart */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...springCard, delay: 0.18 }}
            className="glass-card-ios p-5 sm:p-7"
          >
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Faturamento vs. Custos vs. Lucro Líquido
                </h2>
                {/* Clean Visual Legend Pills */}
                <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        background: `linear-gradient(180deg, ${grossTopColor}, ${grossBottomColor})`,
                      }}
                    />
                    Faturamento
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        background: `linear-gradient(180deg, ${feesTopColor}, ${feesBottomColor})`,
                      }}
                    />
                    Custos & Taxas
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        background: profitBarColor,
                      }}
                    />
                    Lucro Líquido
                  </span>
                  <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{background:lossBarColor}}/>Prejuízo</span>
                </div>
              </div>

              <div className="glass-subpanel inline-flex self-start rounded-full p-1 sm:self-auto">
                {(['channel', 'product'] as const).map((mode) => {
                  const active = chartGroupBy === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setChartGroupBy(mode)}
                      className={`relative rounded-full px-3.5 py-1 text-xs font-medium transition ${
                        active
                          ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                          : 'text-zinc-500 hover:text-[#1D1D1F] dark:text-zinc-400 dark:hover:text-[#F5F5F7]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="dash-chart-tab"
                          transition={{
                            type: 'spring',
                            stiffness: 380,
                            damping: 30,
                          }}
                          className="absolute inset-0 rounded-full bg-white/90 shadow-sm dark:bg-white/[0.15]"
                        />
                      )}
                      <span className="relative z-10">
                        {mode === 'channel' ? 'Por canal' : 'Por produto'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="h-72 w-full sm:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  key={`${chartGroupBy}-${channelGroup}-${period}`}
                  data={chartData}
                  margin={{ top: 10, right: 8, left: -8, bottom: 4 }}
                >
                  <defs>
                    <linearGradient
                      id="dashGrossGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor={grossTopColor}
                        stopOpacity={0.95}
                      />
                      <stop
                        offset="100%"
                        stopColor={grossBottomColor}
                        stopOpacity={0.65}
                      />
                    </linearGradient>
                    <linearGradient
                      id="dashFeesGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor={feesTopColor}
                        stopOpacity={0.95}
                      />
                      <stop
                        offset="100%"
                        stopColor={feesBottomColor}
                        stopOpacity={0.65}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    strokeDasharray="4 6"
                    stroke={gridColor}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: tickColor, fontSize: 11, fontWeight: 500 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: tickColor, fontSize: 11, fontWeight: 500 }}
                    axisLine={false}
                    tickLine={false}
                    domain={['auto', 'auto']}
                    tickFormatter={(val) =>
                      `R$${Math.abs(val) >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`
                    }
                  />
                  <ReferenceLine y={0} stroke={tickColor} strokeOpacity={0.5} />
                  <Tooltip
                    cursor={{
                      fill:
                        theme === 'dark'
                          ? 'rgba(255,255,255,0.04)'
                          : 'rgba(0,113,227,0.05)',
                      radius: 10,
                    }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      const gross = Number(
                        payload.find((p) => p.dataKey === 'faturamentoBruto')
                          ?.value ?? 0
                      );
                      const costs = Number(
                        payload.find((p) => p.dataKey === 'taxasCustos')
                          ?.value ?? 0
                      );
                      const profit = Number(
                        payload.find((p) => p.dataKey === 'lucroLiquido')
                          ?.value ?? 0
                      );
                      const margin = gross > 0 ? (profit / gross) * 100 : 0;
                      return (
                        <div className="glass-panel min-w-[190px] p-3 text-xs">
                          <p className="mb-2 font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                            {label}
                          </p>
                          <div className="space-y-1">
                            <div className="flex justify-between gap-4">
                              <span className="text-zinc-500">Faturamento</span>
                              <span className="font-mono font-semibold tabular-nums">
                                {formatBRL(gross)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-zinc-500">
                                Custos & Taxas
                              </span>
                              <span className="font-mono font-semibold tabular-nums text-[#F43F5E] dark:text-[#FB7185]">
                                {formatBRL(costs)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-4 border-t border-black/[0.06] pt-1 dark:border-white/[0.08]">
                              <span className="text-zinc-500">
                                Lucro Líquido
                              </span>
                              <span
                                className={`font-mono font-bold tabular-nums ${
                                  profit >= 0
                                    ? 'text-[#16A34A] dark:text-[#30D158]'
                                    : 'text-[#DC2626] dark:text-[#FF453A]'
                                }`}
                              >
                                {formatBRL(profit)} ({formatPercent(margin)})
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="faturamentoBruto"
                    name="Faturamento Bruto"
                    fill="url(#dashGrossGrad)"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={28}
                    isAnimationActive
                    animationDuration={750}
                    animationEasing="ease-out"
                  />
                  <Bar
                    dataKey="taxasCustos"
                    name="Taxas & Custos"
                    fill="url(#dashFeesGrad)"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={28}
                    isAnimationActive
                    animationDuration={850}
                    animationEasing="ease-out"
                  />
                  <Bar
                    dataKey="lucroLiquido"
                    name="Lucro Líquido"
                    fill={profitBarColor}
                    radius={5}
                    maxBarSize={34}
                    isAnimationActive
                    animationDuration={950}
                    animationEasing="ease-out"
                  >
                    {chartData.map((entry, i) => <Cell key={`profit-${i}`} fill={entry.lucroLiquido < 0 ? lossBarColor : profitBarColor} />)}
                  </Bar>
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          {/* Clean Visual Top 5 Lists */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...springCard, delay: 0.22 }}
              className="glass-card-ios p-5 sm:p-6"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Top 5 mais lucrativos
                </h3>
                <Link
                  href="/produtos"
                  className="text-xs font-medium text-[#0071E3] transition hover:opacity-80 dark:text-[#0A84FF]"
                >
                  Ver todos
                </Link>
              </div>
              <div className="space-y-3.5">
                {topProfitable.map(({ product, metrics }, idx) => {
                  const barW = Math.min(100, Math.max(8, metrics.netMarginPct * 2));
                  return (
                    <div key={product.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                            {product.name}
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {product.channel_name} ·{' '}
                            <span className="font-mono tabular-nums">
                              {formatBRL(product.selling_price)}
                            </span>
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2.5">
                          <span className="font-mono text-xs font-semibold tabular-nums text-[#16A34A] dark:text-[#30D158]">
                            +{formatBRL(metrics.netProfit)}
                          </span>
                          <MarginBadge
                            marginPct={metrics.netMarginPct}
                            status={metrics.status}
                            showLabel={false}
                          />
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.05] dark:bg-white/[0.07]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${barW}%` }}
                          transition={{
                            duration: 0.65,
                            delay: 0.1 + idx * 0.06,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="h-full rounded-full bg-gradient-to-r from-[#16A34A] to-[#34D399]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...springCard, delay: 0.26 }}
              className="glass-card-ios p-5 sm:p-6"
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Top 5 vilões da margem
                </h3>
                <Link
                  href="/produtos?status=danger"
                  className="text-xs font-medium text-[#0071E3] transition hover:opacity-80 dark:text-[#0A84FF]"
                >
                  Auditar
                </Link>
              </div>
              <div className="space-y-3.5">
                {topVillains.map(({ product, metrics }, idx) => {
                  const isNeg = metrics.netProfit < 0;
                  const barW = Math.min(
                    100,
                    Math.max(10, Math.abs(metrics.netMarginPct) * 2.5)
                  );
                  return (
                    <div key={product.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                            {product.name}
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            <span className="font-mono tabular-nums">
                              {formatBRL(product.selling_price)}
                            </span>
                            {metrics.idealPrice !== null && (
                              <>
                                {' '}
                                →{' '}
                                <span className="font-mono font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                                  {formatBRL(metrics.idealPrice)}
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2.5">
                          <span
                            className={`font-mono text-xs font-semibold tabular-nums ${
                              isNeg
                                ? 'text-[#DC2626] dark:text-[#FF453A]'
                                : 'text-[#D97706] dark:text-[#FFD60A]'
                            }`}
                          >
                            {formatBRL(metrics.netProfit)}
                          </span>
                          <MarginBadge
                            marginPct={metrics.netMarginPct}
                            status={metrics.status}
                            showLabel={false}
                          />
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.05] dark:bg-white/[0.07]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${barW}%` }}
                          transition={{
                            duration: 0.65,
                            delay: 0.1 + idx * 0.06,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className={`h-full rounded-full ${
                            isNeg
                              ? 'bg-gradient-to-r from-[#DC2626] to-[#FB7185]'
                              : 'bg-gradient-to-r from-[#D97706] to-[#FBBF24]'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
