'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  Award,
  Clock,
  Printer,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { MarginBadge } from '@/components/MarginBadge';
import { formatBRL, formatPercent, getMarginStatus } from '@/lib/pricing';
import type { SharedAuditRecord } from '@/lib/server/audit-store';

export default function PublicAuditPage() {
  const params = useParams();
  const token = typeof params?.token === 'string' ? params.token : '';

  const [record, setRecord] = useState<SharedAuditRecord | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let active = true;

    async function load() {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/audits/share?token=${encodeURIComponent(token)}`, {cache:'no-store'}
        );
        const data = await res.json();
        if (!res.ok) {
          if (active) {
            setErrorMsg(
              data.error || 'Diagnóstico não encontrado ou expirado.'
            );
          }
        } else if (active) {
          setRecord(data as SharedAuditRecord);
        }
      } catch {
        if (active) {
          setErrorMsg('Não foi possível carregar este diagnóstico.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [token]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#0071E3] border-t-transparent dark:border-[#0A84FF]" />
      </div>
    );
  }

  if (errorMsg || !record) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <div className="glass-panel max-w-md p-8">
          <AlertTriangle className="mx-auto h-10 w-10 text-[#D97706] dark:text-[#FFD60A]" />
          <h1 className="mt-4 text-lg font-semibold tracking-tight">
            Link indisponível
          </h1>
          <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
            {errorMsg || 'Este link temporário de auditoria expirou.'}
          </p>
          <Link
            href="/login"
            className="btn-apple-primary mt-6 px-5 py-2.5 text-xs"
          >
            Conhecer o MargemCerta
          </Link>
        </div>
      </div>
    );
  }

  const { payload, expiresAt } = record;

  return (
    <div className="min-h-screen text-[#1D1D1F] dark:text-[#F5F5F7]">
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
        {/* Clean Mobile-First Top Bar */}
        <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0071E3] text-white shadow-sm dark:bg-[#0A84FF]">
              <TrendingUp className="h-4 w-4 stroke-[2.4]" />
            </div>
            <div>
              <span className="block text-sm font-semibold tracking-tight">
                MargemCerta
              </span>
              <span className="block text-[10px] text-zinc-600 dark:text-zinc-400">
                Relatório Executivo (Somente Leitura)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="glass-subpanel inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] text-zinc-600 dark:text-zinc-400">
              <Clock className="h-3 w-3 text-[#0071E3] dark:text-[#0A84FF]" />
              Expira em{' '}
              {new Date(expiresAt).toLocaleDateString('pt-BR', {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-apple-primary px-3.5 py-1.5 text-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              PDF
            </button>
          </div>
        </div>

        <div className="space-y-5">
          {/* Header Summary Card */}
          <div className="print-card glass-panel p-5 sm:p-6">
            <div className="border-b border-black/[0.06] pb-4 dark:border-white/[0.08]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0071E3] dark:text-[#0A84FF]">
                Diagnóstico de Margem Líquida
              </p>
              <h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">
                {payload.companyName}
              </h1>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                Gerado em{' '}
                {new Date(payload.generatedAt).toLocaleDateString('pt-BR')} ·{' '}
                {payload.totalSkus} SKUs auditados · Imposto base{' '}
                <span className="font-mono tabular-nums">
                  {formatPercent(payload.taxRatePct)}
                </span>
              </p>
            </div>

            <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">{payload.source === 'tenant_data' ? 'Estimativas calculadas a partir dos dados cadastrados pela empresa. Não constituem auditoria contábil independente.' : 'Estimativas informadas na geração do link anterior; não são dados verificados de forma independente.'}</p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="glass-subpanel p-4">
                <span className="text-xs text-zinc-600 dark:text-zinc-400">
                  Prejuízo Mensal Estimado
                </span>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#DC2626] dark:text-[#FF453A]">
                  {formatBRL(payload.totalMonthlyLossBRL)}
                </p>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {payload.dangerCount} itens críticos (&lt; 10%)
                </span>
              </div>

              <div className="glass-subpanel p-4">
                <span className="text-xs text-zinc-600 dark:text-zinc-400">
                  Ganho Potencial / Mês
                </span>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#16A34A] dark:text-[#30D158]">
                  +{formatBRL(payload.totalMonthlyUpsideBRL)}
                </p>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Com ajuste via Markup Divisor
                </span>
              </div>

              <div className="glass-subpanel p-4">
                <span className="text-xs text-zinc-600 dark:text-zinc-400">
                  Custo Fixo Mensal
                </span>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                  {formatBRL(payload.totalMonthlyFixedCostsBRL)}
                </p>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Base de ponto de equilíbrio
                </span>
              </div>
            </div>
          </div>

          {/* Top 3 Priority Items */}
          <div className="print-card glass-panel p-5 sm:p-6">
            <h2 className="text-base font-semibold tracking-tight">
              Top 3 Itens Prioritários para Reajuste
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              {payload.top3ToAdjust.map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="glass-subpanel p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#DC2626]/15 font-mono text-xs font-bold text-[#DC2626] dark:bg-[#FF453A]/15 dark:text-[#FF453A]">
                      #{idx + 1}
                    </span>
                    <MarginBadge
                      marginPct={item.currentMarginPct}
                      status={getMarginStatus(item.currentMarginPct)}
                      showLabel={false}
                    />
                  </div>
                  <p className="mt-2.5 text-sm font-semibold">{item.name}</p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    {item.channelName} · {item.units} un/mês
                  </p>
                  <div className="mt-3 space-y-1 border-t border-black/[0.06] pt-2.5 text-xs dark:border-white/[0.08]">
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Atual:</span>
                      <span className="font-mono tabular-nums">
                        {formatBRL(item.currentPrice)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Sugerido:</span>
                      <span className="font-mono font-bold tabular-nums text-[#16A34A] dark:text-[#30D158]">
                        {item.idealPrice !== null
                          ? formatBRL(item.idealPrice)
                          : 'Inviável'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Ganho:</span>
                      <span className="font-mono font-semibold tabular-nums text-[#16A34A] dark:text-[#30D158]">
                        +{formatBRL(item.monthlyUpsideBRL)}/mês
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Winning Channel per SKU */}
          <div className="print-card glass-panel p-5 sm:p-6">
            <h2 className="text-base font-semibold tracking-tight">
              Canal Vencedor por SKU
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead>
                  <tr className="border-b border-black/[0.06] text-[10px] uppercase tracking-wider text-zinc-500 dark:border-white/[0.08]">
                    <th className="py-2 pr-2">Produto</th>
                    <th className="py-2 px-2">Atual</th>
                    <th className="py-2 px-2">Canal Vencedor</th>
                    <th className="py-2 pl-2 text-right">Ganho / un</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                  {payload.skuWinners.map((row, idx) => (
                    <tr key={`${row.sku}-${idx}`}>
                      <td className="py-2.5 pr-2 font-medium">{row.name}</td>
                      <td className="py-2.5 px-2 font-mono tabular-nums text-zinc-600 dark:text-zinc-400">
                        {row.currentChannel} ({formatBRL(row.currentProfit)})
                      </td>
                      <td className="py-2.5 px-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#0071E3]/10 px-2 py-0.5 font-medium text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]">
                          <Award className="h-3 w-3" />
                          {row.winningChannel}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono font-semibold tabular-nums text-[#16A34A] dark:text-[#30D158]">
                        {row.extraGainPerUnit > 0.01
                          ? `+${formatBRL(row.extraGainPerUnit)}`
                          : 'Otimizado'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Footer */}
          <div className="no-print flex flex-col items-center justify-between gap-2 pt-2 text-xs text-zinc-500 sm:flex-row">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#0071E3] dark:text-[#0A84FF]" />
              Documento seguro e temporário · Somente leitura
            </span>
            <Link
              href="/login"
              className="font-medium text-[#0071E3] hover:underline dark:text-[#0A84FF]"
            >
              Simular seus próprios produtos no MargemCerta →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
