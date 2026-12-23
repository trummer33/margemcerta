'use client';

import React, { useMemo, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Printer,
  Share2,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { MarginBadge } from '@/components/MarginBadge';
import { useApp } from '@/context/AppContext';
import { calculateAuditData } from '@/lib/audit-calculations';
import {
  formatBRL,
  formatPercent,
} from '@/lib/pricing';

export default function AuditoriaPage() {
  const {
    isDemoMode,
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

  const auditData = useMemo(() => calculateAuditData(products, channels, allocatedFixedCostPerUnit, totalMonthlyFixedCosts), [products, channels, allocatedFixedCostPerUnit, totalMonthlyFixedCosts]);

  const handleGenerateShareLink = async () => {
    if (isDemoMode || !organization?.id) { addToast({type:'error',title:'Entre ou crie uma conta para gerar um link público seguro.'}); return; }
    setSharingLink(true);
    try {
      const res = await fetch('/api/audits/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ organizationId: organization.id, ttlHours: 72 }),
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
          <h1 className="text-2xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            Auditoria & Diagnóstico
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Relatório executivo pronto para PDF, WhatsApp ou link temporário.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={sharingLink}
            onClick={handleGenerateShareLink}
            className="btn-apple-secondary px-3.5 py-2 text-xs"
          >
            <Share2 className="h-3.5 w-3.5 text-[#0071E3] dark:text-[#0A84FF]" />
            {sharingLink ? 'Gerando...' : isDemoMode ? 'Entrar para gerar link' : 'Link partilhável (72h)'}
          </button>

          <button
            type="button"
            onClick={handleCopyWhatsApp}
            className="btn-apple-secondary px-3.5 py-2 text-xs"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#16A34A] dark:text-[#30D158]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? 'Copiado!' : 'Copiar resumo para WhatsApp'}
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="btn-apple-primary px-4 py-2 text-xs"
          >
            <Printer className="h-3.5 w-3.5" />
            Imprimir / PDF
          </button>
        </div>
      </div>

      {/* Shareable Public Link Strip */}
      {sharedUrl && (
        <div className="no-print glass-panel mb-6 flex flex-col gap-3 border-[#0071E3]/30 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#0A84FF]/35">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link2 className="h-4 w-4 shrink-0 text-[#0071E3] dark:text-[#0A84FF]" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Link público temporário (somente leitura) ativo
                {sharedExpiresAt
                  ? ` · expira em ${new Date(sharedExpiresAt).toLocaleDateString('pt-BR')}`
                  : ''}
              </p>
              <p className="truncate font-mono text-xs text-[#0071E3] dark:text-[#0A84FF]">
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
              className="btn-apple-secondary px-3 py-1.5 text-xs"
            >
              Copiar Link
            </button>
            <a
              href={sharedUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-apple-primary px-3 py-1.5 text-xs"
            >
              Abrir
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}

      {/* Printable Report Surface */}
      <div className="space-y-6">
        {/* Executive Summary Card */}
        <div className="print-card glass-panel p-6">
          <div className="flex flex-col gap-3 border-b border-black/[0.06] pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.08]">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                {organization?.name || 'Minha Empresa'}
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                {todayFormatted} · {auditData.items.length} SKUs · Imposto{' '}
                <span className="font-mono tabular-nums">
                  {formatPercent(organization?.default_tax_rate ?? 6)}
                </span>
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
            <div>
              <span className="text-xs text-zinc-600 dark:text-zinc-400">
                Prejuízo mensal estimado
              </span>
              <p className="mt-1.5 font-mono text-3xl font-semibold tracking-tight tabular-nums text-[#DC2626] dark:text-[#FF453A]">
                {formatBRL(auditData.totalMonthlyLoss)}
              </p>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                {auditData.dangerCount} itens críticos (&lt; 10%)
              </p>
            </div>

            <div>
              <span className="text-xs text-zinc-600 dark:text-zinc-400">
                Ganho potencial com reajuste
              </span>
              <p className="mt-1.5 font-mono text-3xl font-semibold tracking-tight tabular-nums text-[#16A34A] dark:text-[#30D158]">
                +{formatBRL(auditData.totalMonthlyUpside)}
              </p>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                Por mês via Markup Divisor
              </p>
            </div>

            <div>
              <span className="text-xs text-zinc-600 dark:text-zinc-400">
                Custo fixo mensal
              </span>
              <p className="mt-1.5 font-mono text-3xl font-semibold tracking-tight tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                {formatBRL(totalMonthlyFixedCosts)}
              </p>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                Base do ponto de equilíbrio
              </p>
            </div>
          </div>
        </div>

        {/* Top 3 Priority Items to Adjust */}
        <div className="print-card glass-panel p-6">
          <h3 className="text-base font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            Top 3 Itens Prioritários para Reajuste
          </h3>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            Produtos com menor margem líquida e maior urgência de correção.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {auditData.top3ToAdjust.map((item, idx) => (
              <div key={item.product.id} className="glass-subpanel p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#DC2626]/15 font-mono text-xs font-bold text-[#DC2626] dark:bg-[#FF453A]/15 dark:text-[#FF453A]">
                    #{idx + 1}
                  </span>
                  <MarginBadge
                    marginPct={item.current.netMarginPct}
                    status={item.current.status}
                  />
                </div>
                <p className="mt-3 font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {item.product.name}
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  {item.product.channel_name} · {item.units} un/mês
                </p>

                <div className="mt-4 space-y-1.5 border-t border-black/[0.06] pt-3 text-xs dark:border-white/[0.08]">
                  <div className="flex justify-between">
                    <span className="text-zinc-600 dark:text-zinc-400">
                      Preço Atual:
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatBRL(item.product.selling_price)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-600 dark:text-zinc-400">
                      Preço Sugerido:
                    </span>
                    <span className="font-mono font-bold tabular-nums text-[#16A34A] dark:text-[#30D158]">
                      {item.current.idealPrice !== null
                        ? formatBRL(item.current.idealPrice)
                        : 'Inviável'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-600 dark:text-zinc-400">
                      Ganho mensal:
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[#16A34A] dark:text-[#30D158]">
                      +{formatBRL(item.monthlyUpside)}/mês
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Winning Channel per SKU */}
        <div className="print-card glass-panel p-6">
          <h3 className="text-base font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            Canal Vencedor por SKU
          </h3>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            Comparação automática de lucro unitário de cada SKU em todos os
            canais configurados.
          </p>

          <div className="mt-4 sm:overflow-x-auto">
            <table className="table-cards w-full text-left text-xs sm:min-w-[680px] sm:text-sm">
              <thead>
                <tr className="border-b border-black/[0.06] text-[11px] uppercase tracking-wider text-zinc-500 dark:border-white/[0.08] dark:text-zinc-400">
                  <th className="py-2.5 pr-3">Produto (SKU)</th>
                  <th className="py-2.5 px-3">Canal Atual</th>
                  <th className="py-2.5 px-3">Lucro Atual</th>
                  <th className="py-2.5 px-3">Canal Vencedor</th>
                  <th className="py-2.5 px-3">Lucro no Vencedor</th>
                  <th className="py-2.5 pl-3 text-right">Ganho Extra / un</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {auditData.items.map((item) => (
                  <tr key={item.product.id}>
                    <td data-cell="main" className="py-3 pr-3 font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {item.product.name}
                      <span className="ml-1.5 font-mono text-[11px] text-zinc-500">
                        {item.product.sku}
                      </span>
                    </td>
                    <td data-label="Canal atual" className="py-3 px-3 text-zinc-600 dark:text-zinc-400">
                      {item.product.channel_name}
                    </td>
                    <td
                      data-label="Lucro atual"
                      className={`py-3 px-3 font-mono font-semibold tabular-nums ${
                        item.current.netProfit >= 0
                          ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                          : 'text-[#DC2626] dark:text-[#FF453A]'
                      }`}
                    >
                      {formatBRL(item.current.netProfit)} (
                      {formatPercent(item.current.netMarginPct)})
                    </td>
                    <td data-label="Canal vencedor" className="py-3 px-3">
                      <span className="inline-flex items-center whitespace-nowrap gap-1 rounded-full bg-[#0071E3]/10 px-2.5 py-0.5 text-xs font-medium text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]">
                        <Award className="h-3 w-3" />
                        {item.bestChannelName}
                      </span>
                    </td>
                    <td data-label="Lucro no vencedor" className="py-3 px-3 font-mono font-semibold tabular-nums text-[#16A34A] dark:text-[#30D158]">
                      {formatBRL(item.bestProfit)} (
                      {formatPercent(item.bestMarginPct)})
                    </td>
                    <td data-label="Ganho extra / un" className="py-3 pl-3 text-right font-mono font-semibold tabular-nums text-[#16A34A] dark:text-[#30D158]">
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
