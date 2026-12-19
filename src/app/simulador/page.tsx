'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Award,
  Check,
  Download,
  FileJson,
  Flame,
  Info,
  Save,
  Scale,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { AppShell } from '@/components/AppShell';
import { DemoLimitBanner } from '@/components/DemoLimitBanner';
import { MarginBadge } from '@/components/MarginBadge';
import { useApp } from '@/context/AppContext';
import {
  PENDING_SIM_STORAGE_KEY,
  calculatePricing,
  formatBRL,
  formatInteger,
  formatPercent,
} from '@/lib/pricing';

interface SliderInputProps {
  label: string;
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  hint?: string;
}

function SliderNumberInput({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 0.5,
  prefix,
  suffix,
  hint,
}: SliderInputProps) {
  const [draft, setDraft] = useState<string>(
    Number.isFinite(value) ? String(value).replace('.', ',') : '0'
  );
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(Number.isFinite(value) ? String(value).replace('.', ',') : '0');
    }
  }, [value, focused]);

  const handleTextChange = (raw: string) => {
    // Allow digits, single comma or dot while typing
    const cleaned = raw.replace(/[^0-9.,]/g, '');
    setDraft(cleaned);
    if (cleaned === '' || cleaned === ',' || cleaned === '.') {
      onChange(0);
      return;
    }
    const parsed = Number(cleaned.replace(',', '.'));
    if (Number.isFinite(parsed) && parsed >= 0) {
      onChange(parsed);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
          {label}
          {hint && (
            <span className="ml-1.5 font-normal text-zinc-400">({hint})</span>
          )}
        </label>
        <div className="relative flex items-center">
          {prefix && (
            <span className="pointer-events-none absolute left-2.5 text-xs text-zinc-400">
              {prefix}
            </span>
          )}
          <input
            type="text"
            inputMode="decimal"
            value={draft}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              setDraft(
                Number.isFinite(value) ? String(value).replace('.', ',') : '0'
              );
            }}
            onChange={(e) => handleTextChange(e.target.value)}
            className={`w-28 rounded-lg border border-zinc-300 bg-white py-1.5 font-mono text-xs font-semibold text-zinc-900 outline-none focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/40 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 ${
              prefix
                ? 'pl-8 pr-2.5 text-right'
                : suffix
                  ? 'pl-2.5 pr-7 text-right'
                  : 'px-2.5 text-right'
            }`}
          />
          {suffix && (
            <span className="pointer-events-none absolute right-2.5 text-xs text-zinc-400">
              {suffix}
            </span>
          )}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full"
      />
    </div>
  );
}

export default function SimuladorPage() {
  const {
    channels,
    organization,
    totalMonthlyFixedCosts,
    allocatedFixedCostPerUnit,
    addProduct,
    trackExport,
    addToast,
    theme,
  } = useApp();

  const compareRef = useRef<HTMLDivElement | null>(null);

  const [productName, setProductName] = useState('Smash Burger Duplo Especial');
  const [category, setCategory] = useState('Hambúrgueres');
  const [monthlyUnits, setMonthlyUnits] = useState(120);

  const [cmv, setCmv] = useState(13.5);
  const [packagingCost, setPackagingCost] = useState(2.5);
  const [laborCost, setLaborCost] = useState(3.0);

  const [selectedChannelId, setSelectedChannelId] = useState<string>('');
  const [channelName, setChannelName] = useState('iFood Entrega');
  const [commissionRate, setCommissionRate] = useState(23.0);
  const [paymentFeeRate, setPaymentFeeRate] = useState(3.5);
  const [anticipationFeeRate, setAnticipationFeeRate] = useState(1.5);
  const [fixedFee, setFixedFee] = useState(0);
  const [taxRate, setTaxRate] = useState(6.0);

  const [pricingMode, setPricingMode] = useState<'price' | 'reverse'>('price');
  const [sellingPrice, setSellingPrice] = useState(44.9);
  const [desiredMargin, setDesiredMargin] = useState(25.0);
  const [saving, setSaving] = useState(false);

  // Sync default tax rate on mount
  useEffect(() => {
    if (organization?.default_tax_rate !== undefined) {
      setTaxRate(organization.default_tax_rate);
    }
  }, [organization?.default_tax_rate]);

  // Load pending scenario from /login live mini-simulator if present
  useEffect(() => {
    if (channels.length === 0) return;

    if (typeof window !== 'undefined') {
      const raw = localStorage.getItem(PENDING_SIM_STORAGE_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as {
            productName?: string;
            cmv?: number;
            packagingCost?: number;
            laborCost?: number;
            channelSlug?: string;
            sellingPrice?: number;
            desiredMargin?: number;
            taxRate?: number;
          };
          localStorage.removeItem(PENDING_SIM_STORAGE_KEY);

          if (parsed.productName) setProductName(parsed.productName);
          if (typeof parsed.cmv === 'number') setCmv(parsed.cmv);
          if (typeof parsed.packagingCost === 'number')
            setPackagingCost(parsed.packagingCost);
          if (typeof parsed.laborCost === 'number')
            setLaborCost(parsed.laborCost);
          if (typeof parsed.sellingPrice === 'number')
            setSellingPrice(parsed.sellingPrice);
          if (typeof parsed.desiredMargin === 'number')
            setDesiredMargin(parsed.desiredMargin);
          if (typeof parsed.taxRate === 'number') setTaxRate(parsed.taxRate);

          const matched =
            channels.find((c) => c.slug === parsed.channelSlug) ?? channels[0];
          if (matched) {
            setSelectedChannelId(matched.id);
            setChannelName(matched.name);
            setCommissionRate(matched.commission_rate);
            setPaymentFeeRate(matched.payment_fee_rate);
            setAnticipationFeeRate(matched.anticipation_fee_rate);
            setFixedFee(matched.fixed_fee);
          }

          addToast({
            type: 'info',
            title: 'Cenário carregado do Mini-Simulador',
            description: 'Ajuste custos, taxas ou salve direto no catálogo.',
          });
          return;
        } catch {
          localStorage.removeItem(PENDING_SIM_STORAGE_KEY);
        }
      }
    }

    if (!selectedChannelId) {
      const preferred =
        channels.find((c) => c.slug === 'ifood-entrega') ?? channels[0];
      setSelectedChannelId(preferred.id);
      setChannelName(preferred.name);
      setCommissionRate(preferred.commission_rate);
      setPaymentFeeRate(preferred.payment_fee_rate);
      setAnticipationFeeRate(preferred.anticipation_fee_rate);
      setFixedFee(preferred.fixed_fee);
    }
  }, [channels, selectedChannelId, addToast]);

  const handleSelectChannel = (channelId: string) => {
    const ch = channels.find((c) => c.id === channelId);
    if (!ch) return;
    setSelectedChannelId(ch.id);
    setChannelName(ch.name);
    setCommissionRate(ch.commission_rate);
    setPaymentFeeRate(ch.payment_fee_rate);
    setAnticipationFeeRate(ch.anticipation_fee_rate);
    setFixedFee(ch.fixed_fee);
  };

  const baseResult = useMemo(
    () =>
      calculatePricing({
        cmv,
        packagingCost,
        laborCost,
        allocatedFixedCost: allocatedFixedCostPerUnit,
        commissionRate,
        paymentFeeRate,
        anticipationFeeRate,
        fixedFee,
        taxRate,
        sellingPrice,
        desiredMargin,
        totalMonthlyFixedCosts,
      }),
    [
      cmv,
      packagingCost,
      laborCost,
      allocatedFixedCostPerUnit,
      commissionRate,
      paymentFeeRate,
      anticipationFeeRate,
      fixedFee,
      taxRate,
      sellingPrice,
      desiredMargin,
      totalMonthlyFixedCosts,
    ]
  );

  const activeSellingPrice =
    pricingMode === 'reverse' && baseResult.idealPrice !== null
      ? Number(baseResult.idealPrice.toFixed(2))
      : sellingPrice;

  const result = useMemo(
    () =>
      pricingMode === 'reverse' && baseResult.idealPrice !== null
        ? calculatePricing({
            cmv,
            packagingCost,
            laborCost,
            allocatedFixedCost: allocatedFixedCostPerUnit,
            commissionRate,
            paymentFeeRate,
            anticipationFeeRate,
            fixedFee,
            taxRate,
            sellingPrice: activeSellingPrice,
            desiredMargin,
            totalMonthlyFixedCosts,
          })
        : baseResult,
    [
      pricingMode,
      baseResult,
      cmv,
      packagingCost,
      laborCost,
      allocatedFixedCostPerUnit,
      commissionRate,
      paymentFeeRate,
      anticipationFeeRate,
      fixedFee,
      taxRate,
      activeSellingPrice,
      desiredMargin,
      totalMonthlyFixedCosts,
    ]
  );

  // Anticipation + Fixed Fee impact breakdown
  const feeImpact = useMemo(() => {
    const anticipationUnit = activeSellingPrice * (anticipationFeeRate / 100);
    const fixedUnit = fixedFee;
    const combinedUnit = anticipationUnit + fixedUnit;
    const combinedMonthly = combinedUnit * monthlyUnits;
    const marginDrainPct =
      activeSellingPrice > 0 ? (combinedUnit / activeSellingPrice) * 100 : 0;

    return {
      anticipationUnit,
      fixedUnit,
      combinedUnit,
      combinedMonthly,
      marginDrainPct,
    };
  }, [activeSellingPrice, anticipationFeeRate, fixedFee, monthlyUnits]);

  const donutData = useMemo(() => {
    const items = [
      {
        name: 'Custos (CMV + Emb. + M.O.)',
        value: Number(Math.max(0, result.totalUnitCost).toFixed(2)),
        color: '#6366F1',
      },
      {
        name: 'Taxas do Canal',
        value: Number(Math.max(0, result.feeAmount).toFixed(2)),
        color: '#F59E0B',
      },
      {
        name: 'Impostos',
        value: Number(Math.max(0, result.taxAmount).toFixed(2)),
        color: '#71717A',
      },
      {
        name: result.netProfit >= 0 ? 'Lucro Líquido' : 'Prejuízo',
        value: Number(Math.max(0, result.netProfit).toFixed(2)),
        color: result.netProfit >= 0 ? '#10B981' : '#EF4444',
      },
    ];
    return items.filter((i) => i.value > 0);
  }, [result]);

  // Side-by-side comparison across channels with winner detection
  const channelComparison = useMemo(() => {
    const rows = channels.map((ch) => {
      const calc = calculatePricing({
        cmv,
        packagingCost,
        laborCost,
        allocatedFixedCost: allocatedFixedCostPerUnit,
        commissionRate: ch.commission_rate,
        paymentFeeRate: ch.payment_fee_rate,
        anticipationFeeRate: ch.anticipation_fee_rate,
        fixedFee: ch.fixed_fee,
        taxRate,
        sellingPrice: activeSellingPrice,
        desiredMargin,
        totalMonthlyFixedCosts,
      });
      return { channel: ch, calc };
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
    channels,
    cmv,
    packagingCost,
    laborCost,
    allocatedFixedCostPerUnit,
    taxRate,
    activeSellingPrice,
    desiredMargin,
    totalMonthlyFixedCosts,
  ]);

  const handleApplyIdealPrice = () => {
    if (result.idealPrice === null) return;
    setSellingPrice(Number(result.idealPrice.toFixed(2)));
    setPricingMode('price');
    addToast({
      type: 'success',
      title: 'Preço ideal aplicado',
      description: `Novo preço de venda: ${formatBRL(result.idealPrice)}`,
    });
  };

  const handleSaveToCatalog = async () => {
    if (!productName.trim()) {
      addToast({ type: 'warning', title: 'Informe o nome do produto' });
      return;
    }
    if (result.isRateImpossible) {
      addToast({
        type: 'error',
        title: 'Taxas inválidas',
        description: result.validationError ?? 'Verifique as porcentagens.',
      });
      return;
    }

    setSaving(true);
    await addProduct({
      name: productName.trim(),
      sku: `PRD-${Math.floor(100 + Math.random() * 900)}`,
      category: category.trim() || 'Geral',
      cmv,
      packaging_cost: packagingCost,
      labor_cost: laborCost,
      channel_id: selectedChannelId || null,
      channel_name: channelName,
      commission_rate: commissionRate,
      payment_fee_rate: paymentFeeRate,
      anticipation_fee_rate: anticipationFeeRate,
      fixed_fee: fixedFee,
      tax_rate: taxRate,
      selling_price: activeSellingPrice,
      desired_margin: desiredMargin,
      monthly_units_sold: monthlyUnits,
    });
    setSaving(false);
  };

  const handleExportSimulation = async (format: 'csv' | 'json') => {
    const allowed = await trackExport();
    if (!allowed) return;
    const summary = {
      produto: productName,
      categoria: category,
      canal_atual: channelName,
      modo: pricingMode === 'reverse' ? 'Modo Reverso' : 'Preço Direto',
      custo_total_unitario: Number(result.totalUnitCost.toFixed(2)),
      preco_avaliado: Number(activeSellingPrice.toFixed(2)),
      preco_ideal_sugerido:
        result.idealPrice !== null ? Number(result.idealPrice.toFixed(2)) : null,
      lucro_liquido_unit: Number(result.netProfit.toFixed(2)),
      margem_liquida_pct: Number(result.netMarginPct.toFixed(2)),
      impacto_antecipacao_e_taxa_fixa_unit: Number(
        feeImpact.combinedUnit.toFixed(2)
      ),
      impacto_antecipacao_e_taxa_fixa_mensal: Number(
        feeImpact.combinedMonthly.toFixed(2)
      ),
      comparativo_canais: channelComparison.rows.map(({ channel, calc }) => ({
        canal: channel.name,
        mais_lucrativo: channel.id === channelComparison.bestId,
        lucro_liquido_unit: Number(calc.netProfit.toFixed(2)),
        margem_pct: Number(calc.netMarginPct.toFixed(2)),
        preco_ideal:
          calc.idealPrice !== null ? Number(calc.idealPrice.toFixed(2)) : null,
      })),
    };

    if (format === 'json') {
      const blob = new Blob([JSON.stringify(summary, null, 2)], {
        type: 'application/json;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `simulacao-${productName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      const header = [
        'Canal',
        'Mais Lucrativo',
        'Taxas (%)',
        'Taxa Fixa (R$)',
        'Preco Avaliado (R$)',
        'Lucro Liquido (R$)',
        'Margem (%)',
        'Preco Ideal (R$)',
      ];
      const rows = channelComparison.rows.map(({ channel, calc }) =>
        [
          `"${channel.name}"`,
          channel.id === channelComparison.bestId ? 'SIM' : 'NAO',
          calc.totalFeeRatePct.toFixed(2).replace('.', ','),
          channel.fixed_fee.toFixed(2).replace('.', ','),
          activeSellingPrice.toFixed(2).replace('.', ','),
          calc.netProfit.toFixed(2).replace('.', ','),
          calc.netMarginPct.toFixed(2).replace('.', ','),
          calc.idealPrice !== null
            ? calc.idealPrice.toFixed(2).replace('.', ',')
            : 'Inviavel',
        ].join(';')
      );
      const csv = '\uFEFF' + [header.join(';'), ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `simulacao-${productName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }

    addToast({
      type: 'success',
      title: `Simulação exportada (${format.toUpperCase()})`,
    });
  };

  return (
    <AppShell>
      <DemoLimitBanner />
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Simulador Cirúrgico de Preço & Taxas
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Cálculo exato por{' '}
            <span className="font-medium text-emerald-500">Markup Divisor</span>{' '}
            com Modo Reverso e comparativo de canais.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleExportSimulation('csv')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#111113] dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => handleExportSimulation('json')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#111113] dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            <FileJson className="h-3.5 w-3.5" />
            JSON
          </button>
          <button
            type="button"
            onClick={() =>
              compareRef.current?.scrollIntoView({ behavior: 'smooth' })
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#111113] dark:text-zinc-200 dark:hover:bg-zinc-900"
          >
            <ArrowRightLeft className="h-3.5 w-3.5 text-emerald-500" />
            Comparar Canais
          </button>
          <button
            type="button"
            disabled={saving || result.isRateImpossible}
            onClick={handleSaveToCatalog}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 shadow-sm shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Salvando...' : 'Salvar no Catálogo'}
          </button>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN — Inputs */}
        <div className="space-y-5 lg:col-span-7">
          {/* 1. Product Identity */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              1. Identificação do Produto / Prato
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Nome do Produto / Prato
                </label>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Ex: Smash Burger Duplo"
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/40 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Categoria
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Geral"
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Vendas/mês
                </label>
                <input
                  type="number"
                  min={0}
                  value={monthlyUnits}
                  onChange={(e) =>
                    setMonthlyUnits(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-sm text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
            </div>
          </div>

          {/* 2. Unit Costs */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                2. Custos Diretos Unitários
              </h2>
              <span className="font-mono text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Total: {formatBRL(result.totalUnitCost)}
              </span>
            </div>

            <div className="space-y-4">
              <SliderNumberInput
                label="Custo da Mercadoria / Insumos (CMV)"
                value={cmv}
                onChange={setCmv}
                min={0}
                max={200}
                step={0.5}
                prefix="R$"
              />
              <SliderNumberInput
                label="Embalagem / Brinde / Etiqueta"
                value={packagingCost}
                onChange={setPackagingCost}
                min={0}
                max={30}
                step={0.1}
                prefix="R$"
              />
              <SliderNumberInput
                label="Mão de Obra / Tempo de Preparo"
                hint="opcional"
                value={laborCost}
                onChange={setLaborCost}
                min={0}
                max={50}
                step={0.5}
                prefix="R$"
              />

              {allocatedFixedCostPerUnit > 0 && (
                <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                  <span className="flex items-center gap-1.5">
                    <Info className="h-3.5 w-3.5 text-emerald-500" />
                    Rateio automático de custos fixos ativado
                  </span>
                  <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                    +{formatBRL(allocatedFixedCostPerUnit)}/un
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 3. Sales Channel & Taxes */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                3. Canal de Venda, Taxas & Impostos
              </h2>
              <span className="font-mono text-xs font-semibold text-amber-500">
                Deduções: {formatPercent(result.totalVariableRatePct)}
                {fixedFee > 0 ? ` + ${formatBRL(fixedFee)}` : ''}
              </span>
            </div>

            <div className="mb-5 flex flex-wrap gap-2">
              {channels.map((ch) => {
                const active = selectedChannelId === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleSelectChannel(ch.id)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-700'
                    }`}
                  >
                    {ch.name}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SliderNumberInput
                label="Comissão do Canal"
                value={commissionRate}
                onChange={setCommissionRate}
                min={0}
                max={40}
                step={0.5}
                suffix="%"
              />
              <SliderNumberInput
                label="Taxa Pgto / Maquininha"
                value={paymentFeeRate}
                onChange={setPaymentFeeRate}
                min={0}
                max={15}
                step={0.1}
                suffix="%"
              />
              <SliderNumberInput
                label="Imposto sobre Venda"
                value={taxRate}
                onChange={setTaxRate}
                min={0}
                max={30}
                step={0.5}
                suffix="%"
              />
              <SliderNumberInput
                label="Taxa de Antecipação"
                value={anticipationFeeRate}
                onChange={setAnticipationFeeRate}
                min={0}
                max={15}
                step={0.1}
                suffix="%"
              />
              <div className="sm:col-span-2">
                <SliderNumberInput
                  label="Taxa Fixa por Pedido / Anúncio"
                  hint="ex: ML R$ 6,00 / Shopee R$ 3,00"
                  value={fixedFee}
                  onChange={setFixedFee}
                  min={0}
                  max={25}
                  step={0.5}
                  prefix="R$"
                />
              </div>
            </div>
          </div>

          {/* 4. Target Mode: Direct Price OR Reverse Mode */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  4. Modo de Precificação
                </h2>
                <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                  {pricingMode === 'reverse'
                    ? 'Modo Reverso ativo: informe a margem desejada e descubra o preço exato.'
                    : 'Modo Direto: informe seu preço atual para auditar o lucro real.'}
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-950">
                <button
                  type="button"
                  onClick={() => setPricingMode('price')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    pricingMode === 'price'
                      ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
                      : 'text-zinc-500'
                  }`}
                >
                  Preço Atual (R$)
                </button>
                <button
                  type="button"
                  onClick={() => setPricingMode('reverse')}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    pricingMode === 'reverse'
                      ? 'bg-emerald-500 text-zinc-950 font-semibold shadow-sm'
                      : 'text-zinc-500'
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  Modo Reverso (%)
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {pricingMode === 'price' ? (
                <>
                  <SliderNumberInput
                    label="Preço de Venda Atual"
                    value={sellingPrice}
                    onChange={setSellingPrice}
                    min={1}
                    max={300}
                    step={0.5}
                    prefix="R$"
                  />
                  <SliderNumberInput
                    label="Margem Alvo (para calcular Preço Ideal)"
                    value={desiredMargin}
                    onChange={setDesiredMargin}
                    min={1}
                    max={65}
                    step={0.5}
                    suffix="%"
                  />
                </>
              ) : (
                <div className="space-y-3">
                  <SliderNumberInput
                    label="Margem de Lucro Líquida Desejada (Modo Reverso)"
                    value={desiredMargin}
                    onChange={setDesiredMargin}
                    min={1}
                    max={65}
                    step={0.5}
                    suffix="%"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-zinc-500">
                      Metas rápidas:
                    </span>
                    {[15, 20, 25, 30, 35].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setDesiredMargin(pct)}
                        className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-medium transition ${
                          desiredMargin === pct
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-500'
                            : 'border-zinc-200 text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN — Real-Time Results */}
        <div className="space-y-5 lg:col-span-5">
          <div className="sticky top-6 space-y-5">
            {result.validationError && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-500 dark:text-red-400"
              >
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-semibold">
                    Cenário matematicamente inviável
                  </p>
                  <p className="mt-1 text-xs leading-relaxed opacity-90">
                    {result.validationError}
                  </p>
                </div>
              </div>
            )}

            {/* Primary Result Card */}
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Lucro Líquido Real por Unidade
                  </span>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span
                      className={`font-mono text-3xl font-bold tracking-tight ${
                        result.status === 'healthy'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : result.status === 'warning'
                            ? 'text-amber-500'
                            : 'text-red-500'
                      }`}
                    >
                      {formatBRL(result.netProfit)}
                    </span>
                  </div>
                </div>
                <MarginBadge
                  marginPct={result.netMarginPct}
                  status={result.status}
                  size="md"
                />
              </div>

              {/* Ideal Price Suggestion */}
              <div className="mt-5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-emerald-500" />
                    <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                      {pricingMode === 'reverse'
                        ? `Preço Exato (Modo Reverso · ${formatPercent(desiredMargin)})`
                        : `Preço Ideal Sugerido (${formatPercent(desiredMargin)} margem)`}
                    </span>
                  </div>
                  {result.markupDivisor !== null && (
                    <span className="font-mono text-[11px] text-zinc-500">
                      Divisor: {result.markupDivisor.toFixed(4)}
                    </span>
                  )}
                </div>

                <div className="mt-2 flex items-center justify-between gap-3">
                  <span className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                    {result.idealPrice !== null
                      ? formatBRL(result.idealPrice)
                      : 'Impossível'}
                  </span>
                  {result.idealPrice !== null && pricingMode === 'price' && (
                    <button
                      type="button"
                      onClick={handleApplyIdealPrice}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Aplicar preço
                    </button>
                  )}
                </div>
              </div>

              {/* Donut Chart */}
              <div className="mt-5">
                <p className="mb-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Composição do preço ({formatBRL(activeSellingPrice)}):
                </p>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={donutData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={82}
                        paddingAngle={3}
                        strokeWidth={0}
                      >
                        {donutData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: number) => formatBRL(val)}
                        contentStyle={{
                          backgroundColor:
                            theme === 'dark' ? '#18181B' : '#FFFFFF',
                          borderColor:
                            theme === 'dark' ? '#27272A' : '#E2E8F0',
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-2 space-y-2 border-t border-zinc-200 pt-3 text-xs dark:border-zinc-800">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
                      <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
                      Custos Diretos Totais
                    </span>
                    <span className="font-mono font-medium">
                      {formatBRL(result.totalUnitCost)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                      Taxas do Canal ({formatPercent(result.totalFeeRatePct)}
                      {fixedFee > 0 ? ` + ${formatBRL(fixedFee)}` : ''})
                    </span>
                    <span className="font-mono font-medium text-amber-500">
                      -{formatBRL(result.feeAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
                      <span className="h-2.5 w-2.5 rounded-full bg-zinc-500" />
                      Impostos ({formatPercent(taxRate)})
                    </span>
                    <span className="font-mono font-medium">
                      -{formatBRL(result.taxAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-zinc-200 pt-2 font-semibold dark:border-zinc-800">
                    <span className="flex items-center gap-2 text-zinc-900 dark:text-zinc-100">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          result.netProfit >= 0
                            ? 'bg-emerald-500'
                            : 'bg-red-500'
                        }`}
                      />
                      Sobra Líquida no Caixa
                    </span>
                    <span
                      className={`font-mono ${
                        result.netProfit >= 0
                          ? 'text-emerald-500'
                          : 'text-red-500'
                      }`}
                    >
                      {formatBRL(result.netProfit)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Anticipation + Fixed Fee Impact Card */}
            <div className="rounded-2xl border border-amber-500/25 bg-white p-5 dark:bg-[#111113]">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-amber-500/15 p-2 text-amber-500">
                  <Zap className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Impacto de Antecipação + Taxa Fixa
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Custo oculto por pedido e no volume de {monthlyUnits} un/mês
                  </p>
                </div>
              </div>

              <div className="mt-3.5 grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-900/70">
                  <span className="block text-[11px] text-zinc-500">
                    Antecipação ({formatPercent(anticipationFeeRate)})
                  </span>
                  <span className="mt-0.5 block font-mono text-sm font-bold text-amber-500">
                    {formatBRL(feeImpact.anticipationUnit)}/un
                  </span>
                </div>
                <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-900/70">
                  <span className="block text-[11px] text-zinc-500">
                    Taxa Fixa / Pedido
                  </span>
                  <span className="mt-0.5 block font-mono text-sm font-bold text-amber-500">
                    {formatBRL(feeImpact.fixedUnit)}/un
                  </span>
                </div>
              </div>

              <div className="mt-2.5 flex items-center justify-between rounded-xl border border-amber-500/20 bg-amber-500/5 px-3.5 py-2.5 text-xs">
                <span className="text-zinc-700 dark:text-zinc-300">
                  Dreno mensal ({formatPercent(feeImpact.marginDrainPct)} da
                  venda):
                </span>
                <span className="font-mono font-bold text-amber-500">
                  -{formatBRL(feeImpact.combinedMonthly)}/mês
                </span>
              </div>
            </div>

            {/* Break-even Card */}
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-500">
                  <Scale className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Ponto de Equilíbrio Unitário
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Custo fixo mensal ativo: {formatBRL(totalMonthlyFixedCosts)}
                  </p>
                </div>
              </div>

              <div className="mt-3 rounded-xl bg-zinc-50 p-3.5 text-sm dark:bg-zinc-900/70">
                {totalMonthlyFixedCosts <= 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Cadastre seus custos fixos em <strong>Configurações</strong>{' '}
                    para calcular o ponto de equilíbrio mensal.
                  </p>
                ) : result.breakEvenUnits !== null ? (
                  <p className="leading-relaxed text-zinc-700 dark:text-zinc-300">
                    Você precisa vender{' '}
                    <span className="font-mono text-base font-bold text-emerald-600 dark:text-emerald-400">
                      {formatInteger(result.breakEvenUnits)} unidades
                    </span>{' '}
                    deste produto por mês para pagar todo o seu custo fixo de{' '}
                    <span className="font-mono font-semibold">
                      {formatBRL(totalMonthlyFixedCosts)}
                    </span>
                    .
                  </p>
                ) : (
                  <p className="flex items-center gap-2 text-xs font-medium text-red-500">
                    <Flame className="h-4 w-4 shrink-0" />
                    Com lucro unitário zerado ou negativo, este produto nunca
                    paga o custo fixo mensal.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Side-by-Side Channel Comparison (Always Accessible) */}
      <div
        ref={compareRef}
        className="mt-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-[#111113]"
      >
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-500">
              <Target className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Comparador Lado a Lado de Canais
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Quanto sobra vendendo <strong>{productName}</strong> por{' '}
                <span className="font-mono font-semibold">
                  {formatBRL(activeSellingPrice)}
                </span>{' '}
                em cada canal (destaque para o mais lucrativo).
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs uppercase tracking-wider text-zinc-500 dark:border-zinc-800">
                <th className="py-3 pr-4 font-medium">Canal</th>
                <th className="py-3 px-4 font-medium">Taxas</th>
                <th className="py-3 px-4 font-medium">Lucro Atual (R$)</th>
                <th className="py-3 px-4 font-medium">Margem Atual</th>
                <th className="py-3 pl-4 text-right font-medium">
                  Preço Ideal ({formatPercent(desiredMargin)})
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {channelComparison.rows.map(({ channel, calc }) => {
                const isCurrent = channel.id === selectedChannelId;
                const isWinner = channel.id === channelComparison.bestId;
                return (
                  <tr
                    key={channel.id}
                    className={
                      isWinner
                        ? 'bg-emerald-500/10'
                        : isCurrent
                          ? 'bg-zinc-100/70 dark:bg-zinc-900/60'
                          : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/40'
                    }
                  >
                    <td className="py-3.5 pr-4 font-medium text-zinc-900 dark:text-zinc-100">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: channel.color }}
                        />
                        <span>{channel.name}</span>
                        {isWinner && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-zinc-950">
                            <Award className="h-3 w-3" />
                            Mais Lucrativo
                          </span>
                        )}
                        {isCurrent && (
                          <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                            Selecionado
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                      {formatPercent(calc.totalFeeRatePct)}
                      {channel.fixed_fee > 0
                        ? ` + ${formatBRL(channel.fixed_fee)}`
                        : ''}
                    </td>
                    <td
                      className={`py-3.5 px-4 font-mono font-semibold ${
                        calc.netProfit >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-500'
                      }`}
                    >
                      {formatBRL(calc.netProfit)}
                    </td>
                    <td className="py-3.5 px-4">
                      <MarginBadge
                        marginPct={calc.netMarginPct}
                        status={calc.status}
                      />
                    </td>
                    <td className="py-3.5 pl-4 text-right font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                      {calc.idealPrice !== null
                        ? formatBRL(calc.idealPrice)
                        : 'Inviável'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
