'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Link2,
  Printer,
  Share2,
  TrendingUp,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { MarginBadge } from '@/components/MarginBadge';
import { useApp } from '@/context/AppContext';
import {
  calculatePricing,
  calculateProductMetrics,
  formatBRL,
  formatPercent,
} from '@/lib/pricing';

export default function AuditoriaPage() {
  const {
    products,
    channels,
    organization,
    allocatedFixedCostPerUnit,
    totalMonthlyFixedCosts,
    trackExport,
    addToast,
  } = useApp();

  const [copied, setCopied] = useState(false);
  const [sharingLink, setSharingLink] = useState(false);
  const [sharedUrl, setSharedUrl] = useState<string | null>(null);
  const [sharedExpiresAt, setSharedExpiresAt] = useState<string | null>(null);

  const auditData = useMemo(() => {
    const items = products.map((product) => {
      const current = calculateProductMetrics(
        product,
        allocatedFixedCostPerUnit,
        totalMonthlyFixedCosts
      );

      let bestChannelName = product.channel_name;
      let bestProfit = current.netProfit;
      let bestMarginPct = current.netMarginPct;

      channels.forEach((ch) => {
        const calc = calculatePricing({
          cmv: product.cmv,
          packagingCost: product.packaging_cost,
          laborCost: product.labor_cost,
          allocatedFixedCost: allocatedFixedCostPerUnit,
          commissionRate: ch.commission_rate,
          paymentFeeRate: ch.payment_fee_rate,
          anticipationFeeRate: ch.anticipation_fee_rate,
          fixedFee: ch.fixed_fee,
          taxRate: product.tax_rate,
          sellingPrice: product.selling_price,
          desiredMargin: product.desired_margin,
        });
        if (calc.netProfit > bestProfit) {
          bestProfit = calc.netProfit;
          bestMarginPct = calc.netMarginPct;
          bestChannelName = ch.name;
        }
      });

      const units = Math.max(0, product.monthly_units_sold || 0);
      const monthlyProfit = current.netProfit * units;
      const monthlyLoss = current.netProfit < 0 ? Math.abs(monthlyProfit) : 0;

      const idealMonthlyProfit =
        current.idealPrice !== null
          ? calculatePricing({
              cmv: product.cmv,
              packagingCost: product.packaging_cost,
              laborCost: product.labor_cost,
              allocatedFixedCost: allocatedFixedCostPerUnit,
              commissionRate: product.commission_rate,
              paymentFeeRate: product.payment_fee_rate,
              anticipationFeeRate: product.anticipation_fee_rate,
              fixedFee: product.fixed_fee,
              taxRate: product.tax_rate,
              sellingPrice: current.idealPrice,
              desiredMargin: product.desired_margin,
            }).netProfit * units
          : monthlyProfit;

      const monthlyUpside = Math.max(0, idealMonthlyProfit - monthlyProfit);
      const adjustmentPct =
        current.idealPrice !== null && product.selling_price > 0
          ? ((current.idealPrice - product.selling_price) /
              product.selling_price) *
            100
          : 0;

      return {
        product,
        current,
        units,
        monthlyProfit,
        monthlyLoss,
        monthlyUpside,
        adjustmentPct,
        bestChannelName,
        bestProfit,
        bestMarginPct,
        channelGainPerUnit: Math.max(0, bestProfit - current.netProfit),
      };
    });

    const totalMonthlyLoss = items.reduce((acc, i) => acc + i.monthlyLoss, 0);
    const totalMonthlyUpside = items.reduce(
      (acc, i) => acc + i.monthlyUpside,
      0
    );
    const dangerCount = items.filter(
      (i) => i.current.status === 'danger'
    ).length;

    const top3ToAdjust = [...items]
      .sort((a, b) => {
        if (a.current.netMarginPct !== b.current.netMarginPct) {
          return a.current.netMarginPct - b.current.netMarginPct;
        }
        return b.monthlyUpside - a.monthlyUpside;
      })
      .slice(0, 3);

    return {
      items,
      totalMonthlyLoss,
      totalMonthlyUpside,
      dangerCount,
      top3ToAdjust,
    };
  }, [products, channels, allocatedFixedCostPerUnit, totalMonthlyFixedCosts]);

  const handleGenerateShareLink = async () => {
    setSharingLink(true);
    try {
      const res = await fetch('/api/audits/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationId: organization?.id ?? null,
          ttlHours: 72,
          snapshot: {
            companyName: organization?.name || 'Minha Empresa',
            taxRatePct: organization?.default_tax_rate ?? 6,
            totalSkus: auditData.items.length,
            dangerCount: auditData.dangerCount,
            totalMonthlyLossBRL: auditData.totalMonthlyLoss,
            totalMonthlyUpsideBRL: auditData.totalMonthlyUpside,
            totalMonthlyFixedCostsBRL: totalMonthlyFixedCosts,
            top3ToAdjust: auditData.top3ToAdjust.map((i) => ({
              name: i.product.name,
              channelName: i.product.channel_name,
              units: i.units,
              currentPrice: i.product.selling_price,
              idealPrice: i.current.idealPrice,
              currentMarginPct: i.current.netMarginPct,
              monthlyUpsideBRL: i.monthlyUpside,
            })),
            skuWinners: auditData.items.map((i) => ({
              name: i.product.name,
              sku: i.product.sku,
              currentChannel: i.product.channel_name,
              currentProfit: i.current.netProfit,
              currentMarginPct: i.current.netMarginPct,
              winningChannel: i.bestChannelName,
              winningProfit: i.bestProfit,
              winningMarginPct: i.bestMarginPct,
              extraGainPerUnit: i.channelGainPerUnit,
            })),
          },
        }),
      });

      const data = (await res.json()) as {
        sharePath?: string;
        expiresAt?: string;
        error?: string;
      };

      if (!res.ok || !data.sharePath) {
        addToast({
          type: 'error',
          title: 'Não foi possível gerar link',
          description: data.error,
        });
        return;
      }

      const fullUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}${data.sharePath}`
          : data.sharePath;

      setSharedUrl(fullUrl);
      setSharedExpiresAt(data.expiresAt ?? null);
      try {
        await navigator.clipboard.writeText(fullUrl);
      } catch {
        // User can copy from the visible bar
      }
      addToast({
        type: 'success',
        title: 'Link público (somente leitura) gerado!',
        description: 'Válido por 72 horas e copiado para a área de transferência.',
      });
    } catch {
      addToast({ type: 'error', title: 'Erro ao gerar link partilhável' });
    } finally {
      setSharingLink(false);
    }
  };

  const handlePrintPdf = async () => {
    const allowed = await trackExport();
    if (!allowed) return;
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const handleCopyWhatsApp = async () => {
    const allowed = await trackExport();
    if (!allowed) return;

    const orgLabel = organization?.name || 'Minha Empresa';
    const topLines = auditData.top3ToAdjust
      .map((item, idx) => {
        const ideal =
          item.current.idealPrice !== null
            ? formatBRL(item.current.idealPrice)
            : 'Revisar custos';
        return `${idx + 1}. *${item.product.name}* (${item.product.channel_name}): de ${formatBRL(item.product.selling_price)} → *${ideal}* (margem atual ${formatPercent(item.current.netMarginPct)})`;
      })
      .join('\n');

    const text = [
      `📊 *Diagnóstico de Margem — ${orgLabel}*`,
      `Gerado via MargemCerta em ${new Date().toLocaleDateString('pt-BR')}`,
      '',
      `• SKUs auditados: *${auditData.items.length}*`,
      `• Produtos em zona de risco/prejuízo: *${auditData.dangerCount}*`,
      `• Prejuízo direto mensal estimado: *${formatBRL(auditData.totalMonthlyLoss)}*`,
      `• Ganho potencial mensal com reajuste: *+${formatBRL(auditData.totalMonthlyUpside)}/mês*`,
      '',
      `🚨 *Top 3 itens prioritários para reajuste:*`,
      topLines || 'Nenhum item pendente.',
      sharedUrl ? `\n🔗 *Ver relatório completo (somente leitura):* ${sharedUrl}` : '',
      '',
      `✅ Recomendação: revisar preços com Markup Divisor e priorizar o canal vencedor por SKU.`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2600);
      addToast({
        type: 'success',
        title: 'Resumo copiado para WhatsApp!',
        description: 'Cole diretamente no grupo da gestão ou para o cliente.',
      });
    } catch {
      addToast({
        type: 'error',
        title: 'Não foi possível copiar automaticamente',
        description: 'Permita o acesso à área de transferência no navegador.',
      });
    }
  };

  const todayFormatted = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <AppShell>
      {/* Top Action Bar (hidden on print) */}
      <div className="no-print mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Auditoria & Diagnóstico Executivo
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Relatório pronto para apresentar à diretoria, sócios ou clientes B2B
            em PDF, WhatsApp ou link público temporário.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={sharingLink}
            onClick={handleGenerateShareLink}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#111113] dark:text-zinc-200 dark:hover:bg-zinc-900 disabled:opacity-50"
          >
            <Share2 className="h-4 w-4 text-emerald-500" />
            {sharingLink ? 'Gerando...' : 'Gerar Link Partilhável (72h)'}
          </button>

          <button
            type="button"
            onClick={handleCopyWhatsApp}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-500 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-emerald-400"
          >
            {copied ? (
              <Check className="h-4 w-4" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            {copied ? 'Copiado para WhatsApp!' : 'Copiar resumo para WhatsApp'}
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 shadow-sm shadow-emerald-500/20 transition hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <Printer className="h-4 w-4" />
            Imprimir / Salvar PDF
          </button>
        </div>
      </div>

      {/* Shareable Public Link Strip */}
      {sharedUrl && (
        <div className="no-print mb-5 flex flex-col gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link2 className="h-4 w-4 shrink-0 text-emerald-500" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Link público temporário (somente leitura) ativo
                {sharedExpiresAt
                  ? ` · expira em ${new Date(sharedExpiresAt).toLocaleDateString('pt-BR')}`
                  : ''}
              </p>
              <p className="truncate font-mono text-xs text-emerald-600 dark:text-emerald-400">
                {sharedUrl}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(sharedUrl);
                  addToast({ type: 'success', title: 'Link copiado!' });
                } catch {
                  addToast({
                    type: 'warning',
                    title: 'Copie o link manualmente na barra acima',
                  });
                }
              }}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              Copiar Link
            </button>
            <a
              href={sharedUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              Abrir
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}

      {/* Printable Report Surface */}
      <div className="space-y-6">
        {/* Executive Report Header Card */}
        <div className="print-card rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
          <div className="flex flex-col gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500 text-zinc-950">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Diagnóstico Executivo de Precificação
                </p>
                <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
                  {organization?.name || 'Minha Empresa'}
                </h2>
              </div>
            </div>
            <div className="text-xs text-zinc-500 sm:text-right dark:text-zinc-400">
              <p>Data: {todayFormatted}</p>
              <p>
                Alíquota padrão:{' '}
                <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                  {formatPercent(organization?.default_tax_rate ?? 6)}
                </span>{' '}
                · {auditData.items.length} SKUs auditados
              </p>
            </div>
          </div>

          {/* 3 Headline Financial Findings */}
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4">
              <div className="flex items-center gap-2 text-xs font-medium text-red-500">
                <AlertTriangle className="h-4 w-4" />
                Prejuízo Mensal Estimado
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-red-500">
                {formatBRL(auditData.totalMonthlyLoss)}
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {auditData.dangerCount}{' '}
                {auditData.dangerCount === 1
                  ? 'SKU em zona crítica'
                  : 'SKUs em zona crítica (< 10%)'}
              </p>
            </div>

            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="h-4 w-4" />
                Ganho Potencial c/ Reajuste
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                +{formatBRL(auditData.totalMonthlyUpside)}/mês
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Aplicando Preço Ideal via Markup Divisor
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
              <div className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                <Award className="h-4 w-4 text-emerald-500" />
                Custo Fixo Mensal Base
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                {formatBRL(totalMonthlyFixedCosts)}
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Cobertura monitorada por ponto de equilíbrio
              </p>
            </div>
          </div>
        </div>

        {/* Top 3 Priority Items to Adjust */}
        <div className="print-card rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Top 3 Itens Prioritários para Reajuste Imediato
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Produtos com menor margem líquida e maior urgência de correção de
            preço.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {auditData.top3ToAdjust.map((item, idx) => (
              <div
                key={item.product.id}
                className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/70"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-red-500/15 font-mono text-xs font-bold text-red-500">
                    #{idx + 1}
                  </span>
                  <MarginBadge
                    marginPct={item.current.netMarginPct}
                    status={item.current.status}
                  />
                </div>
                <p className="mt-3 font-semibold text-zinc-900 dark:text-zinc-100">
                  {item.product.name}
                </p>
                <p className="text-xs text-zinc-500">
                  {item.product.channel_name} · {item.units} un/mês
                </p>

                <div className="mt-4 space-y-1.5 border-t border-zinc-200 pt-3 text-xs dark:border-zinc-800">
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Preço Atual:</span>
                    <span className="font-mono font-semibold">
                      {formatBRL(item.product.selling_price)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Preço Sugerido:</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {item.current.idealPrice !== null
                        ? formatBRL(item.current.idealPrice)
                        : 'Inviável'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Ganho mensal:</span>
                    <span className="font-mono font-semibold text-emerald-500">
                      +{formatBRL(item.monthlyUpside)}/mês
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Winning Channel per SKU */}
        <div className="print-card rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Canal Vencedor por SKU
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Comparação automática de lucro unitário de cada SKU em todos os
            canais configurados.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-[11px] uppercase tracking-wider text-zinc-500 dark:border-zinc-800">
                  <th className="py-2.5 pr-3">Produto (SKU)</th>
                  <th className="py-2.5 px-3">Canal Atual</th>
                  <th className="py-2.5 px-3">Lucro Atual</th>
                  <th className="py-2.5 px-3">Canal Vencedor</th>
                  <th className="py-2.5 px-3">Lucro no Vencedor</th>
                  <th className="py-2.5 pl-3 text-right">Ganho Extra / un</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                {auditData.items.map((item) => (
                  <tr key={item.product.id}>
                    <td className="py-3 pr-3 font-medium text-zinc-900 dark:text-zinc-100">
                      {item.product.name}
                      <span className="ml-1.5 font-mono text-[11px] text-zinc-400">
                        {item.product.sku}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-zinc-600 dark:text-zinc-400">
                      {item.product.channel_name}
                    </td>
                    <td
                      className={`py-3 px-3 font-mono font-semibold ${
                        item.current.netProfit >= 0
                          ? 'text-zinc-800 dark:text-zinc-200'
                          : 'text-red-500'
                      }`}
                    >
                      {formatBRL(item.current.netProfit)} (
                      {formatPercent(item.current.netMarginPct)})
                    </td>
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <Award className="h-3 w-3" />
                        {item.bestChannelName}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatBRL(item.bestProfit)} (
                      {formatPercent(item.bestMarginPct)})
                    </td>
                    <td className="py-3 pl-3 text-right font-mono font-semibold text-emerald-500">
                      {item.channelGainPerUnit > 0.01
                        ? `+${formatBRL(item.channelGainPerUnit)}`
                        : 'Já otimizado'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
