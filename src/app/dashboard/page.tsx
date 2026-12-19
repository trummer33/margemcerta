'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Calculator,
  Calendar,
  DollarSign,
  Download,
  FileJson,
  Filter,
  Package,
  Percent,
  Receipt,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '@/components/AppShell';
import { DemoLimitBanner } from '@/components/DemoLimitBanner';
import { MarginBadge } from '@/components/MarginBadge';
import { useApp } from '@/context/AppContext';
import {
  calculateProductMetrics,
  formatBRL,
  formatPercent,
  getMarginStatus,
} from '@/lib/pricing';

type ChannelGroupFilter =
  | 'all'
  | 'balcao'
  | 'ifood'
  | 'mercado_livre'
  | 'shopee';

type PeriodKey = '7d' | '30d' | '90d' | '12m';

const CHANNEL_FILTERS: Array<{ key: ChannelGroupFilter; label: string }> = [
  { key: 'all', label: 'Todos' },
  { key: 'balcao', label: 'Balcão / WhatsApp' },
  { key: 'ifood', label: 'iFood' },
  { key: 'mercado_livre', label: 'Mercado Livre' },
  { key: 'shopee', label: 'Shopee' },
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
    return lower.includes('balcão') || lower.includes('balcao') || lower.includes('whatsapp');
  }
  if (filter === 'ifood') return lower.includes('ifood');
  if (filter === 'mercado_livre') return lower.includes('mercado livre') || lower.includes('ml');
  if (filter === 'shopee') return lower.includes('shopee');
  return true;
}

export default function DashboardPage() {
  const {
    products,
    organization,
    reconciliations,
    totalMonthlyFixedCosts,
    allocatedFixedCostPerUnit,
    theme,
    trackExport,
    addToast,
  } = useApp();

  const [channelGroup, setChannelGroup] = useState<ChannelGroupFilter>('all');
  const [period, setPeriod] = useState<PeriodKey>('30d');
  const [chartGroupBy, setChartGroupBy] = useState<'channel' | 'product'>(
    'channel'
  );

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
        item.product.name.length > 18
          ? `${item.product.name.slice(0, 18)}…`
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
    const allowed = await trackExport();
    if (!allowed) return;
    const generatedAt = new Date().toISOString();
    const dangerSummary = kpis.dangerItems.map(({ product, metrics }) => {
      const diffBrl =
        metrics.idealPrice !== null
          ? Number((metrics.idealPrice - product.selling_price).toFixed(2))
          : null;
      const diffPct =
        diffBrl !== null && product.selling_price > 0
          ? Number(((diffBrl / product.selling_price) * 100).toFixed(1))
          : null;

      return {
        produto: product.name,
        sku: product.sku,
        canal: product.channel_name,
        preco_atual: Number(product.selling_price.toFixed(2)),
        preco_sugerido:
          metrics.idealPrice !== null
            ? Number(metrics.idealPrice.toFixed(2))
            : null,
        reajuste_sugerido_brl: diffBrl,
        reajuste_sugerido_pct: diffPct,
        lucro_liquido_unit: Number(metrics.netProfit.toFixed(2)),
        margem_atual_pct: Number(metrics.netMarginPct.toFixed(2)),
        margem_alvo_pct: Number(product.desired_margin.toFixed(2)),
      };
    });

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
        itens_em_prejuizo_ou_risco: dangerSummary,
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
        'Status',
        'Preco Atual (R$)',
        'Preco Sugerido (R$)',
        'Reajuste Sugerido (R$)',
        'Reajuste (%)',
        'Lucro Unit (R$)',
        'Margem Atual (%)',
        `Lucro Periodo (${activePeriod.label})`,
      ];

      const rows = enrichedProducts.map(({ product, metrics, periodNetProfit }) => {
        const diffBrl =
          metrics.idealPrice !== null
            ? metrics.idealPrice - product.selling_price
            : null;
        const diffPct =
          diffBrl !== null && product.selling_price > 0
            ? (diffBrl / product.selling_price) * 100
            : null;
        const statusLabel =
          metrics.netProfit < 0
            ? 'Prejuizo'
            : metrics.status === 'danger'
              ? 'Perigo'
              : metrics.status === 'warning'
                ? 'Atencao'
                : 'Saudavel';

        return [
          `"${product.name.replace(/"/g, '""')}"`,
          product.sku,
          `"${product.channel_name.replace(/"/g, '""')}"`,
          statusLabel,
          product.selling_price.toFixed(2).replace('.', ','),
          metrics.idealPrice !== null
            ? metrics.idealPrice.toFixed(2).replace('.', ',')
            : 'Inviavel',
          diffBrl !== null ? diffBrl.toFixed(2).replace('.', ',') : '-',
          diffPct !== null ? `${diffPct.toFixed(1).replace('.', ',')}%` : '-',
          metrics.netProfit.toFixed(2).replace('.', ','),
          metrics.netMarginPct.toFixed(2).replace('.', ','),
          periodNetProfit.toFixed(2).replace('.', ','),
        ].join(';');
      });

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
      title: `Relatório executivo (${format.toUpperCase()}) exportado`,
      description: `${kpis.dangerCount} itens críticos mapeados com sugestão de reajuste.`,
    });
  };

  const gridColor = theme === 'dark' ? '#27272A' : '#E2E8F0';
  const tickColor = theme === 'dark' ? '#A1A1AA' : '#64748B';

  const divergentReconciliations = useMemo(
    () => reconciliations.filter((r) => Math.abs(r.divergencePct) >= 0.5),
    [reconciliations]
  );

  return (
    <AppShell>
      <DemoLimitBanner />

      {divergentReconciliations.length > 0 && (
        <div
          role="alert"
          className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
            <div className="text-xs">
              <p className="font-semibold text-amber-600 dark:text-amber-400">
                Divergência de Taxas Detectada na Reconciliação (
                {divergentReconciliations.length}{' '}
                {divergentReconciliations.length === 1 ? 'canal' : 'canais'})
              </p>
              <div className="mt-1 space-y-0.5 text-zinc-700 dark:text-zinc-300">
                {divergentReconciliations.map((rec) => (
                  <p key={rec.id}>
                    <strong>{rec.channelName}</strong>: cadastrado{' '}
                    <span className="font-mono">
                      {formatPercent(rec.expectedRatePct)}
                    </span>{' '}
                    vs. efetivo na planilha{' '}
                    <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                      {formatPercent(rec.effectiveRatePct)}
                    </span>{' '}
                    ({rec.divergencePct > 0 ? '+' : ''}
                    {formatPercent(rec.divergencePct)} · impacto{' '}
                    {formatBRL(rec.monthlyImpactBRL)}).
                  </p>
                ))}
              </div>
            </div>
          </div>
          <Link
            href="/produtos"
            className="inline-flex shrink-0 items-center justify-center rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
          >
            Revisar em /produtos
          </Link>
        </div>
      )}

      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Dashboard Executivo
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Visão consolidada da margem líquida de{' '}
            <span className="font-medium text-zinc-700 dark:text-zinc-200">
              {organization?.name || 'sua operação'}
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={enrichedProducts.length === 0}
            onClick={() => handleExportExecutiveReport('csv')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-50 dark:border-zinc-800 dark:bg-[#111113] dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
          <button
            type="button"
            disabled={enrichedProducts.length === 0}
            onClick={() => handleExportExecutiveReport('json')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-50 dark:border-zinc-800 dark:bg-[#111113] dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            <FileJson className="h-3.5 w-3.5" />
            Exportar JSON
          </button>
          <Link
            href="/simulador"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 shadow-sm shadow-emerald-500/20 transition hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <Calculator className="h-4 w-4" />
            Simular Novo Preço
          </Link>
        </div>
      </div>

      {/* Global Channel & Period Filter Bar */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-[#111113]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <Filter className="h-3.5 w-3.5" />
            Canal:
          </span>
          {CHANNEL_FILTERS.map((f) => {
            const active = channelGroup === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setChannelGroup(f.key)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  active
                    ? 'bg-emerald-500 text-zinc-950 font-semibold shadow-sm'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <Calendar className="h-3.5 w-3.5" />
            Período:
          </span>
          <div className="inline-flex rounded-xl border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-950">
            {PERIOD_OPTIONS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setPeriod(p.key)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  period === p.key
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {enrichedProducts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center dark:border-zinc-800 dark:bg-[#111113]">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500">
            <Package className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            {products.length === 0
              ? 'Nenhum produto cadastrado ainda'
              : 'Nenhum produto encontrado neste canal'}
          </h2>
          <p className="mt-1 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
            {products.length === 0
              ? 'Comece simulando o preço ideal de um item no Simulador Cirúrgico ou importe sua planilha de produtos em CSV.'
              : 'Troque o filtro de canal acima ou cadastre um produto para este canal no Simulador.'}
          </p>
          <div className="mt-6 flex gap-3">
            {channelGroup !== 'all' ? (
              <button
                type="button"
                onClick={() => setChannelGroup('all')}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
              >
                Ver todos os canais
              </button>
            ) : (
              <Link
                href="/simulador"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
              >
                Abrir Simulador
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {/* KPI 1 */}
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Margem Líquida Média
                </span>
                <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-500">
                  <Percent className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <span className="font-mono text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                  {formatPercent(kpis.avgMarginPct)}
                </span>
                <MarginBadge
                  marginPct={kpis.avgMarginPct}
                  status={getMarginStatus(kpis.avgMarginPct)}
                  showLabel={false}
                />
              </div>
              <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                Ponderada em {enrichedProducts.length}{' '}
                {enrichedProducts.length === 1 ? 'produto' : 'produtos'}
              </p>
            </div>

            {/* KPI 2 */}
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Ticket Médio Real
                </span>
                <div className="rounded-lg bg-sky-500/10 p-2 text-sky-500">
                  <Receipt className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3">
                <span className="font-mono text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                  {formatBRL(kpis.realAvgTicket)}
                </span>
              </div>
              <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                Valor médio líquido após taxas de canal e impostos
              </p>
            </div>

            {/* KPI 3 — Clickable Alert */}
            <Link
              href="/produtos?status=danger"
              className={`group rounded-2xl border p-5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                kpis.dangerCount > 0
                  ? 'border-red-500/40 bg-red-500/5 hover:border-red-500/70'
                  : 'border-zinc-200 bg-white hover:border-emerald-500/40 dark:border-zinc-800 dark:bg-[#111113]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Zona de Prejuízo / Risco
                </span>
                <div
                  className={`rounded-lg p-2 ${
                    kpis.dangerCount > 0
                      ? 'bg-red-500/15 text-red-500'
                      : 'bg-emerald-500/10 text-emerald-500'
                  }`}
                >
                  <AlertTriangle className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span
                  className={`font-mono text-2xl font-bold tracking-tight ${
                    kpis.dangerCount > 0
                      ? 'text-red-500'
                      : 'text-emerald-500'
                  }`}
                >
                  {kpis.dangerCount}{' '}
                  <span className="text-sm font-medium">
                    {kpis.dangerCount === 1 ? 'produto' : 'produtos'}
                  </span>
                </span>
                <ArrowUpRight className="h-4 w-4 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
              <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                {kpis.dangerCount > 0
                  ? `${kpis.negativeCount} com lucro negativo · Clique para corrigir`
                  : 'Nenhum produto abaixo de 10% de margem'}
              </p>
            </Link>

            {/* KPI 4 */}
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Lucro Líquido ({activePeriod.label})
                </span>
                <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-500">
                  <DollarSign className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3">
                <span
                  className={`font-mono text-2xl font-bold tracking-tight ${
                    kpis.totalNetProfit >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-500'
                  }`}
                >
                  {formatBRL(kpis.totalNetProfit)}
                </span>
              </div>
              <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                Faturamento bruto est.: {formatBRL(kpis.totalGross)}
              </p>
            </div>
          </div>

          {/* Chart Section */}
          <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#111113]">
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Faturamento Bruto vs. Taxas/Custos vs. Lucro Líquido (
                  {activePeriod.label})
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Comparativo simulado considerando taxas de canal, impostos e
                  CMV.
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-950">
                <button
                  type="button"
                  onClick={() => setChartGroupBy('channel')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    chartGroupBy === 'channel'
                      ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
                      : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  Por Canal
                </button>
                <button
                  type="button"
                  onClick={() => setChartGroupBy('product')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    chartGroupBy === 'product'
                      ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
                      : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  Por Produto
                </button>
              </div>
            </div>

            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={chartData}
                  margin={{ top: 10, right: 12, left: 4, bottom: 8 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={gridColor}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: tickColor, fontSize: 11 }}
                    axisLine={{ stroke: gridColor }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: tickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val) =>
                      `R$${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`
                    }
                  />
                  <Tooltip
                    formatter={(value: number, name: string) => [
                      formatBRL(value),
                      name,
                    ]}
                    contentStyle={{
                      backgroundColor: theme === 'dark' ? '#18181B' : '#FFFFFF',
                      borderColor: theme === 'dark' ? '#27272A' : '#E2E8F0',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: theme === 'dark' ? '#F4F4F5' : '#09090B',
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }}
                  />
                  <Bar
                    dataKey="faturamentoBruto"
                    name="Faturamento Bruto"
                    fill="#3F3F46"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={38}
                  />
                  <Bar
                    dataKey="taxasCustos"
                    name="Taxas & Custos"
                    fill="#F59E0B"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={38}
                  />
                  <Line
                    type="monotone"
                    dataKey="lucroLiquido"
                    name="Lucro Líquido"
                    stroke="#10B981"
                    strokeWidth={3}
                    dot={{ r: 4, fill: '#10B981', strokeWidth: 0 }}
                    activeDot={{ r: 6 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Top 5 Tables */}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Top 5 Most Profitable */}
            <div className="rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#111113]">
              <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <div className="rounded-lg bg-emerald-500/10 p-1.5 text-emerald-500">
                    <TrendingUp className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      Top 5 Produtos mais Lucrativos
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Maiores margens líquidas do filtro ativo
                    </p>
                  </div>
                </div>
                <Link
                  href="/produtos"
                  className="text-xs font-medium text-emerald-500 hover:underline"
                >
                  Ver todos
                </Link>
              </div>
              <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                {topProfitable.map(({ product, metrics }) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-zinc-50 dark:hover:bg-zinc-900/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {product.name}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {product.channel_name} · Venda:{' '}
                        <span className="font-mono">
                          {formatBRL(product.selling_price)}
                        </span>
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <MarginBadge
                        marginPct={metrics.netMarginPct}
                        status={metrics.status}
                        showLabel={false}
                      />
                      <span className="font-mono text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        +{formatBRL(metrics.netProfit)}/un
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Top 5 Margin Villains */}
            <div className="rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#111113]">
              <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <div className="rounded-lg bg-red-500/10 p-1.5 text-red-500">
                    <TrendingDown className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      Top 5 Vilões da Margem
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Itens que exigem reajuste imediato de preço
                    </p>
                  </div>
                </div>
                <Link
                  href="/produtos?status=danger"
                  className="text-xs font-medium text-red-500 hover:underline"
                >
                  Auditar
                </Link>
              </div>
              <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                {topVillains.map(({ product, metrics }) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-zinc-50 dark:hover:bg-zinc-900/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {product.name}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {product.channel_name} · Atual:{' '}
                        <span className="font-mono">
                          {formatBRL(product.selling_price)}
                        </span>
                        {metrics.idealPrice !== null && (
                          <>
                            {' '}
                            → Ideal:{' '}
                            <span className="font-mono font-semibold text-emerald-500">
                              {formatBRL(metrics.idealPrice)}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <MarginBadge
                        marginPct={metrics.netMarginPct}
                        status={metrics.status}
                        showLabel={false}
                      />
                      <span
                        className={`font-mono text-xs font-medium ${
                          metrics.netProfit < 0
                            ? 'text-red-500'
                            : 'text-amber-500'
                        }`}
                      >
                        {metrics.netProfit >= 0 ? '+' : ''}
                        {formatBRL(metrics.netProfit)}/un
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </AppShell>
  );
}
