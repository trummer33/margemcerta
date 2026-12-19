'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowUpDown,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  Filter,
  History,
  Package,
  Plus,
  Scale,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { ChannelReconcileModal } from '@/components/ChannelReconcileModal';
import { MarginBadge } from '@/components/MarginBadge';
import { useApp } from '@/context/AppContext';
import {
  calculatePricing,
  calculateProductMetrics,
  formatBRL,
  formatPercent,
} from '@/lib/pricing';
import type { MarginStatus, Product } from '@/lib/types';

type SortKey =
  | 'margin_asc'
  | 'margin_desc'
  | 'loss_desc'
  | 'price_desc'
  | 'name_asc';

function parseCsvText(text: string): { headers: string[]; rows: string[][] } {
  const lines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return { headers: [], rows: [] };

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const splitLine = (line: string) =>
    line
      .split(delimiter)
      .map((cell) => cell.replace(/^"|"$/g, '').trim());

  const headers = splitLine(lines[0]);
  const rows = lines.slice(1).map(splitLine);
  return { headers, rows };
}

function parseStrictNumber(raw: string | undefined): number | null {
  if (raw === undefined || raw.trim() === '') return null;
  const cleaned = raw
    .replace(/R\$/gi, '')
    .replace(/\s+/g, '')
    .replace(/\.(?=\d{3}(?:,|$))/g, '')
    .replace(',', '.');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function ProdutosContent() {
  const searchParams = useSearchParams();
  const {
    products,
    channels,
    organization,
    priceAdjustments,
    allocatedFixedCostPerUnit,
    totalMonthlyFixedCosts,
    addProduct,
    updateProduct,
    bulkUpdateProducts,
    deleteProduct,
    bulkImportProducts,
    trackExport,
    addToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | MarginStatus>('all');
  const [sortBy, setSortBy] = useState<SortKey>('margin_asc');
  const [showHistory, setShowHistory] = useState(false);
  const [reconcileModalOpen, setReconcileModalOpen] = useState(false);

  // Selection for batch actions
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Inline selling price editing state + validation
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [inlinePriceValue, setInlinePriceValue] = useState('');
  const [inlineError, setInlineError] = useState<string | null>(null);

  // Add/Edit Product Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formState, setFormState] = useState({
    name: '',
    sku: '',
    category: 'Geral',
    cmv: 10,
    packaging_cost: 2,
    labor_cost: 1.5,
    channel_id: '',
    tax_rate: 6,
    selling_price: 35,
    desired_margin: 25,
    monthly_units_sold: 50,
  });

  // CSV Import Modal
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [csvMapping, setCsvMapping] = useState({
    name: 0,
    cmv: 1,
    packaging: -1,
    price: 2,
    units: -1,
    channel: -1,
  });

  useEffect(() => {
    const paramStatus = searchParams.get('status');
    if (
      paramStatus === 'danger' ||
      paramStatus === 'warning' ||
      paramStatus === 'healthy'
    ) {
      setStatusFilter(paramStatus);
    }
  }, [searchParams]);

  const enriched = useMemo(() => {
    return products.map((product) => ({
      product,
      metrics: calculateProductMetrics(
        product,
        allocatedFixedCostPerUnit,
        totalMonthlyFixedCosts
      ),
    }));
  }, [products, allocatedFixedCostPerUnit, totalMonthlyFixedCosts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enriched.filter(({ product, metrics }) => {
      if (q) {
        const hay = `${product.name} ${product.sku} ${product.category} ${product.channel_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (channelFilter !== 'all' && product.channel_name !== channelFilter) {
        return false;
      }
      if (statusFilter !== 'all' && metrics.status !== statusFilter) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'margin_asc':
          return a.metrics.netMarginPct - b.metrics.netMarginPct;
        case 'margin_desc':
          return b.metrics.netMarginPct - a.metrics.netMarginPct;
        case 'loss_desc':
          return a.metrics.netProfit - b.metrics.netProfit;
        case 'price_desc':
          return b.product.selling_price - a.product.selling_price;
        case 'name_asc':
          return a.product.name.localeCompare(b.product.name, 'pt-BR');
        default:
          return 0;
      }
    });
  }, [enriched, search, channelFilter, statusFilter, sortBy]);

  const uniqueChannelNames = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => set.add(p.channel_name));
    channels.forEach((c) => set.add(c.name));
    return Array.from(set);
  }, [products, channels]);

  // Eligible items for batch "Aplicar Preço Sugerido"
  const batchCandidates = useMemo(() => {
    const pool =
      selectedIds.size > 0
        ? filtered.filter(({ product }) => selectedIds.has(product.id))
        : filtered;

    return pool.filter(
      ({ product, metrics }) =>
        metrics.idealPrice !== null &&
        Math.abs(metrics.idealPrice - product.selling_price) >= 0.05 &&
        (selectedIds.size > 0 || metrics.idealPrice > product.selling_price)
    );
  }, [filtered, selectedIds]);

  const allFilteredSelected =
    filtered.length > 0 &&
    filtered.every(({ product }) => selectedIds.has(product.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map(({ product }) => product.id)));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBatchApplyIdealPrice = async () => {
    if (batchCandidates.length === 0) {
      addToast({
        type: 'info',
        title: 'Todos os produtos já estão no preço sugerido',
      });
      return;
    }

    const updates = batchCandidates
      .filter(({ metrics }) => metrics.idealPrice !== null)
      .map(({ product, metrics }) => ({
        id: product.id,
        patch: { selling_price: Number(metrics.idealPrice!.toFixed(2)) },
      }));

    await bulkUpdateProducts(updates, 'Aplicar Preço Sugerido em Lote');
    setSelectedIds(new Set());
  };

  const startInlineEdit = (product: Product) => {
    setEditingPriceId(product.id);
    setInlinePriceValue(product.selling_price.toFixed(2));
    setInlineError(null);
  };

  const commitInlineEdit = async (product: Product) => {
    const normalized = inlinePriceValue.trim().replace(',', '.');
    const parsed = Number(normalized);

    if (!normalized || !Number.isFinite(parsed) || parsed <= 0) {
      setInlineError('Informe um valor maior que R$ 0,00');
      addToast({
        type: 'warning',
        title: 'Preço inválido',
        description: 'Digite um preço de venda positivo.',
      });
      return;
    }

    const preview = calculatePricing({
      cmv: product.cmv,
      packagingCost: product.packaging_cost,
      laborCost: product.labor_cost,
      allocatedFixedCost: allocatedFixedCostPerUnit,
      commissionRate: product.commission_rate,
      paymentFeeRate: product.payment_fee_rate,
      anticipationFeeRate: product.anticipation_fee_rate,
      fixedFee: product.fixed_fee,
      taxRate: product.tax_rate,
      sellingPrice: parsed,
      desiredMargin: product.desired_margin,
    });

    setEditingPriceId(null);
    setInlineError(null);
    await updateProduct(
      product.id,
      { selling_price: Number(parsed.toFixed(2)) },
      'Edição inline de preço'
    );

    if (preview.netProfit < 0) {
      addToast({
        type: 'warning',
        title: 'Atenção: preço abaixo do custo',
        description: `${product.name} ficou com prejuízo de ${formatBRL(preview.netProfit)}/un.`,
      });
    }
  };

  const openCreateModal = () => {
    const defaultCh = channels[0];
    setEditingProduct(null);
    setFormState({
      name: '',
      sku: `PRD-${Math.floor(100 + Math.random() * 900)}`,
      category: 'Geral',
      cmv: 12,
      packaging_cost: 2,
      labor_cost: 2,
      channel_id: defaultCh?.id || '',
      tax_rate: organization?.default_tax_rate ?? 6,
      selling_price: 39.9,
      desired_margin: 25,
      monthly_units_sold: 60,
    });
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setFormState({
      name: product.name,
      sku: product.sku,
      category: product.category,
      cmv: product.cmv,
      packaging_cost: product.packaging_cost,
      labor_cost: product.labor_cost,
      channel_id: product.channel_id || channels[0]?.id || '',
      tax_rate: product.tax_rate,
      selling_price: product.selling_price,
      desired_margin: product.desired_margin,
      monthly_units_sold: product.monthly_units_sold,
    });
    setModalOpen(true);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim()) return;

    const ch =
      channels.find((c) => c.id === formState.channel_id) ?? channels[0];
    const payload = {
      name: formState.name.trim(),
      sku: formState.sku.trim(),
      category: formState.category.trim() || 'Geral',
      cmv: Math.max(0, Number(formState.cmv) || 0),
      packaging_cost: Math.max(0, Number(formState.packaging_cost) || 0),
      labor_cost: Math.max(0, Number(formState.labor_cost) || 0),
      channel_id: ch?.id ?? null,
      channel_name: ch?.name ?? 'Balcão / WhatsApp',
      commission_rate: ch?.commission_rate ?? 0,
      payment_fee_rate: ch?.payment_fee_rate ?? 3.5,
      anticipation_fee_rate: ch?.anticipation_fee_rate ?? 0,
      fixed_fee: ch?.fixed_fee ?? 0,
      tax_rate: Math.min(99, Math.max(0, Number(formState.tax_rate) || 0)),
      selling_price: Math.max(0.01, Number(formState.selling_price) || 0.01),
      desired_margin: Math.min(
        95,
        Math.max(1, Number(formState.desired_margin) || 25)
      ),
      monthly_units_sold: Math.max(
        0,
        Math.round(Number(formState.monthly_units_sold) || 0)
      ),
    };

    if (editingProduct) {
      await updateProduct(
        editingProduct.id,
        payload,
        'Edição de ficha técnica'
      );
    } else {
      await addProduct(payload);
    }
    setModalOpen(false);
  };

  const handleExportCsv = async () => {
    const allowed = await trackExport();
    if (!allowed) return;
    const header = [
      'SKU',
      'Produto',
      'Categoria',
      'Canal',
      'CMV (R$)',
      'Embalagem (R$)',
      'Mao de Obra (R$)',
      'Taxas (%)',
      'Taxa Fixa (R$)',
      'Imposto (%)',
      'Preco Atual (R$)',
      'Preco Ideal (R$)',
      'Lucro Liquido (R$)',
      'Margem Liquida (%)',
      'Vendas/Mes',
    ];

    const rows = filtered.map(({ product, metrics }) => [
      product.sku,
      `"${product.name.replace(/"/g, '""')}"`,
      `"${product.category.replace(/"/g, '""')}"`,
      `"${product.channel_name.replace(/"/g, '""')}"`,
      product.cmv.toFixed(2).replace('.', ','),
      product.packaging_cost.toFixed(2).replace('.', ','),
      product.labor_cost.toFixed(2).replace('.', ','),
      metrics.totalFeeRatePct.toFixed(2).replace('.', ','),
      product.fixed_fee.toFixed(2).replace('.', ','),
      product.tax_rate.toFixed(2).replace('.', ','),
      product.selling_price.toFixed(2).replace('.', ','),
      metrics.idealPrice !== null
        ? metrics.idealPrice.toFixed(2).replace('.', ',')
        : 'Inviavel',
      metrics.netProfit.toFixed(2).replace('.', ','),
      metrics.netMarginPct.toFixed(2).replace('.', ','),
      String(product.monthly_units_sold),
    ]);

    const csvContent =
      '\uFEFF' + [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'margemcerta-auditoria-produtos.csv';
    a.click();
    URL.revokeObjectURL(url);

    addToast({
      type: 'success',
      title: 'Relatório CSV exportado',
      description: `${filtered.length} produtos exportados em formato compatível com Excel.`,
    });
  };

  const handleDownloadCsvTemplate = () => {
    const sample = [
      'Produto;CMV;Embalagem;Preco Venda;Vendas Mes;Canal',
      'X-Bacon Artesanal;14,50;2,40;39,90;95;iFood Entrega',
      'Combo Executivo;19,00;3,20;49,90;60;Balcao',
      'Kit Tempero Gourmet;12,00;3,50;54,90;45;Mercado Livre',
    ].join('\n');
    const blob = new Blob(['\uFEFF' + sample], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo-importacao-margemcerta.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const { headers, rows } = parseCsvText(text);
    if (headers.length === 0) {
      addToast({ type: 'error', title: 'Arquivo vazio ou inválido' });
      return;
    }

    setCsvHeaders(headers);
    setCsvRows(rows);

    const findIdx = (patterns: string[]) =>
      headers.findIndex((h) =>
        patterns.some((p) => h.toLowerCase().includes(p))
      );

    setCsvMapping({
      name: Math.max(0, findIdx(['nome', 'produto', 'prato', 'item', 'descri'])),
      cmv: Math.max(0, findIdx(['cmv', 'custo', 'insumo'])),
      packaging: findIdx(['embalag', 'pack']),
      price: Math.max(0, findIdx(['preco', 'preço', 'venda', 'valor'])),
      units: findIdx(['qtd', 'unid', 'volume', 'mes', 'mês']),
      channel: findIdx(['canal', 'marketplace', 'plataforma']),
    });
  };

  // Row-by-row validation preview for CSV Import
  const csvValidation = useMemo(() => {
    const defaultCh = channels[0];
    const defaultTax = organization?.default_tax_rate ?? 6;

    const evaluated = csvRows.map((row, idx) => {
      const lineNumber = idx + 2;
      const name = csvMapping.name >= 0 ? (row[csvMapping.name] || '').trim() : '';
      const cmvParsed =
        csvMapping.cmv >= 0 ? parseStrictNumber(row[csvMapping.cmv]) : null;
      const priceParsed =
        csvMapping.price >= 0 ? parseStrictNumber(row[csvMapping.price]) : null;
      const packagingParsed =
        csvMapping.packaging >= 0
          ? parseStrictNumber(row[csvMapping.packaging])
          : 0;
      const unitsParsed =
        csvMapping.units >= 0 ? parseStrictNumber(row[csvMapping.units]) : 30;
      const rawChannel =
        csvMapping.channel >= 0 ? (row[csvMapping.channel] || '').trim() : '';

      const errors: string[] = [];
      if (!name) errors.push('Nome vazio');
      if (cmvParsed === null || cmvParsed < 0) errors.push('CMV inválido');
      if (priceParsed === null || priceParsed <= 0)
        errors.push('Preço deve ser > R$ 0');
      if (packagingParsed !== null && packagingParsed < 0)
        errors.push('Embalagem negativa');

      const matchedChannel =
        channels.find(
          (c) =>
            rawChannel &&
            c.name.toLowerCase().includes(rawChannel.toLowerCase())
        ) ?? defaultCh;

      const isValid = errors.length === 0;
      return {
        lineNumber,
        isValid,
        errors,
        name: name || '(sem nome)',
        cmv: cmvParsed ?? 0,
        price: priceParsed ?? 0,
        channelName: matchedChannel?.name ?? 'Balcão / WhatsApp',
        item: isValid
          ? {
              name,
              sku: `IMP-${Math.floor(100 + Math.random() * 900)}`,
              category: 'Importado CSV',
              cmv: cmvParsed!,
              packaging_cost: Math.max(0, packagingParsed ?? 0),
              labor_cost: 0,
              channel_id: matchedChannel?.id ?? null,
              channel_name: matchedChannel?.name ?? 'Balcão / WhatsApp',
              commission_rate: matchedChannel?.commission_rate ?? 0,
              payment_fee_rate: matchedChannel?.payment_fee_rate ?? 3.5,
              anticipation_fee_rate: matchedChannel?.anticipation_fee_rate ?? 0,
              fixed_fee: matchedChannel?.fixed_fee ?? 0,
              tax_rate: defaultTax,
              selling_price: priceParsed!,
              desired_margin: 25,
              monthly_units_sold: Math.max(0, Math.round(unitsParsed ?? 30)),
            }
          : null,
      };
    });

    const validRows = evaluated.filter((r) => r.isValid && r.item !== null);
    const invalidRows = evaluated.filter((r) => !r.isValid);
    return { evaluated, validRows, invalidRows };
  }, [csvRows, csvMapping, channels, organization?.default_tax_rate]);

  const handleConfirmCsvImport = async () => {
    const validItems = csvValidation.validRows
      .map((r) => r.item)
      .filter((i): i is NonNullable<typeof i> => i !== null);

    if (validItems.length === 0) {
      addToast({
        type: 'warning',
        title: 'Nenhuma linha válida encontrada no CSV',
        description: 'Corrija o mapeamento das colunas antes de importar.',
      });
      return;
    }

    await bulkImportProducts(validItems);
    setCsvModalOpen(false);
    setCsvHeaders([]);
    setCsvRows([]);
  };

  return (
    <AppShell>
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Catálogo & Auditoria de Produtos
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Ordene por margem/prejuízo, edite preços inline ou aplique o preço
            sugerido em lote com histórico automático.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHistory((s) => !s)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
              showHistory
                ? 'border-emerald-500 bg-emerald-500/10 text-emerald-500'
                : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#111113] dark:text-zinc-300 dark:hover:bg-zinc-900'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Histórico ({priceAdjustments.length})
          </button>
          <button
            type="button"
            disabled={batchCandidates.length === 0}
            onClick={handleBatchApplyIdealPrice}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-500 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-40 dark:text-emerald-400"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Aplicar Preço Sugerido em Lote ({batchCandidates.length})
          </button>
          <button
            type="button"
            onClick={() => setReconcileModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-600 transition hover:bg-amber-500 hover:text-zinc-950 dark:text-amber-400"
          >
            <Scale className="h-3.5 w-3.5" />
            Reconciliar Canal
          </button>
          <button
            type="button"
            onClick={() => setCsvModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#111113] dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            <Upload className="h-3.5 w-3.5" />
            Importar CSV
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-800 dark:bg-[#111113] dark:text-zinc-300 dark:hover:bg-zinc-900"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 shadow-sm shadow-emerald-500/20 hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            Novo Produto
          </button>
        </div>
      </div>

      {/* Price Adjustment History Panel */}
      {showHistory && (
        <div className="mb-5 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-500" />
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Histórico de Reajustes de Preço
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {priceAdjustments.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Nenhum reajuste registrado ainda. Clique em{' '}
              <strong>&ldquo;Aplicar Preço Sugerido em Lote&rdquo;</strong> ou
              edite um preço inline para auditar as alterações aqui.
            </p>
          ) : (
            <div className="max-h-56 overflow-y-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-[11px] uppercase tracking-wider text-zinc-500 dark:border-zinc-800">
                    <th className="py-2 pr-3">Data / Hora</th>
                    <th className="py-2 px-3">Produto</th>
                    <th className="py-2 px-3">Anterior → Novo</th>
                    <th className="py-2 px-3">Variação</th>
                    <th className="py-2 pl-3">Origem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                  {priceAdjustments.slice(0, 20).map((log) => {
                    const diffPct =
                      log.previous_price > 0
                        ? ((log.new_price - log.previous_price) /
                            log.previous_price) *
                          100
                        : 0;
                    return (
                      <tr key={log.id}>
                        <td className="py-2 pr-3 font-mono text-zinc-500">
                          {new Date(log.created_at).toLocaleString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-2 px-3 font-medium text-zinc-900 dark:text-zinc-100">
                          {log.product_name}
                        </td>
                        <td className="py-2 px-3 font-mono">
                          <span className="text-zinc-400 line-through">
                            {formatBRL(log.previous_price)}
                          </span>{' '}
                          →{' '}
                          <span className="font-semibold text-emerald-500">
                            {formatBRL(log.new_price)}
                          </span>
                        </td>
                        <td
                          className={`py-2 px-3 font-mono font-semibold ${
                            diffPct >= 0 ? 'text-emerald-500' : 'text-amber-500'
                          }`}
                        >
                          {diffPct >= 0 ? '+' : ''}
                          {formatPercent(diffPct)}
                        </td>
                        <td className="py-2 pl-3 text-zinc-500">
                          {log.reason}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Filters & Sorting Toolbar */}
      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 lg:flex-row lg:items-center dark:border-zinc-800 dark:bg-[#111113]">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Busca instantânea por nome, SKU, categoria ou canal..."
            className="w-full rounded-xl border border-zinc-300 bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/40 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-zinc-500">
            <Filter className="h-3.5 w-3.5" />
          </div>
          <select
            aria-label="Filtrar por canal"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <option value="all">Todos os Canais</option>
            {uniqueChannelNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por saúde da margem"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | MarginStatus)
            }
            className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <option value="all">Todas as Margens</option>
            <option value="healthy">Saudável (&gt; 20%)</option>
            <option value="warning">Atenção (10% a 20%)</option>
            <option value="danger">Perigo / Prejuízo (&lt; 10%)</option>
          </select>

          <div className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-950">
            <ArrowUpDown className="h-3.5 w-3.5 text-zinc-400" />
            <select
              aria-label="Ordenar produtos"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="bg-transparent text-xs font-medium text-zinc-700 outline-none dark:text-zinc-200"
            >
              <option value="margin_asc">Menor Margem (Vilões)</option>
              <option value="margin_desc">Maior Margem</option>
              <option value="loss_desc">Maior Prejuízo (R$)</option>
              <option value="price_desc">Maior Preço</option>
              <option value="name_asc">Nome (A–Z)</option>
            </select>
          </div>

          {(search || channelFilter !== 'all' || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setChannelFilter('all');
                setStatusFilter('all');
              }}
              className="rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Limpar
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white p-12 text-center dark:border-zinc-800 dark:bg-[#111113]">
          <Package className="h-8 w-8 text-zinc-400" />
          <h3 className="mt-3 text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Nenhum produto encontrado
          </h3>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Ajuste os filtros acima ou cadastre um novo produto no catálogo.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#111113]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
                  <th className="w-9 px-3 py-3">
                    <input
                      type="checkbox"
                      aria-label="Selecionar todos"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded accent-emerald-500"
                    />
                  </th>
                  <th className="px-3 py-3">Produto</th>
                  <th className="px-3 py-3">Canal</th>
                  <th className="px-3 py-3 whitespace-nowrap">Custo Unit.</th>
                  <th className="px-3 py-3 whitespace-nowrap">Preço Atual</th>
                  <th className="px-3 py-3 whitespace-nowrap">Sugerido</th>
                  <th className="px-3 py-3 whitespace-nowrap">Lucro Líq.</th>
                  <th className="px-3 py-3 whitespace-nowrap">Margem</th>
                  <th className="px-3 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                {filtered.map(({ product, metrics }) => {
                  const isEditing = editingPriceId === product.id;
                  const isSelected = selectedIds.has(product.id);
                  return (
                    <tr
                      key={product.id}
                      className={`transition-colors ${
                        isSelected
                          ? 'bg-emerald-500/5'
                          : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/40'
                      }`}
                    >
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Selecionar ${product.name}`}
                          checked={isSelected}
                          onChange={() => toggleSelectRow(product.id)}
                          className="h-4 w-4 rounded accent-emerald-500"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">
                          {product.name}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {product.sku || 'Sem SKU'} · {product.category} ·{' '}
                          {product.monthly_units_sold} un/mês
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-flex whitespace-nowrap rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                          {product.channel_name}
                        </span>
                        <p className="mt-0.5 whitespace-nowrap font-mono text-[11px] text-zinc-500">
                          {formatPercent(metrics.totalFeeRatePct)}
                          {product.fixed_fee > 0
                            ? ` + ${formatBRL(product.fixed_fee)}`
                            : ''}
                        </p>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap font-mono text-xs text-zinc-700 dark:text-zinc-300">
                        {formatBRL(metrics.totalUnitCost)}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {isEditing ? (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                inputMode="decimal"
                                autoFocus
                                value={inlinePriceValue}
                                onChange={(e) => {
                                  setInlinePriceValue(
                                    e.target.value.replace(/[^0-9.,]/g, '')
                                  );
                                  setInlineError(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    commitInlineEdit(product);
                                  } else if (e.key === 'Escape') {
                                    setEditingPriceId(null);
                                    setInlineError(null);
                                  }
                                }}
                                className={`w-24 rounded-lg border bg-white px-2 py-1 font-mono text-xs font-semibold text-zinc-900 outline-none dark:bg-zinc-950 dark:text-zinc-100 ${
                                  inlineError
                                    ? 'border-red-500'
                                    : 'border-emerald-500'
                                }`}
                              />
                              <button
                                type="button"
                                onClick={() => commitInlineEdit(product)}
                                className="rounded-lg bg-emerald-500 p-1 text-zinc-950 hover:bg-emerald-400"
                                title="Salvar preço"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPriceId(null);
                                  setInlineError(null);
                                }}
                                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800"
                                title="Cancelar"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            {inlineError && (
                              <p className="text-[10px] text-red-400">
                                {inlineError}
                              </p>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startInlineEdit(product)}
                            className="group inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-transparent px-2 py-1 font-mono text-sm font-semibold text-zinc-900 hover:border-zinc-300 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-zinc-100 dark:hover:border-zinc-700 dark:hover:bg-zinc-800"
                            title="Clique para editar preço rapidamente"
                          >
                            {formatBRL(product.selling_price)}
                            <Edit3 className="h-3 w-3 text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100" />
                          </button>
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {metrics.idealPrice !== null ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                              {formatBRL(metrics.idealPrice)}
                            </span>
                            {metrics.idealPrice > product.selling_price + 0.5 && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateProduct(
                                    product.id,
                                    {
                                      selling_price: Number(
                                        metrics.idealPrice!.toFixed(2)
                                      ),
                                    },
                                    'Aplicar Preço Sugerido'
                                  )
                                }
                                title={`Aplicar preço ideal para ${formatPercent(product.desired_margin)} de margem`}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-500 hover:bg-emerald-500/20"
                              >
                                <Sparkles className="h-2.5 w-2.5" />
                                Aplicar
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-red-500">Inviável</span>
                        )}
                      </td>
                      <td
                        className={`px-3 py-3 whitespace-nowrap font-mono text-sm font-semibold ${
                          metrics.netProfit >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-500'
                        }`}
                      >
                        {formatBRL(metrics.netProfit)}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <MarginBadge
                          marginPct={metrics.netMarginPct}
                          status={metrics.status}
                        />
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                            title="Editar ficha técnica"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteProduct(product.id)}
                            className="rounded-lg p-1.5 text-zinc-500 hover:bg-red-500/10 hover:text-red-500"
                            title="Excluir produto"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111113]">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                {editingProduct ? 'Editar Produto' : 'Novo Produto no Catálogo'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-zinc-500">
                    Nome do Produto *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.name}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, name: e.target.value }))
                    }
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">
                    SKU
                  </label>
                  <input
                    type="text"
                    value={formState.sku}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, sku: e.target.value }))
                    }
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-sm dark:border-zinc-800 dark:bg-zinc-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">
                    Categoria
                  </label>
                  <input
                    type="text"
                    value={formState.category}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, category: e.target.value }))
                    }
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">
                    Canal de Venda
                  </label>
                  <select
                    value={formState.channel_id}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        channel_id: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-950"
                  >
                    {channels.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.name} ({ch.commission_rate + ch.payment_fee_rate}%)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">
                    CMV (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formState.cmv}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        cmv: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-sm dark:border-zinc-800 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">
                    Embalagem (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formState.packaging_cost}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        packaging_cost: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-sm dark:border-zinc-800 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">
                    Mão de Obra (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formState.labor_cost}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        labor_cost: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-sm dark:border-zinc-800 dark:bg-zinc-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">
                    Preço Venda (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={formState.selling_price}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        selling_price: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-sm dark:border-zinc-800 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">
                    Imposto (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="99"
                    value={formState.tax_rate}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        tax_rate: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-sm dark:border-zinc-800 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">
                    Margem Alvo (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="90"
                    value={formState.desired_margin}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        desired_margin: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-sm dark:border-zinc-800 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500">
                    Vendas / Mês
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formState.monthly_units_sold}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        monthly_units_sold: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-sm dark:border-zinc-800 dark:bg-zinc-950"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
                >
                  {editingProduct ? 'Salvar Alterações' : 'Adicionar Produto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assisted CSV Import Modal with Row Validation */}
      {csvModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111113]">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-emerald-500" />
                <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                  Importação Assistida CSV / Excel
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCsvModalOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <span>
                Envie um arquivo <code>.csv</code> (vírgula ou ponto-e-vírgula).
                Validamos cada linha antes de salvar.
              </span>
              <button
                type="button"
                onClick={handleDownloadCsvTemplate}
                className="font-semibold text-emerald-500 hover:underline"
              >
                Baixar modelo CSV
              </button>
            </div>

            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvFileChange}
              className="mb-4 block w-full rounded-xl border border-dashed border-zinc-300 p-4 text-xs text-zinc-600 file:mr-4 file:rounded-lg file:border-0 file:bg-emerald-500 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-zinc-950 hover:file:bg-emerald-400 dark:border-zinc-700 dark:text-zinc-400"
            />

            {csvHeaders.length > 0 && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {(
                    [
                      { key: 'name', label: 'Nome do Produto *' },
                      { key: 'cmv', label: 'CMV / Custo (R$) *' },
                      { key: 'price', label: 'Preço de Venda (R$) *' },
                      { key: 'packaging', label: 'Embalagem (opcional)' },
                      { key: 'units', label: 'Vendas/mês (opcional)' },
                      { key: 'channel', label: 'Canal (opcional)' },
                    ] as const
                  ).map((field) => (
                    <div key={field.key}>
                      <label className="mb-1 block text-xs font-medium text-zinc-500">
                        {field.label}
                      </label>
                      <select
                        value={csvMapping[field.key]}
                        onChange={(e) =>
                          setCsvMapping((m) => ({
                            ...m,
                            [field.key]: Number(e.target.value),
                          }))
                        }
                        className="w-full rounded-xl border border-zinc-300 bg-white px-2.5 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                      >
                        <option value={-1}>— Ignorar —</option>
                        {csvHeaders.map((h, idx) => (
                          <option key={`${h}-${idx}`} value={idx}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                {/* Validation Summary Pills */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 font-semibold text-emerald-500">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {csvValidation.validRows.length} linhas válidas
                  </span>
                  {csvValidation.invalidRows.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/10 px-3 py-1 font-semibold text-red-400">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {csvValidation.invalidRows.length} inválidas (serão
                      ignoradas)
                    </span>
                  )}
                </div>

                {/* Row-by-row Preview Table */}
                <div className="max-h-56 overflow-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-900">
                      <tr className="border-b border-zinc-200 text-[10px] uppercase tracking-wider text-zinc-500 dark:border-zinc-800">
                        <th className="px-3 py-2">Linha</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Produto</th>
                        <th className="px-3 py-2">CMV</th>
                        <th className="px-3 py-2">Preço</th>
                        <th className="px-3 py-2">Canal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                      {csvValidation.evaluated.slice(0, 25).map((row) => (
                        <tr
                          key={row.lineNumber}
                          className={
                            row.isValid ? '' : 'bg-red-500/5 text-red-400'
                          }
                        >
                          <td className="px-3 py-2 font-mono">
                            #{row.lineNumber}
                          </td>
                          <td className="px-3 py-2">
                            {row.isValid ? (
                              <span className="text-emerald-500 font-medium">
                                OK
                              </span>
                            ) : (
                              <span className="font-medium text-red-400">
                                {row.errors.join(', ')}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 font-medium">{row.name}</td>
                          <td className="px-3 py-2 font-mono">
                            {formatBRL(row.cmv)}
                          </td>
                          <td className="px-3 py-2 font-mono">
                            {formatBRL(row.price)}
                          </td>
                          <td className="px-3 py-2">{row.channelName}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCsvModalOpen(false)}
                    className="rounded-xl border border-zinc-300 px-4 py-2 text-xs font-medium dark:border-zinc-800"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={csvValidation.validRows.length === 0}
                    onClick={handleConfirmCsvImport}
                    className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-40"
                  >
                    Importar {csvValidation.validRows.length} válidas
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      <ChannelReconcileModal
        open={reconcileModalOpen}
        onClose={() => setReconcileModalOpen(false)}
      />
    </AppShell>
  );
}

export default function ProdutosPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0A0A0B]">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
        </div>
      }
    >
      <ProdutosContent />
    </Suspense>
  );
}
