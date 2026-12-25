'use client';

import { ChannelBadge, RateNote, channelDetail } from '@/components/ChannelBadge';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  FileJson,
  Save,
} from 'lucide-react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { SemijewelryEditor, PaidTrafficEditor, NicheCostEditor } from '@/components/CostEditors';
import { EMPTY_PERFUME, EMPTY_CLOTHING, EXAMPLE_PERFUME, EXAMPLE_CLOTHING, calculateNicheCosts, normalizeNicheCost, type NicheCost } from '@/lib/niche-cost';
import { EMPTY_SEMIJEWELRY, EXAMPLE_SEMIJEWELRY, JEWELRY_CHANNEL_PRESETS, calculateSemijewelryCosts, normalizeSemijewelry, type SemijewelryCost } from '@/lib/semijewelry';
import { AppShell } from '@/components/AppShell';
import { DemoLimitBanner } from '@/components/DemoLimitBanner';
import { MarginBadge } from '@/components/MarginBadge';
import { useApp } from '@/context/AppContext';
import {
  ACTIVE_SIM_STORAGE_KEY,
  PENDING_SIM_STORAGE_KEY,
  calculatePricing,
  formatBRL,
  formatInteger,
  formatPercent,
} from '@/lib/pricing';

interface SliderInputProps {
  label: string;
  hint?: string;
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
}

function SliderNumberInput({
  label,
  hint,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 0.5,
  prefix,
  suffix,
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
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            {label}
          </label>
          {hint && (
            <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
              {hint}
            </span>
          )}
        </div>
        <div className="relative flex shrink-0 items-center">
          {prefix && (
            <span className="pointer-events-none absolute left-2.5 text-xs text-zinc-500">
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
            className={`glass-input w-28 py-1.5 font-mono text-xs font-medium tabular-nums ${
              prefix
                ? 'pl-8 pr-2.5 text-right'
                : suffix
                  ? 'pl-2.5 pr-7 text-right'
                  : 'px-2.5 text-right'
            }`}
          />
          {suffix && (
            <span className="pointer-events-none absolute right-2.5 text-xs text-zinc-500">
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

  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('Geral');
  const [monthlyUnits, setMonthlyUnits] = useState(0);

  const [cmv, setCmv] = useState(0);
  const [packagingCost, setPackagingCost] = useState(0);
  const [laborCost, setLaborCost] = useState(0);
  const [jewelry, setJewelry] = useState<SemijewelryCost | null>(null);
  const [niche, setNiche] = useState<NicheCost | null>(null);
  const [paidTrafficCost, setPaidTrafficCost] = useState(0);
  const [quoteShock, setQuoteShock] = useState(10);
  const retail = !!(jewelry || niche) || /varejo|perfum|semijoia|moda|vestuário|confecção/i.test(category);
  const food = !retail && /alimenta|comida|delivery|restaurante|lanchonete|pizzaria|hambúrguer|confeitaria|marmita/i.test(category);
  const segmentLabel = retail ? 'Sugestões para varejo' : food ? 'Sugestões para alimentação' : 'Canais cadastrados';
  const primary: typeof channels = [];
  const other: typeof channels = [];
  for (const channel of channels) {
    const delivery = /i[- ]?food|99[- ]?food|rappi/i.test(channel.slug + ' ' + channel.name);
    const direct = channel.slug === 'balcao' || /balcão|whatsapp/i.test(channel.name);
    const suggested = retail ? !delivery : !food || direct || delivery;
    (suggested ? primary : other).push(channel);
  }
  const channelOption = (ch: (typeof channels)[number]) => (
    <option key={ch.id} value={ch.id}>
      {ch.name} ({formatPercent(ch.commission_rate + ch.payment_fee_rate + ch.anticipation_fee_rate)}
      {ch.fixed_fee > 0 ? ` + ${formatBRL(ch.fixed_fee)}` : ''}){channelDetail(ch) && ' · ' + channelDetail(ch)}
    </option>
  );

  const nicheResult = niche ? calculateNicheCosts(niche, packagingCost, laborCost) : null;
  const incompleteFicha=!!nicheResult&&!nicheResult.valid;
  const effectiveCmv = jewelry ? calculateSemijewelryCosts(jewelry, packagingCost, laborCost).cmv : nicheResult?.cmv ?? cmv;

  const [selectedChannelId, setSelectedChannelId] = useState<string>('');
  const [channelName, setChannelName] = useState('Balcão / WhatsApp');
  const [commissionRate, setCommissionRate] = useState(0);
  const [paymentFeeRate, setPaymentFeeRate] = useState(3.5);
  const [anticipationFeeRate, setAnticipationFeeRate] = useState(0);
  const [fixedFee, setFixedFee] = useState(0);
  const [taxRate, setTaxRate] = useState(6.0);

  const [pricingMode, setPricingMode] = useState<'price' | 'reverse'>('price');
  const [sellingPrice, setSellingPrice] = useState(0);
  const [desiredMargin, setDesiredMargin] = useState(25.0);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [saving, setSaving] = useState(false);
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

  useEffect(() => {
    if (organization?.default_tax_rate !== undefined) {
      setTaxRate(organization.default_tax_rate);
    }
  }, [organization?.default_tax_rate]);

  // Hydrate pending scenario from /login or channel chosen in /simulador/canais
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
            jewelry?: SemijewelryCost | null;
            niche?: NicheCost | null;
            paidTrafficCost?: number;
            category?: string;
            monthlyUnits?: number;
            channelSlug?: string;
            channelId?: string;
            sellingPrice?: number;
            desiredMargin?: number;
            taxRate?: number;
            customFees?: boolean;
            commissionRate?: number;
            paymentFeeRate?: number;
            anticipationFeeRate?: number;
            fixedFee?: number;
          };
          localStorage.removeItem(PENDING_SIM_STORAGE_KEY);

          if (typeof parsed.productName === 'string') setProductName(parsed.productName);
          if (typeof parsed.category === 'string') setCategory(parsed.category);
          if (typeof parsed.monthlyUnits === 'number') setMonthlyUnits(parsed.monthlyUnits);
          const restoredJewelry=normalizeSemijewelry(parsed.jewelry);
          setJewelry(restoredJewelry);
          setNiche(restoredJewelry?null:normalizeNicheCost(parsed.niche));
          setPaidTrafficCost(typeof parsed.paidTrafficCost === 'number' ? Math.max(0, parsed.paidTrafficCost) : 0);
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
            channels.find(
              (c) =>
                (parsed.channelId && c.id === parsed.channelId) ||
                (parsed.channelSlug && c.slug === parsed.channelSlug)
            ) ?? JEWELRY_CHANNEL_PRESETS.find(c=>c.id===parsed.channelId) ?? channels[0];
          if (parsed.customFees === true) {
            const amount=(value:unknown,max:number)=>typeof value==='number'&&Number.isFinite(value)?Math.min(max,Math.max(0,value)):0;
            setSelectedChannelId('custom-public');
            setChannelName('Cenário personalizado');
            setCommissionRate(amount(parsed.commissionRate,99));
            setPaymentFeeRate(amount(parsed.paymentFeeRate,99));
            setAnticipationFeeRate(amount(parsed.anticipationFeeRate,99));
            setFixedFee(amount(parsed.fixedFee,1000000));
          } else if (matched) {
            setSelectedChannelId(matched.id);
            setChannelName(matched.name);
            setCommissionRate(matched.commission_rate);
            setPaymentFeeRate(matched.payment_fee_rate);
            setAnticipationFeeRate(matched.anticipation_fee_rate);
            setFixedFee(matched.fixed_fee);
          }

          addToast({
            type: 'info',
            title: 'Cenário carregado no simulador',
          });
          return;
        } catch {
          localStorage.removeItem(PENDING_SIM_STORAGE_KEY);
        }
      }
    }

    if (!selectedChannelId) {
      const preferred =
        channels.find((c) => c.slug === 'balcao') ?? channels[0];
      setSelectedChannelId(preferred.id);
      setChannelName(preferred.name);
      setCommissionRate(preferred.commission_rate);
      setPaymentFeeRate(preferred.payment_fee_rate);
      setAnticipationFeeRate(preferred.anticipation_fee_rate);
      setFixedFee(preferred.fixed_fee);
    }
  }, [channels, selectedChannelId, addToast]);

  const handleSelectChannel = (channelId: string) => {
    const ch = channels.find((c) => c.id === channelId) ?? JEWELRY_CHANNEL_PRESETS.find(c=>c.id===channelId);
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
        cmv: effectiveCmv,
        packagingCost,
        laborCost,
        paidTrafficCost,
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
      effectiveCmv,
      packagingCost,
      laborCost,
      paidTrafficCost,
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

  // Keep active scenario synced for /simulador/canais
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(
        ACTIVE_SIM_STORAGE_KEY,
        JSON.stringify({
          productName,
          cmv: effectiveCmv,
          packagingCost,
          laborCost,
          paidTrafficCost,
          jewelry,
          niche,
          category,
          taxRate,
          sellingPrice: activeSellingPrice,
          desiredMargin,
          monthlyUnits,
          selectedChannelId,
        })
      );
    }
  }, [
    productName,
    effectiveCmv,
    packagingCost,
    laborCost,
    paidTrafficCost,
    jewelry,
    niche,
    category,
    taxRate,
    activeSellingPrice,
    desiredMargin,
    monthlyUnits,
    selectedChannelId,
  ]);

  const result = useMemo(
    () =>
      pricingMode === 'reverse' && baseResult.idealPrice !== null
        ? calculatePricing({
            cmv: effectiveCmv,
            packagingCost,
            laborCost,
            paidTrafficCost,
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
      effectiveCmv,
      packagingCost,
      laborCost,
      paidTrafficCost,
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

  const projectedMetal = jewelry?.platingMode==='formula' ? calculatePricing({
    cmv: calculateSemijewelryCosts({...jewelry,metalPricePerGram:jewelry.metalPricePerGram*(1+Math.max(-100,quoteShock)/100)},packagingCost,laborCost).cmv,
    packagingCost,laborCost,paidTrafficCost,allocatedFixedCost:allocatedFixedCostPerUnit,commissionRate,paymentFeeRate,anticipationFeeRate,fixedFee,taxRate,sellingPrice:activeSellingPrice,desiredMargin
  }) : null;
  const feeImpact = useMemo(() => {
    const anticipationUnit = activeSellingPrice * (anticipationFeeRate / 100);
    const fixedUnit = fixedFee;
    const combinedUnit = anticipationUnit + fixedUnit;
    const combinedMonthly = combinedUnit * monthlyUnits;
    return { anticipationUnit, fixedUnit, combinedUnit, combinedMonthly };
  }, [activeSellingPrice, anticipationFeeRate, fixedFee, monthlyUnits]);

  const donutData = useMemo(() => {
    const items = [
      {
        name: 'Custos',
        value: Number(Math.max(0, result.totalUnitCost).toFixed(2)),
        color: theme === 'dark' ? '#52525B' : '#94A3B8',
      },
      {
        name: 'Taxas',
        value: Number(Math.max(0, result.feeAmount).toFixed(2)),
        color: theme === 'dark' ? '#FFD60A' : '#D97706',
      },
      {
        name: 'Impostos',
        value: Number(Math.max(0, result.taxAmount).toFixed(2)),
        color: theme === 'dark' ? '#71717A' : '#64748B',
      },
      {
        name: result.netProfit >= 0 ? 'Lucro líquido' : 'Prejuízo',
        value: Number(Math.max(0, result.netProfit).toFixed(2)),
        color:
          result.netProfit >= 0
            ? theme === 'dark'
              ? '#30D158'
              : '#16A34A'
            : theme === 'dark'
              ? '#FF453A'
              : '#DC2626',
      },
    ];
    return items.filter((i) => i.value > 0);
  }, [result, theme]);

  const handleApplyIdealPrice = () => {
    if (result.idealPrice === null) return;
    setSellingPrice(Number(result.idealPrice.toFixed(2)));
    setPricingMode('price');
    addToast({
      type: 'success',
      title: 'Preço ideal aplicado',
      description: formatBRL(result.idealPrice),
    });
  };

  const handleSaveToCatalog = async () => {
    if (!productName.trim()) {
      addToast({ type: 'warning', title: 'Informe o nome do produto' });
      return;
    }
    if (activeSellingPrice<=0) {addToast({type:'warning',title:'Informe um preço de venda acima de zero'});return;}
    if (nicheResult&&!nicheResult.valid) {
      addToast({type:'warning',title:'Complete a ficha técnica',description:'Preencha os campos necessários para calcular os custos antes de salvar.'});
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
      cmv: effectiveCmv,
      ...(jewelry ? {semijewelry_cost: jewelry} : {}),
      ...(niche ? {niche_cost: niche} : {}),
      ...(paidTrafficCost > 0 ? {paid_traffic_cost: paidTrafficCost} : {}),
      packaging_cost: packagingCost,
      labor_cost: laborCost,
      channel_id: channels.some(c=>c.id===selectedChannelId) ? selectedChannelId : null,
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
    setExportOpen(false);
    const allowed = await trackExport();
    if (!allowed) return;

    const payload = {
      produto: productName,
      canal: channelName,
      custo_unitario: Number(result.totalUnitCost.toFixed(2)),
      trafego_pago_por_unidade: paidTrafficCost,
      ficha_semijoias: jewelry,
      ficha_especializada: niche,
      preco_avaliado: Number(activeSellingPrice.toFixed(2)),
      preco_ideal:
        result.idealPrice !== null ? Number(result.idealPrice.toFixed(2)) : null,
      lucro_liquido: Number(result.netProfit.toFixed(2)),
      margem_pct: Number(result.netMarginPct.toFixed(2)),
    };

    if (format === 'json') {
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `simulacao-${productName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      const csv =
        '\uFEFF' +
        [
          'Produto;Canal;Custo;Preco Atual;Preco Ideal;Lucro Liquido;Margem (%);Trafego pago por unidade',
          `"${productName}";"${channelName}";${result.totalUnitCost.toFixed(2).replace('.', ',')};${activeSellingPrice.toFixed(2).replace('.', ',')};${result.idealPrice !== null ? result.idealPrice.toFixed(2).replace('.', ',') : 'Inviavel'};${result.netProfit.toFixed(2).replace('.', ',')};${result.netMarginPct.toFixed(2).replace('.', ',')};${paidTrafficCost.toFixed(4).replace('.', ',')}`,
        ].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `simulacao-${productName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }

    addToast({ type: 'success', title: `Simulação exportada (${format.toUpperCase()})` });
  };

  return (
    <AppShell>
      <DemoLimitBanner />

      {/* Clean Header */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            Simulador
          </h1>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            Precificação exata por Markup Divisor
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/simulador/canais"
            aria-disabled={incompleteFicha}
            onClick={e=>{if(incompleteFicha){e.preventDefault();addToast({type:'warning',title:'Complete a ficha técnica'});}}}
            className="btn-apple-secondary px-3.5 py-2 text-xs"
          >
            <ArrowRightLeft className="h-3.5 w-3.5 text-[#087E73] dark:text-[#5EEAD4]" />
            Comparar Canais
          </Link>

          <div ref={exportRef} className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((o) => !o)}
              disabled={incompleteFicha}
              className="btn-apple-secondary px-3 py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </button>
            {exportOpen && (
              <div className="glass-panel absolute right-0 z-20 mt-1.5 w-40 p-1">
                <button
                  type="button"
                  onClick={() => handleExportSimulation('csv')}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs text-[#1D1D1F] transition hover:bg-black/[0.05] dark:text-[#F5F5F7] dark:hover:bg-white/[0.08]"
                >
                  <Download className="h-3.5 w-3.5 text-zinc-500" />
                  Exportar CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleExportSimulation('json')}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs text-[#1D1D1F] transition hover:bg-black/[0.05] dark:text-[#F5F5F7] dark:hover:bg-white/[0.08]"
                >
                  <FileJson className="h-3.5 w-3.5 text-zinc-500" />
                  Exportar JSON
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={saving || result.isRateImpossible || incompleteFicha}
            onClick={handleSaveToCatalog}
            className="btn-apple-primary px-4 py-2 text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Salvando...' : 'Salvar no Catálogo'}
          </button>
        </div>
      </div>

      {/* Balanced 2-Column Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN — Clean Form */}
        <div className="space-y-6 lg:col-span-7">
          <div className="glass-panel space-y-5 p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <label className="mb-1.5 block text-xs text-zinc-600 dark:text-zinc-400">
                  Produto
                </label>
                <input
                  type="text"
                  value={productName}
                  placeholder="Ex.: nome do produto ou serviço"
                  onChange={(e) => setProductName(e.target.value)}
                  className="glass-input w-full px-3.5 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1.5 block text-xs text-zinc-600 dark:text-zinc-400">
                  Categoria
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="glass-input w-full px-3.5 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1.5 block text-xs text-zinc-600 dark:text-zinc-400">
                  Vendas/mês
                </label>
                <input
                  type="number"
                  min={0}
                  value={monthlyUnits}
                  onChange={(e) =>
                    setMonthlyUnits(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="glass-input w-full px-3.5 py-2 font-mono text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-4 border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Quanto custa fazer 1 unidade
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Total {incompleteFicha?'—':formatBRL(result.totalUnitCost)}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={()=>{if(jewelry||niche){setCmv(effectiveCmv);setJewelry(null);setNiche(null);}}} className={!jewelry&&!niche?'btn-apple-primary px-3 py-2 text-xs':'btn-apple-secondary px-3 py-2 text-xs'}>Custo geral</button>
                <button type="button" onClick={()=>{if(!jewelry){setNiche(null);setJewelry({...EMPTY_SEMIJEWELRY});setCategory('Semijoias');}}} className={jewelry?'btn-apple-primary px-3 py-2 text-xs':'btn-apple-secondary px-3 py-2 text-xs'}>Semijoias</button>
                <button type="button" onClick={()=>{if(niche?.kind!=='perfumaria'){setJewelry(null);setNiche({...EMPTY_PERFUME});setCategory('Perfumaria');}}} className={niche?.kind==='perfumaria'?'btn-apple-primary px-3 py-2 text-xs':'btn-apple-secondary px-3 py-2 text-xs'}>Perfumaria</button>
                <button type="button" onClick={()=>{if(niche?.kind!=='confeccao'){setJewelry(null);setNiche({...EMPTY_CLOTHING});setCategory('Moda e vestuário');}}} className={niche?.kind==='confeccao'?'btn-apple-primary px-3 py-2 text-xs':'btn-apple-secondary px-3 py-2 text-xs'}>Moda e vestuário</button>
              </div>
              {jewelry && <SemijewelryEditor value={jewelry} onChange={setJewelry} packaging={packagingCost} assembly={laborCost} onExample={()=>{
                setJewelry({...EXAMPLE_SEMIJEWELRY}); setProductName('Peça de semijoia (exemplo)');setCategory('Semijoias');setMonthlyUnits(50);setPackagingCost(2);setLaborCost(3);
                setTaxRate(6);setDesiredMargin(20);setSellingPrice(65);setPaidTrafficCost(0);setPricingMode('price');handleSelectChannel('preset:revendedora');setShowAdvanced(true);
              }}/>}
              {niche && <NicheCostEditor value={niche} onChange={setNiche} packaging={packagingCost} labor={laborCost} onExample={()=>{
                const perfume=niche.kind==='perfumaria';
                setNiche(perfume?{...EXAMPLE_PERFUME}:{...EXAMPLE_CLOTHING});
                setProductName(perfume?'Perfume 50 ml (exemplo)':'Camiseta (exemplo)');setCategory(perfume?'Perfumaria':'Moda e vestuário');setMonthlyUnits(50);
                setPackagingCost(perfume?4:2);setLaborCost(perfume?2:12);setSellingPrice(perfume?35:95);
                setTaxRate(6);setDesiredMargin(25);setPaidTrafficCost(0);setPricingMode('price');handleSelectChannel('preset:varejo');setShowAdvanced(true);
              }}/>}
              {projectedMetal && <div className="glass-subpanel space-y-2 p-3 text-xs">
                <label className="block font-semibold">Variação da cotação do metal (%)<input type="number" aria-label="Variação da cotação do metal (%)" min="-100" step="0.1" value={quoteShock} onChange={e=>setQuoteShock(Math.max(-100,Number(e.target.value)||0))} className="glass-input mt-1 w-full px-3 py-2 text-sm"/></label>
                <p>Se o preço de venda ficar igual: <strong>{formatBRL(projectedMetal.netProfit)}</strong> de lucro/un · <strong>{formatPercent(projectedMetal.netMarginPct)}</strong> de margem.</p><p>Preço ideal após reajuste: <strong>{projectedMetal.idealPrice===null?'Inviável':formatBRL(projectedMetal.idealPrice)}</strong>.</p>
                <p className="text-zinc-500">Simulação somente, sem alterar o custo salvo.</p>
              </div>}
              {!jewelry && !niche && <SliderNumberInput
                label="Custo do produto"
                hint="Matérias-primas, mercadoria para revenda ou insumos"
                value={cmv}
                onChange={setCmv}
                min={0}
                max={200}
                step={0.5}
                prefix="R$"
              />}
              <SliderNumberInput
                label={niche?.kind==='perfumaria'?'Frasco e embalagem':'Embalagem'}
                hint="Frasco, caixa, sacola, etiqueta ou material de envio"
                value={packagingCost}
                onChange={setPackagingCost}
                min={0}
                max={30}
                step={0.1}
                prefix="R$"
              />
              <SliderNumberInput
                label={niche?.kind==='confeccao'?'Costura e mão de obra':niche?.kind==='perfumaria'?'Envase e mão de obra':'Mão de obra'}
                hint="Mão de obra por unidade, sem contar novamente os insumos"
                value={laborCost}
                onChange={setLaborCost}
                min={0}
                max={50}
                step={0.5}
                prefix="R$"
              />
            </div>

            <div className="space-y-4 border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Onde você vende e imposto
                  </label>
                  <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                    Total descontado por venda:{' '}
                    <span className="font-semibold text-[#D97706] dark:text-[#FFD60A]">
                      {formatPercent(result.totalFeeRatePct + taxRate)}
                      {fixedFee > 0 ? ` + ${formatBRL(fixedFee)}` : ''}
                    </span>
                  </span>
                </div>
                <Link
                  href="/simulador/canais"
                  aria-disabled={incompleteFicha}
                  onClick={e=>{if(incompleteFicha){e.preventDefault();addToast({type:'warning',title:'Complete a ficha técnica'});}}}
                  className="text-xs font-medium text-[#087E73] transition hover:opacity-80 dark:text-[#5EEAD4]"
                >
                  Comparar canais →
                </Link>
              </div>

              <select aria-describedby="channel-info"
                aria-label="Selecionar canal"
                value={selectedChannelId}
                onChange={(e) => handleSelectChannel(e.target.value)}
                className="glass-input w-full px-3.5 py-2.5 text-sm"
              >
                {selectedChannelId==='custom-public'&&<option value="custom-public">Cenário personalizado (taxas informadas)</option>}
                {primary.length > 0 && (
                  <optgroup label={segmentLabel}>{primary.map(channelOption)}</optgroup>
                )}
                <optgroup label="Modelos editáveis (taxas ilustrativas)">
                  {JEWELRY_CHANNEL_PRESETS.map(ch => <option key={ch.id} value={ch.id}>{ch.name}</option>)}
                </optgroup>
                {other.length > 0 && (
                  <optgroup label="Outros canais cadastrados">{other.map(channelOption)}</optgroup>
                )}
              </select>
              <div id="channel-info" className="mt-2 space-y-2"><ChannelBadge channel={channels.find(ch => ch.id === selectedChannelId)} /><RateNote /></div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <SliderNumberInput
                  label="Comissão do canal / revendedora"
                  hint="Comissão cobrada sobre a venda"
                  value={commissionRate}
                  onChange={setCommissionRate}
                  min={0}
                  max={40}
                  step={0.5}
                  suffix="%"
                />
                <SliderNumberInput
                  label="Imposto"
                  hint="Alíquota da nota fiscal (ex: Simples)"
                  value={taxRate}
                  onChange={setTaxRate}
                  min={0}
                  max={30}
                  step={0.5}
                  suffix="%"
                />
              </div>

              {/* Collapsible Extra Fees */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((s) => !s)}
                  className="inline-flex flex-wrap items-center gap-1.5 text-xs font-medium text-zinc-600 transition hover:text-[#1D1D1F] dark:text-zinc-400 dark:hover:text-[#F5F5F7]"
                >
                  {showAdvanced ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                  Outras taxas
                  <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                    (cartão {formatPercent(paymentFeeRate)} · antec.{' '}
                    {formatPercent(anticipationFeeRate)}
                    {fixedFee > 0 ? ` · fixa ${formatBRL(fixedFee)}` : ''})
                  </span>
                </button>

                {showAdvanced && (
                  <div className="glass-subpanel mt-4 space-y-4 p-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <SliderNumberInput
                        label="Taxa do cartão / pagamento"
                        hint="Maquininha ou pagamento online"
                        value={paymentFeeRate}
                        onChange={setPaymentFeeRate}
                        min={0}
                        max={15}
                        step={0.1}
                        suffix="%"
                      />
                      <SliderNumberInput
                        label="Antecipação"
                        hint="Se recebe antes do prazo normal"
                        value={anticipationFeeRate}
                        onChange={setAnticipationFeeRate}
                        min={0}
                        max={15}
                        step={0.1}
                        suffix="%"
                      />
                    </div>
                    <SliderNumberInput
                      label="Taxa fixa por pedido"
                      hint="Valor fixo em reais (ex: Shopee, ML)"
                      value={fixedFee}
                      onChange={setFixedFee}
                      min={0}
                      max={25}
                      step={0.5}
                      prefix="R$"
                    />
                    <p className="font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
                      Custo extra (antecipação + fixa):{' '}
                      <span className="text-[#D97706] dark:text-[#FFD60A]">
                        {formatBRL(feeImpact.combinedUnit)}/un (
                        {formatBRL(feeImpact.combinedMonthly)}/mês)
                      </span>
                    </p>
                  </div>
                )}
              </div>
            </div>

            <PaidTrafficEditor value={paidTrafficCost} onChange={setPaidTrafficCost} sellingPrice={activeSellingPrice} netProfit={incompleteFicha?undefined:result.netProfit} monthlyUnits={monthlyUnits}/>
            {/* Pricing Mode with Sliding Pill */}
            <div className="space-y-4 border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Preço e meta de margem
                </span>
                <div className="glass-subpanel inline-flex p-0.5">
                  {(['price', 'reverse'] as const).map((mode) => {
                    const active = pricingMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setPricingMode(mode)}
                        className={`relative rounded-lg px-3 py-1 text-xs font-medium transition ${
                          active
                            ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                            : 'text-zinc-500 hover:text-[#1D1D1F] dark:text-zinc-400 dark:hover:text-[#F5F5F7]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="sim-mode-pill"
                            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                            className="absolute inset-0 rounded-lg bg-white/80 shadow-sm dark:bg-white/[0.14]"
                          />
                        )}
                        <span className="relative z-10">
                          {mode === 'price'
                            ? 'Preço atual (R$)'
                            : 'Modo Reverso (%)'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {pricingMode === 'price' ? (
                <div className="space-y-4">
                  <SliderNumberInput
                    label="Preço de venda atual"
                    value={sellingPrice}
                    onChange={setSellingPrice}
                    min={0}
                    max={300}
                    step={0.5}
                    prefix="R$"
                  />
                  <SliderNumberInput
                    label="Margem alvo"
                    value={desiredMargin}
                    onChange={setDesiredMargin}
                    min={1}
                    max={65}
                    step={0.5}
                    suffix="%"
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  <SliderNumberInput
                    label="Margem líquida desejada"
                    value={desiredMargin}
                    onChange={setDesiredMargin}
                    min={1}
                    max={65}
                    step={0.5}
                    suffix="%"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[15, 20, 25, 30, 35].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setDesiredMargin(pct)}
                        className={`rounded-xl px-2.5 py-1 font-mono text-xs tabular-nums transition ${
                          desiredMargin === pct
                            ? 'bg-[#087E73] text-white dark:bg-[#087E73]'
                            : 'glass-subpanel text-zinc-600 hover:text-[#1D1D1F] dark:text-zinc-400 dark:hover:text-[#F5F5F7]'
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

        {/* RIGHT COLUMN — Clean Live Results */}
        <div className="lg:col-span-5">
          <div className="sticky top-6 space-y-6">
            {result.validationError && (
              <div
                role="alert"
                className="glass-panel flex items-start gap-3 border-[#DC2626]/30 p-4 text-xs text-[#DC2626] dark:border-[#FF453A]/35 dark:text-[#FF453A]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Cenário inviável</p>
                  <p className="mt-1 opacity-90">{result.validationError}</p>
                </div>
              </div>
            )}

            {incompleteFicha?<div className="glass-panel p-6" role="status">
              <h2 className="text-sm font-semibold">Sua simulação começa aqui</h2>
              <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">Preencha a ficha de custo ou carregue o exemplo fictício. A margem e o preço ideal aparecem quando os dados necessários estiverem completos.</p>
            </div>:<div className="glass-panel p-6">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Lucro líquido por unidade
                  </span>
                  <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                    Quanto sobra limpo no seu bolso em cada venda
                  </span>
                  <motion.p
                    key={result.netProfit.toFixed(2)}
                    initial={{ opacity: 0.65, y: 2 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16 }}
                    className={`mt-2 font-mono text-3xl font-semibold tracking-tight tabular-nums ${
                      result.status === 'healthy'
                        ? 'text-[#16A34A] dark:text-[#30D158]'
                        : result.status === 'warning'
                          ? 'text-[#D97706] dark:text-[#FFD60A]'
                          : 'text-[#DC2626] dark:text-[#FF453A]'
                    }`}
                  >
                    {formatBRL(result.netProfit)}
                  </motion.p>
                </div>
                <MarginBadge
                  marginPct={result.netMarginPct}
                  status={result.status}
                  size="md"
                />
              </div>

              <div className="mt-6 flex items-center justify-between gap-3 border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
                <div>
                  <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Preço ideal ({formatPercent(desiredMargin)} de lucro)
                  </span>
                  <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                    Valor sugerido para não perder dinheiro nas taxas
                  </span>
                  <motion.span
                    key={String(result.idealPrice?.toFixed(2) ?? 'x')}
                    initial={{ opacity: 0.65 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.16 }}
                    className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    {result.idealPrice !== null
                      ? formatBRL(result.idealPrice)
                      : 'Impossível'}
                  </motion.span>
                </div>
                {result.idealPrice !== null && pricingMode === 'price' && (
                  <button
                    type="button"
                    onClick={handleApplyIdealPrice}
                    className="btn-apple-primary shrink-0 px-3.5 py-2 text-xs"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Aplicar
                  </button>
                )}
              </div>

              {/* Minimal Donut */}
              <div className="mt-6 h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={54}
                      outerRadius={78}
                      paddingAngle={2}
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
                          theme === 'dark'
                            ? 'rgba(28, 28, 30, 0.92)'
                            : 'rgba(255, 255, 255, 0.92)',
                        borderColor:
                          theme === 'dark'
                            ? 'rgba(255,255,255,0.12)'
                            : 'rgba(0,0,0,0.08)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: theme === 'dark' ? '#F5F5F7' : '#1D1D1F',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Clean Breakdown */}
              <div className="mt-4 space-y-2.5 border-t border-black/[0.06] pt-4 text-xs dark:border-white/[0.08]">
                <div className="flex justify-between">
                  <span className="text-zinc-600 dark:text-zinc-400">
                    Custo para produzir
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
                    Impostos ({formatPercent(taxRate)})
                  </span>
                  <span className="font-mono tabular-nums">
                    -{formatBRL(result.taxAmount)}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-2 border-t border-black/[0.06] pt-2.5 dark:border-white/[0.08]">
                  <div>
                    <span className="block font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Ponto de equilíbrio
                    </span>
                    <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                      Vendas/mês para pagar aluguel e contas fixas
                    </span>
                  </div>
                  {result.breakEvenUnits !== null ? (
                    <span className="shrink-0 font-mono font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {formatInteger(result.breakEvenUnits)} un/mês
                    </span>
                  ) : (
                    <Link
                      href="/configuracoes"
                      className="shrink-0 text-[11px] font-medium text-[#087E73] hover:underline dark:text-[#5EEAD4]"
                    >
                      Cadastrar fixos
                    </Link>
                  )}
                </div>
              </div>
            </div>}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
