'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
  Scale,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { formatBRL, formatPercent } from '@/lib/pricing';
import {
  RECONCILIATION_PRESETS,
  reconcileChannelCsv,
  type ReconciliationPresetId,
  type ReconciliationResult,
} from '@/lib/reconciliation';

interface ChannelReconcileModalProps {
  open: boolean;
  onClose: () => void;
}

export function ChannelReconcileModal({
  open,
  onClose,
}: ChannelReconcileModalProps) {
  const { channels, updateChannel, saveReconciliation, addToast } = useApp();
  const [presetId, setPresetId] = useState<ReconciliationPresetId>('ifood');
  const [result, setResult] = useState<ReconciliationResult | null>(null);
  const [isSampleResult, setIsSampleResult] = useState(false);
  const [savedReal, setSavedReal] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const preset = RECONCILIATION_PRESETS[presetId];

  const matchedChannel = useMemo(() => {
    return (
      channels.find((c) =>
        preset.channelMatchKeywords.some((kw) =>
          c.name.toLowerCase().includes(kw)
        )
      )
    );
  }, [channels, preset.channelMatchKeywords]);

  const expectedRatePct = matchedChannel
    ? matchedChannel.commission_rate +
      matchedChannel.payment_fee_rate +
      matchedChannel.anticipation_fee_rate
    : 0;

  if (!open) return null;

  const runReconciliation = async (csvText: string, sample = false) => {
    setErrorMsg(null);
    setIsSampleResult(sample);
    setSavedReal(false);
    if (!sample && !matchedChannel) {
      setResult(null);
      setErrorMsg('Cadastre o canal correspondente antes de analisar um extrato real.');
      return;
    }
    const { result: rec, error } = reconcileChannelCsv(
      presetId,
      csvText,
      matchedChannel?.name || preset.label,
      expectedRatePct
    );
    if (error || !rec) {
      setErrorMsg(error || 'Não foi possível conciliar a planilha.');
      setResult(null);
      return;
    }
    setResult(rec);
    if (sample) {
      addToast({type:'info',title:'Simulação de exemplo',description:'A análise não foi salva no histórico e não altera as taxas.'});
      return;
    }
    if (!(await saveReconciliation(rec))) {
      setErrorMsg("A análise foi calculada, mas não pôde ser salva.");
      return;
    }
    setSavedReal(true);
    addToast({
      type: Math.abs(rec.divergencePct) >= 0.5 ? 'warning' : 'success',
      title: `Reconciliação ${matchedChannel?.name || preset.label} concluída`,
      description:
        Math.abs(rec.divergencePct) >= 0.5
          ? `Divergência detectada de ${rec.divergencePct > 0 ? '+' : ''}${formatPercent(rec.divergencePct)} — alerta enviado ao Dashboard.`
          : 'Taxas dentro do esperado!',
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    await runReconciliation(text);
  };

  const handleApplyEffectiveRate = async () => {
    if (!result || !matchedChannel || isSampleResult || !savedReal || result.presetId !== presetId || result.channelName !== matchedChannel.name) return;
    setApplying(true);
    const newCommission = Math.max(
      0,
      Number(
        (
          result.effectiveRatePct -
          matchedChannel.payment_fee_rate -
          matchedChannel.anticipation_fee_rate
        ).toFixed(2)
      )
    );
    await updateChannel(matchedChannel.id, { commission_rate: newCommission });
    setApplying(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111113]">
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
              <Scale className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">
                Reconciliação de Taxas por Canal
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Compare a taxa cadastrada com a taxa efetiva cobrada no extrato
                real do marketplace.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3 Platform Presets */}
        <div className="grid grid-cols-3 gap-2.5">
          {(['ifood', 'mercado_livre', 'shopee'] as const).map((id) => {
            const active = presetId === id;
            const p = RECONCILIATION_PRESETS[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setPresetId(id);
                  setResult(null);
                  setErrorMsg(null);
                }}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300'
                }`}
              >
                <span className="block text-xs font-bold">
                  {id === 'ifood'
                    ? 'iFood'
                    : id === 'mercado_livre'
                      ? 'Mercado Livre'
                      : 'Shopee'}
                </span>
                <span className="mt-0.5 block truncate text-[10px] opacity-75">
                  {p.label.split('(')[1]?.replace(')', '')}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-950">
          <p className="text-zinc-600 dark:text-zinc-400">
            {preset.description}
          </p>
          <p className="mt-1.5 text-zinc-700 dark:text-zinc-300">
            Canal vinculado:{' '}
            <strong>{matchedChannel?.name || 'Não encontrado'}</strong> · Taxa
            cadastrada atual:{' '}
            <strong className="font-mono text-emerald-500">
              {formatPercent(expectedRatePct)}
            </strong>
          </p>
        </div>

        {/* Upload or Test Sample */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 px-4 py-3 text-xs font-medium text-zinc-600 transition hover:border-emerald-500 hover:text-emerald-500 dark:border-zinc-700 dark:text-zinc-300">
            <FileSpreadsheet className="h-4 w-4" />
            <span>Enviar extrato CSV ({presetId.replace('_', ' ')})</span>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => runReconciliation(preset.sampleCsv, true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-500 hover:text-zinc-950 dark:text-emerald-400"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Carregar extrato de exemplo
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400"
          >
            {errorMsg}
          </div>
        )}

        {/* Reconciliation Result */}
        {result && (
          <div className="mt-5 space-y-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
            {isSampleResult && <p className="rounded-xl bg-blue-500/10 p-3 text-sm font-semibold text-blue-700 dark:text-blue-300">Exemplo ilustrativo. Não salvo no histórico nem aplicado às taxas reais.</p>}
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                Resultado ({result.rowsAnalyzed} pedidos analisados ·{' '}
                {formatBRL(result.totalGrossBRL)} bruto)
              </span>
              {Math.abs(result.divergencePct) >= 0.5 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-500">
                  <AlertTriangle className="h-3 w-3" />
                  Divergência de {result.divergencePct > 0 ? '+' : ''}
                  {formatPercent(result.divergencePct)}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-500">
                  <CheckCircle2 className="h-3 w-3" />
                  Conciliado
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-[#111113]">
                <span className="block text-[11px] text-zinc-500">
                  Taxa Cadastrada
                </span>
                <span className="mt-1 block font-mono text-lg font-bold text-zinc-900 dark:text-zinc-100">
                  {formatPercent(result.expectedRatePct)}
                </span>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-[#111113]">
                <span className="block text-[11px] text-zinc-500">
                  {isSampleResult ? 'Taxa no exemplo' : 'Taxa efetiva do extrato'}
                </span>
                <span
                  className={`mt-1 block font-mono text-lg font-bold ${
                    result.divergencePct > 0.5
                      ? 'text-red-500'
                      : 'text-emerald-500'
                  }`}
                >
                  {formatPercent(result.effectiveRatePct)}
                </span>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-[#111113]">
                <span className="block text-[11px] text-zinc-500">
                  Impacto no Lote
                </span>
                <span className="mt-1 block font-mono text-lg font-bold text-amber-500">
                  {formatBRL(result.monthlyImpactBRL)}
                </span>
              </div>
            </div>

            {!isSampleResult && savedReal && result.presetId === presetId && result.channelName === matchedChannel?.name && Math.abs(result.divergencePct) >= 0.5 && matchedChannel && (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Esta divergência já está sinalizada no{' '}
                  <strong>/dashboard</strong>. Deseja ajustar o preset do canal?
                </p>
                <button
                  type="button"
                  disabled={applying}
                  onClick={handleApplyEffectiveRate}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Atualizar taxa do canal para{' '}
                  {formatPercent(result.effectiveRatePct)}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
