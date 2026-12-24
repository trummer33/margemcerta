'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { createPortal } from 'react-dom';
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
  MoreHorizontal,
  Package,
  Plus,
  Scale,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { PaidTrafficEditor, SemijewelryEditor, NicheCostEditor } from '@/components/CostEditors';
import { EMPTY_PERFUME, EMPTY_CLOTHING, calculateNicheCosts, normalizeNicheCost, parseNicheCostCsv, EXAMPLE_PERFUME, EXAMPLE_CLOTHING, type NicheCost } from '@/lib/niche-cost';
import { EMPTY_SEMIJEWELRY, JEWELRY_CHANNEL_PRESETS, calculateSemijewelryCosts, normalizeSemijewelry, type SemijewelryCost } from '@/lib/semijewelry';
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
import { DEMO_PRODUCTS } from '@/lib/demo-data';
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
  // CSV fields may contain the delimiter or escaped quotes in worksheet JSON.
  const splitLine = (line: string) => {
    const cells: string[]=[]; let quoted=false; let cell='';
    for(let i=0;i<line.length;i++){
      const char=line[i];
      if(char==='"') {
        if(quoted&&line[i+1]==='"'){cell+='"';i++;}
        else if(quoted||cell.trim()===''){quoted=!quoted;}
        else cell+=char;
      } else if(char===delimiter&&!quoted){cells.push(cell.trim());cell='';}
      else cell+=char;
    }
    cells.push(cell.trim());
    return cells;
  };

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
    bulkDeleteProducts,
    bulkImportProducts,
    trackExport,
    addToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | MarginStatus>('all');
  const [sortBy, setSortBy] = useState<SortKey>('margin_asc');
  const [showHistory, setShowHistory] = useState(false);
  const [showMetalQuote,setShowMetalQuote]=useState(false);
  const [metalType,setMetalType]=useState<'ouro'|'prata'|'rodio'|'outro'>('ouro');
  const [metalQuoteDraft,setMetalQuoteDraft]=useState('');
  const [applyingMetalQuote,setApplyingMetalQuote]=useState(false);
  useEffect(()=>{setShowMetalQuote(false);setMetalQuoteDraft('');},[organization?.id]);
  const newMetalQuote=metalQuoteDraft.trim()===''?null:Number(metalQuoteDraft.replace(',','.'));
  const metalQuoteRows=useMemo(()=>{
    if(newMetalQuote===null||!Number.isFinite(newMetalQuote)||newMetalQuote<=0||!organization) return [];
    return products.filter(p=>p.organization_id===organization.id).flatMap(p=>{
      const detail=normalizeSemijewelry(p.semijewelry_cost);
      if(!detail||detail.platingMode!=='formula'||detail.metal!==metalType) return [];
      const next={...detail,metalPricePerGram:newMetalQuote};
      const patch={cmv:calculateSemijewelryCosts(next,p.packaging_cost,p.labor_cost).cmv,semijewelry_cost:next};
      return [{product:p,patch,current:calculateProductMetrics(p,allocatedFixedCostPerUnit,totalMonthlyFixedCosts),
        projected:calculateProductMetrics({...p,...patch},allocatedFixedCostPerUnit,totalMonthlyFixedCosts)}];
    });
  },[newMetalQuote,metalType,organization,products,allocatedFixedCostPerUnit,totalMonthlyFixedCosts]);
  const applyMetalQuote=async()=>{
    if(!metalQuoteRows.length||applyingMetalQuote)return;
    setApplyingMetalQuote(true);
    try{
      const count=await bulkUpdateProducts(metalQuoteRows.map(({product,patch})=>({id:product.id,patch})), 'Atualização manual da cotação de metal');
      addToast({type:count===metalQuoteRows.length?'success':'warning',title:`Cotação atualizada em ${count} de ${metalQuoteRows.length} peças`,description:'Os preços de venda não foram alterados.'});
    }finally {setApplyingMetalQuote(false);}
  };
  const [reconcileModalOpen, setReconcileModalOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<React.CSSProperties>({});

  useEffect(() => {
    if (!openMenuId) return;
    const close = () => setOpenMenuId(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenuId]);

  // Selection for batch actions
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleteRequest, setDeleteRequest] = useState<{ids:string[];organizationId:string;name:string}|null>(null);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [deletingProducts, setDeletingProducts] = useState(false);
  useEffect(() => { setSelectedIds(new Set()); setDeleteRequest(null); setDeletePhrase(''); }, [organization?.id]);

  const openDeleteConfirmation = (ids: string[]) => {
    if (!organization || deletingProducts) return;
    const requested = new Set(ids);
    const matching = products.filter(p => p.organization_id === organization.id && requested.has(p.id)).map(p=>p.id);
    if (!matching.length) return;
    setDeletePhrase('');
    setDeleteRequest({ids:matching,organizationId:organization.id,name:organization.name});
  };

  const confirmDeleteProducts = async () => {
    if (!deleteRequest || organization?.id !== deleteRequest.organizationId || deletingProducts || (deleteRequest.ids.length > 1 && deletePhrase.trim().toUpperCase() !== 'EXCLUIR')) return;
    setDeletingProducts(true);
    try {
      const deleted = await bulkDeleteProducts(deleteRequest.ids);
      const done = new Set(deleted);
      setSelectedIds(prev => new Set([...prev].filter(id => !done.has(id))));
      setDeleteRequest(null);
      setDeletePhrase('');
    } finally { setDeletingProducts(false); }
  };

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
    paid_traffic_cost: 0,
    semijewelry_cost: null as SemijewelryCost | null,
    niche_cost: null as NicheCost | null,
    commission_rate: 0,
    payment_fee_rate: 3.5,
    anticipation_fee_rate: 0,
    fixed_fee: 0,
    channel_name: '',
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
    traffic: -1,
    commission: -1,
    rawPiece: -1,
    plating: -1,
    stones: -1,
    assembly: -1,
    loss: -1,
    niche: -1,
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
      paidTrafficCost: product.paid_traffic_cost ?? 0,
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
    const saved = await updateProduct(
      product.id,
      { selling_price: Number(parsed.toFixed(2)) },
      'Edição inline de preço'
    );

    if (!saved) { setEditingPriceId(product.id); return; }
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
      cmv: 0,
      packaging_cost: 0,
      labor_cost: 0,
      paid_traffic_cost: 0,
      semijewelry_cost: null,
      niche_cost: null,
      commission_rate: defaultCh?.commission_rate ?? 0,
      payment_fee_rate: defaultCh?.payment_fee_rate ?? 3.5,
      anticipation_fee_rate: defaultCh?.anticipation_fee_rate ?? 0,
      fixed_fee: defaultCh?.fixed_fee ?? 0,
      channel_name: defaultCh?.name ?? 'Balcão / WhatsApp',
      channel_id: defaultCh?.id || '',
      tax_rate: organization?.default_tax_rate ?? 6,
      selling_price: 0,
      desired_margin: 25,
      monthly_units_sold: 50,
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
      paid_traffic_cost: product.paid_traffic_cost ?? 0,
      semijewelry_cost: normalizeSemijewelry(product.semijewelry_cost),
      niche_cost: product.semijewelry_cost?null:normalizeNicheCost(product.niche_cost),
      commission_rate: product.commission_rate,
      payment_fee_rate: product.payment_fee_rate,
      anticipation_fee_rate: product.anticipation_fee_rate,
      fixed_fee: product.fixed_fee,
      channel_name: product.channel_name,
      channel_id: product.channel_id || JEWELRY_CHANNEL_PRESETS.find(c=>c.name===product.channel_name)?.id || '',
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

    const ch = channels.find((c) => c.id === formState.channel_id);
    const nicheResult=formState.niche_cost?calculateNicheCosts(formState.niche_cost,formState.packaging_cost,formState.labor_cost):null;
    if(nicheResult&&!nicheResult.valid){addToast({type:'warning',title:'Complete a ficha técnica',description:'Preencha os campos necessários para calcular os custos antes de salvar.'});return;}
    const effectiveCmv = formState.semijewelry_cost
      ? calculateSemijewelryCosts(formState.semijewelry_cost,formState.packaging_cost,formState.labor_cost).cmv
      : nicheResult?.cmv ?? Math.max(0, Number(formState.cmv) || 0);
    const boundedRate = (n:number)=>Math.min(99.99,Math.max(0,Number(n)||0));
    const payload = {
      name: formState.name.trim(),
      sku: formState.sku.trim(),
      category: formState.category.trim() || 'Geral',
      cmv: effectiveCmv,
      ...((formState.semijewelry_cost || editingProduct?.semijewelry_cost) ? {semijewelry_cost:formState.semijewelry_cost} : {}),
      ...((formState.niche_cost || editingProduct?.niche_cost) ? {niche_cost:formState.niche_cost} : {}),
      ...((formState.paid_traffic_cost > 0 || (editingProduct?.paid_traffic_cost ?? 0)>0) ? {paid_traffic_cost:Math.max(0,formState.paid_traffic_cost)} : {}),
      packaging_cost: Math.max(0, Number(formState.packaging_cost) || 0),
      labor_cost: Math.max(0, Number(formState.labor_cost) || 0),
      channel_id: ch?.id ?? null,
      channel_name: formState.channel_name || 'Balcão / WhatsApp',
      commission_rate: boundedRate(formState.commission_rate),
      payment_fee_rate: boundedRate(formState.payment_fee_rate),
      anticipation_fee_rate: boundedRate(formState.anticipation_fee_rate),
      fixed_fee: Math.max(0,Number(formState.fixed_fee)||0),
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

    if (payload.commission_rate+payload.payment_fee_rate+payload.anticipation_fee_rate+payload.tax_rate>=100) {
      addToast({type:'error',title:'Taxas inválidas',description:'Comissão, taxas e impostos precisam somar menos de 100%.'});return;
    }
    if (editingProduct) {
      const saved = await updateProduct(
        editingProduct.id,
        payload,
        'Edição de ficha técnica'
      );
      if (!saved) return;
    } else {
      if (!(await addProduct(payload))) return;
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
      'Trafego pago por unidade (R$)',
      'Comissao (%)',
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
      (product.paid_traffic_cost??0).toFixed(4).replace('.',','),
      product.commission_rate.toFixed(2).replace('.',','),
    ]);

    const csvContent =
      '\uFEFF' + [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'margenvo-auditoria-produtos.csv';
    a.click();
    URL.revokeObjectURL(url);

    addToast({
      type: 'success',
      title: 'Relatório CSV exportado',
      description: `${filtered.length} produtos exportados em formato compatível com Excel.`,
    });
  };

  const handleDownloadCsvTemplate = () => {
    const quoteFicha=(n:NicheCost)=>'"'+JSON.stringify(n).replace(/"/g,'""')+'"';
    const sample = [
      'Produto;CMV;Embalagem;Preco Venda;Vendas Mes;Canal;Trafego pago por unidade;Comissao;Bruto;Banho;Pedras;Montagem;Perdas;Ficha especializada',
      'Filtro de óleo (exemplo);20,00;1,50;49,90;30;Balcao;0;;;;;;;',
      'Camiseta básica (exemplo);;2,00;95,00;60;Balcao;2,00;;;;;12;;'+quoteFicha(EXAMPLE_CLOTHING),
      'Perfume 50 ml (exemplo);;4,00;35,00;45;Balcao;0;;;;;2;;'+quoteFicha(EXAMPLE_PERFUME),
      'Peça de semijoia (exemplo);;2,00;65,00;10;Revendedora;0;30;4;16;0;3;4;',
    ].join('\n');
    const blob = new Blob(['\uFEFF' + sample], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo-importacao-margenvo.csv';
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
      cmv: findIdx(['cmv', 'custo total', 'insumo', 'custo']),
      packaging: findIdx(['embalag', 'pack']),
      price: Math.max(0, findIdx(['preco', 'preço', 'venda', 'valor'])),
      units: findIdx(['qtd', 'unid', 'volume', 'mes', 'mês']),
      channel: findIdx(['canal', 'marketplace', 'plataforma']),
      traffic:findIdx(['trafego','tráfego','cac','anuncio','anúncio']),
      commission:findIdx(['comissao','comissão']),
      rawPiece:findIdx(['bruto','bruta']),
      plating:findIdx(['banho']),
      stones:findIdx(['pedras']),
      assembly:findIdx(['montagem','mao de obra','mão de obra']),
      loss:findIdx(['perda']),
      niche:findIdx(['ficha especializada','ficha_especializada']),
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
      const detailMode = csvMapping.rawPiece>=0 && !!row[csvMapping.rawPiece]?.trim();
      const rawNiche=csvMapping.niche>=0?(row[csvMapping.niche]||'').trim():'';
      const nicheCost=rawNiche?parseNicheCostCsv(rawNiche):null;
      const rawPiece = csvMapping.rawPiece>=0?parseStrictNumber(row[csvMapping.rawPiece]):null;
      const plating = csvMapping.plating>=0?parseStrictNumber(row[csvMapping.plating]):null;
      const stones = csvMapping.stones>=0?parseStrictNumber(row[csvMapping.stones]):null;
      const assembly = csvMapping.assembly>=0?parseStrictNumber(row[csvMapping.assembly]):null;
      const loss = csvMapping.loss>=0?parseStrictNumber(row[csvMapping.loss]):null;
      const priceParsed =
        csvMapping.price >= 0 ? parseStrictNumber(row[csvMapping.price]) : null;
      const packagingParsed =
        csvMapping.packaging >= 0
          ? parseStrictNumber(row[csvMapping.packaging])
          : 0;
      const unitsParsed =
        csvMapping.units >= 0 ? parseStrictNumber(row[csvMapping.units]) : 30;
      const trafficParsed = csvMapping.traffic >=0 ? parseStrictNumber(row[csvMapping.traffic]) : 0;
      const commissionParsed = csvMapping.commission>=0 ? parseStrictNumber(row[csvMapping.commission]) : null;
      const rawChannel =
        csvMapping.channel >= 0 ? (row[csvMapping.channel] || '').trim() : '';

      const errors: string[] = [];
      if (!name) errors.push('Nome vazio');
      if (trafficParsed!==null && trafficParsed<0) errors.push('Tráfego negativo');
      if (csvMapping.traffic>=0 && row[csvMapping.traffic]?.trim() && trafficParsed===null) errors.push('Tráfego inválido');
      if (commissionParsed!==null && (commissionParsed<0||commissionParsed>=100)) errors.push('Comissão inválida');
      if (csvMapping.commission>=0 && row[csvMapping.commission]?.trim() && commissionParsed===null) errors.push('Comissão inválida');
      if(rawNiche&&!nicheCost)errors.push('Ficha especializada inválida');
      if(rawNiche&&detailMode)errors.push('Use apenas um tipo de ficha por produto');
      if (!detailMode && !rawNiche && (cmvParsed === null || cmvParsed < 0)) errors.push('CMV inválido');
      if (rawNiche&&csvMapping.assembly>=0&&row[csvMapping.assembly]?.trim()&&(assembly===null||assembly<0))errors.push('Mão de obra inválida');
      if(detailMode){
        if(rawPiece===null||rawPiece<0||plating===null||plating<0) errors.push('Bruto e banho precisam ser informados');
        for(const [idx,value,label] of [[csvMapping.stones,stones,'Pedras'],[csvMapping.assembly,assembly,'Montagem'],[csvMapping.loss,loss,'Perdas']] as const){
          if(idx>=0&&row[idx]?.trim()&&(value===null||value<0))errors.push(label+' inválida');
        }
        if(loss!==null&&loss>100)errors.push('Perdas acima de 100%');
      }
      const semijewelryCost:SemijewelryCost|null=detailMode?{...EMPTY_SEMIJEWELRY,rawPiece:rawPiece??0,quotedPlatingCost:plating??0,stonesCost:stones??0,lossRate:loss??0}:null;
      const effectiveCmv=semijewelryCost?calculateSemijewelryCosts(semijewelryCost,packagingParsed??0,assembly??0).cmv:nicheCost?calculateNicheCosts(nicheCost,packagingParsed??0,assembly??0).cmv:cmvParsed??0;
      if (priceParsed === null || priceParsed <= 0)
        errors.push('Preço deve ser > R$ 0');
      if (packagingParsed !== null && packagingParsed < 0)
        errors.push('Embalagem negativa');

      const matchedChannel =
        channels.find(
          (c) =>
            rawChannel &&
            c.name.toLowerCase().includes(rawChannel.toLowerCase())
        ) ?? JEWELRY_CHANNEL_PRESETS.find(c=>rawChannel&&c.name.toLowerCase().includes(rawChannel.toLowerCase())) ?? defaultCh;

      if ((commissionParsed??matchedChannel?.commission_rate??0)+(matchedChannel?.payment_fee_rate??3.5)+(matchedChannel?.anticipation_fee_rate??0)+defaultTax>=100) errors.push('Taxas e imposto somam 100% ou mais');
      const isValid = errors.length === 0;
      return {
        lineNumber,
        isValid,
        errors,
        name: name || '(sem nome)',
        cmv: effectiveCmv,
        price: priceParsed ?? 0,
        channelName: matchedChannel?.name ?? 'Balcão / WhatsApp',
        item: isValid
          ? {
              name,
              sku: `IMP-${Math.floor(100 + Math.random() * 900)}`,
              category: detailMode?'Semijoias':nicheCost?.kind==='perfumaria'?'Perfumaria':nicheCost?.kind==='confeccao'?'Moda e vestuário':'Importado CSV',
              cmv: effectiveCmv,
              ...(semijewelryCost?{semijewelry_cost:semijewelryCost}:{}),
              ...(nicheCost?{niche_cost:nicheCost}:{}),
              packaging_cost: Math.max(0, packagingParsed ?? 0),
              labor_cost: detailMode||nicheCost?Math.max(0,assembly??0):0,
              channel_id: channels.some(c=>c.id===matchedChannel?.id)?matchedChannel?.id??null:null,
              channel_name: matchedChannel?.name ?? 'Balcão / WhatsApp',
              commission_rate: commissionParsed ?? matchedChannel?.commission_rate ?? 0,
              ...((trafficParsed??0)>0?{paid_traffic_cost:trafficParsed!}:{}),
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
      {/* Clean Header */}
      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
            Produtos
          </h1>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            Clique no preço para editar inline ou aplique reajustes em lote.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={()=>setShowMetalQuote(s=>!s)} className="btn-apple-secondary px-3 py-2 text-xs">Reajuste de cotação</button>
          <button
            type="button"
            onClick={() => setShowHistory((s) => !s)}
            className={`btn-apple-secondary px-3 py-2 text-xs ${
              showHistory
                ? 'ring-1 ring-[#087E73]/40 dark:ring-[#5EEAD4]/45'
                : ''
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Histórico ({priceAdjustments.length})
          </button>
          <button
            type="button"
            onClick={() => setReconcileModalOpen(true)}
            className="btn-apple-secondary px-3 py-2 text-xs"
          >
            <Scale className="h-3.5 w-3.5 text-zinc-500" />
            Reconciliar
          </button>
          <button
            type="button"
            onClick={() => setCsvModalOpen(true)}
            className="btn-apple-secondary px-3 py-2 text-xs"
          >
            <Upload className="h-3.5 w-3.5 text-zinc-500" />
            Importar CSV
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="btn-apple-secondary px-3 py-2 text-xs"
          >
            <Download className="h-3.5 w-3.5 text-zinc-500" />
            Exportar
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="btn-apple-primary px-4 py-2 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Novo produto
          </button>
        </div>
      </div>

      {showMetalQuote && <section className="glass-panel mb-6 p-5 space-y-3">
        <h2 className="text-sm font-semibold">Impacto de nova cotação nas semijoias</h2>
        <p className="text-xs text-zinc-500">Selecione um metal e informe a cotação por grama. Só peças com ficha por fórmula desse metal entram no cenário; não alteramos preços de venda.</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs">Metal<select value={metalType} aria-label="Metal para reajuste" onChange={e=>setMetalType(e.target.value as typeof metalType)} className="glass-input mt-1 w-full px-3 py-2 text-sm"><option value="ouro">Ouro</option><option value="prata">Prata</option><option value="rodio">Ródio</option><option value="outro">Outro</option></select></label>
          <label className="text-xs">Nova cotação (R$/g)<input value={metalQuoteDraft} onChange={e=>setMetalQuoteDraft(e.target.value)} inputMode="decimal" placeholder="Ex.: 770,00" className="glass-input mt-1 w-full px-3 py-2 text-sm"/></label>
        </div>
        {metalQuoteRows.length>0?<><p className="text-xs"><strong>{metalQuoteRows.filter(r=>r.projected.netMarginPct+1e-8<r.product.desired_margin).length}</strong> de {metalQuoteRows.length} peças abaixo da margem desejada na nova cotação.</p>
          <div className="overflow-x-auto"><table className="w-full min-w-[480px] text-left text-xs"><thead><tr className="border-b border-black/10 dark:border-white/10"><th className="p-2">Peça</th><th className="p-2">Margem atual</th><th className="p-2">Nova margem</th><th className="p-2">Preço ideal</th></tr></thead><tbody>{metalQuoteRows.map(r=><tr key={r.product.id} className="border-b border-black/5 dark:border-white/5"><td className="p-2">{r.product.name}</td><td className="p-2">{formatPercent(r.current.netMarginPct)}</td><td className={'p-2 font-semibold '+(r.projected.netMarginPct+1e-8<r.product.desired_margin?'text-red-600 dark:text-red-400':'text-emerald-600 dark:text-emerald-400')}>{formatPercent(r.projected.netMarginPct)}</td><td className="p-2">{r.projected.idealPrice===null?'Inviável':formatBRL(r.projected.idealPrice)}</td></tr>)}</tbody></table></div>
          <button type="button" disabled={applyingMetalQuote} onClick={applyMetalQuote} className="btn-apple-primary px-4 py-2 text-xs">{applyingMetalQuote?'Atualizando...':`Aplicar cotação ao custo de ${metalQuoteRows.length} peças`}</button>
          </>:<p className="text-xs text-zinc-500">Informe uma cotação positiva. Peças sem ficha detalhada ou com banho terceirizado não serão alteradas.</p>}
      </section>}
      {/* Price Adjustment History Panel */}
      {showHistory && (
        <div className="glass-panel mb-6 p-6">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-zinc-500" />
              <h2 className="text-sm font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                Histórico de reajustes
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="rounded-lg p-1 text-zinc-500 transition hover:bg-black/[0.06] dark:text-zinc-400 dark:hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {priceAdjustments.length === 0 ? (
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Nenhum reajuste registrado ainda.
            </p>
          ) : (
            <div className="max-h-56 overflow-y-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead>
                  <tr className="border-b border-black/[0.06] text-[11px] text-zinc-500 dark:border-white/[0.08]">
                    <th className="py-2 pr-3 font-medium">Data</th>
                    <th className="py-2 px-3 font-medium">Produto</th>
                    <th className="py-2 px-3 font-medium">Anterior → Novo</th>
                    <th className="py-2 px-3 font-medium">Variação</th>
                    <th className="py-2 pl-3 font-medium">Origem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                  {priceAdjustments.slice(0, 20).map((log) => {
                    const diffPct =
                      log.previous_price > 0
                        ? ((log.new_price - log.previous_price) /
                            log.previous_price) *
                          100
                        : 0;
                    return (
                      <tr key={log.id}>
                        <td className="py-2.5 pr-3 font-mono tabular-nums text-zinc-500">
                          {new Date(log.created_at).toLocaleString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {log.product_name}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums">
                          <span className="text-zinc-500 line-through">
                            {formatBRL(log.previous_price)}
                          </span>{' '}
                          →{' '}
                          <span className="font-medium text-[#16A34A] dark:text-[#30D158]">
                            {formatBRL(log.new_price)}
                          </span>
                        </td>
                        <td
                          className={`py-2.5 px-3 font-mono font-medium tabular-nums ${
                            diffPct >= 0
                              ? 'text-[#16A34A] dark:text-[#30D158]'
                              : 'text-[#D97706] dark:text-[#FFD60A]'
                          }`}
                        >
                          {diffPct >= 0 ? '+' : ''}
                          {formatPercent(diffPct)}
                        </td>
                        <td className="py-2.5 pl-3 text-zinc-600 dark:text-zinc-400">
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

      {/* Clean Filter & Batch Bar */}
      <div className="glass-panel mb-6 flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar produto, SKU ou canal..."
            className="glass-input w-full py-2 pl-9 pr-3 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Filter className="hidden h-3.5 w-3.5 text-zinc-500 sm:block" />
          <select
            aria-label="Filtrar por canal"
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="glass-input px-3 py-2 text-xs font-medium"
          >
            <option value="all">Todos os canais</option>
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
            className="glass-input px-3 py-2 text-xs font-medium"
          >
            <option value="all">Todas as margens</option>
            <option value="healthy">Saudável (&gt; 20%)</option>
            <option value="warning">Atenção (10%–20%)</option>
            <option value="danger">Risco / Prejuízo (&lt; 10%)</option>
          </select>

          <div className="glass-input inline-flex items-center gap-1.5 px-2.5 py-2">
            <ArrowUpDown className="h-3.5 w-3.5 text-zinc-500" />
            <select
              aria-label="Ordenar produtos"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="bg-transparent text-xs font-medium text-[#1D1D1F] outline-none dark:text-[#F5F5F7]"
            >
              <option value="margin_asc">Menor margem</option>
              <option value="margin_desc">Maior margem</option>
              <option value="loss_desc">Maior prejuízo</option>
              <option value="price_desc">Maior preço</option>
              <option value="name_asc">Nome (A–Z)</option>
            </select>
          </div>

          {batchCandidates.length > 0 && (
            <button
              type="button"
              onClick={handleBatchApplyIdealPrice}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#087E73]/30 bg-[#087E73]/10 px-3 py-2 text-xs font-medium text-[#087E73] transition hover:bg-[#087E73] hover:text-white dark:border-[#5EEAD4]/35 dark:bg-[#087E73]/15 dark:text-[#5EEAD4] dark:hover:bg-[#087E73] dark:hover:text-white"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Aplicar sugerido ({batchCandidates.length})
            </button>
          )}
        </div>
      </div>

      {products.length > 0 && <div className="glass-panel mb-4 flex flex-wrap items-center gap-2 p-3">
        <span className="mr-auto text-sm font-medium">{selectedIds.size} selecionado(s)</span>
        <button type="button" onClick={()=>setSelectedIds(new Set(filtered.map(({product})=>product.id)))} className="btn-apple-secondary min-h-11 px-3 py-2 text-sm">Selecionar exibidos ({filtered.length})</button>
        <button type="button" onClick={()=>setSelectedIds(new Set(products.map(p=>p.id)))} className="btn-apple-secondary min-h-11 px-3 py-2 text-sm">Selecionar catálogo ({products.length})</button>
        {selectedIds.size>0 && <>
          <button type="button" onClick={()=>setSelectedIds(new Set())} className="btn-apple-secondary min-h-11 px-3 py-2 text-sm">Limpar seleção</button>
          <button type="button" disabled={deletingProducts} onClick={()=>openDeleteConfirmation([...selectedIds])} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-500/20 disabled:opacity-50 dark:text-red-300"><Trash2 className="h-4 w-4"/>Excluir selecionados ({selectedIds.size})</button>
        </>}
      </div>}

      {deleteRequest && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-labelledby="delete-products-title">
        <div className="w-full max-w-md rounded-2xl border border-zinc-300 bg-white p-6 text-zinc-900 shadow-xl dark:border-zinc-700 dark:bg-zinc-900 dark:text-white">
          <h2 id="delete-products-title" className="text-xl font-bold text-red-700 dark:text-red-300">Excluir {deleteRequest.ids.length} {deleteRequest.ids.length===1?'produto':'produtos'}?</h2>
          <p className="mt-3 text-sm leading-relaxed">Empresa: <strong>{deleteRequest.name}</strong>. A exclusão é permanente e afeta apenas os produtos selecionados neste catálogo.</p>
          {deleteRequest.ids.length > 1 && <label className="mt-4 block text-sm font-semibold">Digite EXCLUIR para confirmar<input value={deletePhrase} onChange={e=>setDeletePhrase(e.target.value)} disabled={deletingProducts} autoComplete="off" className="glass-input mt-2 w-full p-3 text-base"/></label>}
          <div className="mt-6 flex flex-wrap justify-end gap-2"><button type="button" disabled={deletingProducts} onClick={()=>setDeleteRequest(null)} className="btn-apple-secondary min-h-11 px-4 py-2 text-sm">Cancelar</button><button type="button" disabled={deletingProducts || (deleteRequest.ids.length>1 && deletePhrase.trim().toUpperCase()!=='EXCLUIR')} onClick={confirmDeleteProducts} className="min-h-11 rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{deletingProducts?'Excluindo...':'Excluir definitivamente'}</button></div>
        </div>
      </div>}

      {/* Airy Table with Fewer Columns & Row Action Menu */}
      {filtered.length === 0 ? (
        <div className="glass-panel flex flex-col items-center justify-center p-10 text-center sm:p-12">
          <Package className="h-8 w-8 text-zinc-500" />
          <h3 className="mt-3 text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            {products.length === 0
              ? 'Seu catálogo ainda está vazio'
              : 'Nenhum produto encontrado'}
          </h3>
          <p className="mt-1 max-w-sm text-xs text-zinc-600 dark:text-zinc-400">
            {products.length === 0
              ? 'Cadastre seu primeiro produto ou carregue 5 exemplos realistas para visualizar margens e recomendações imediatamente.'
              : 'Ajuste os filtros ou cadastre um novo produto.'}
          </p>
          {products.length === 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={openCreateModal}
                className="btn-apple-primary rounded-full px-4 py-2 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Cadastrar 1.º produto
              </button>
              <button
                type="button"
                onClick={() => {
                  const samples = DEMO_PRODUCTS.slice(0, 5).map((item) => ({
                    name: item.name,
                    sku: item.sku,
                    category: item.category,
                    cmv: item.cmv,
                    packaging_cost: item.packaging_cost,
                    labor_cost: item.labor_cost,
                    channel_id: null,
                    channel_name: item.channel_name,
                    commission_rate: item.commission_rate,
                    payment_fee_rate: item.payment_fee_rate,
                    anticipation_fee_rate: item.anticipation_fee_rate,
                    fixed_fee: item.fixed_fee,
                    tax_rate:
                      organization?.default_tax_rate ?? item.tax_rate,
                    selling_price: item.selling_price,
                    desired_margin: item.desired_margin,
                    monthly_units_sold: item.monthly_units_sold,
                  }));
                  bulkImportProducts(samples);
                }}
                className="btn-apple-secondary rounded-full px-4 py-2 text-xs"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#087E73] dark:text-[#5EEAD4]" />
                Carregar 5 produtos de exemplo
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="glass-panel">
          <div className="sm:overflow-x-auto">
            <table className="table-cards w-full text-left text-sm sm:min-w-[680px]">
              <thead>
                <tr className="border-b border-black/[0.06] text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:border-white/[0.08] dark:text-zinc-400">
                  <th className="w-10 px-4 py-3.5">
                    <input
                      type="checkbox"
                      aria-label="Selecionar todos"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded accent-[#087E73] dark:accent-[#5EEAD4]"
                    />
                  </th>
                  <th className="px-4 py-3.5">Produto</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">Preço atual</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">Sugerido</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">
                    Lucro & margem
                  </th>
                  <th className="w-14 px-4 py-3.5 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {filtered.map(({ product, metrics }) => {
                  const isEditing = editingPriceId === product.id;
                  const isSelected = selectedIds.has(product.id);
                  const menuOpen = openMenuId === product.id;

                  return (
                    <tr
                      key={product.id}
                      className={`transition-colors ${
                        isSelected
                          ? 'bg-[#087E73]/[0.06] dark:bg-[#087E73]/[0.1]'
                          : 'hover:bg-white/40 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <td data-cell="select" className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          aria-label={`Selecionar ${product.name}`}
                          checked={isSelected}
                          onChange={() => toggleSelectRow(product.id)}
                          className="h-4 w-4 rounded accent-[#087E73] dark:accent-[#5EEAD4]"
                        />
                      </td>
                      <td data-cell="main" className="px-4 py-3.5">
                        <p className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {product.name}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                          {product.channel_name} · Custo{' '}
                          <span className="font-mono tabular-nums">
                            {formatBRL(metrics.totalUnitCost)}
                          </span>{' '}
                          · {product.monthly_units_sold} un/mês
                        </p>
                      </td>
                      <td data-label="Preço atual" className="px-4 py-3.5 whitespace-nowrap">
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
                                className={`glass-input w-24 px-2.5 py-1 font-mono text-xs font-medium tabular-nums ${
                                  inlineError
                                    ? 'border-[#DC2626] dark:border-[#FF453A]'
                                    : 'border-[#087E73] dark:border-[#5EEAD4]'
                                }`}
                              />
                              <button
                                type="button"
                                onClick={() => commitInlineEdit(product)}
                                className="rounded-lg bg-[#087E73] p-1 text-white transition hover:bg-[#066B62] dark:bg-[#087E73]"
                                title="Salvar"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPriceId(null);
                                  setInlineError(null);
                                }}
                                className="rounded-lg p-1 text-zinc-500 transition hover:bg-black/[0.06] dark:text-zinc-400 dark:hover:bg-white/10"
                                title="Cancelar"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            {inlineError && (
                              <p className="text-[10px] text-[#DC2626] dark:text-[#FF453A]">
                                {inlineError}
                              </p>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startInlineEdit(product)}
                            className="group inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-mono text-sm font-medium tabular-nums text-[#1D1D1F] transition hover:bg-black/[0.05] dark:text-[#F5F5F7] dark:hover:bg-white/[0.08]"
                            title="Clique para editar preço"
                          >
                            {formatBRL(product.selling_price)}
                            <Edit3 className="h-3 w-3 text-zinc-500 opacity-0 transition-opacity group-hover:opacity-100" />
                          </button>
                        )}
                      </td>
                      <td data-label="Sugerido" className="px-4 py-3.5 whitespace-nowrap font-mono text-xs font-medium tabular-nums text-zinc-600 dark:text-zinc-300">
                        {metrics.idealPrice !== null
                          ? formatBRL(metrics.idealPrice)
                          : 'Inviável'}
                      </td>
                      <td data-label="Lucro & margem" className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`font-mono text-sm font-medium tabular-nums ${
                              metrics.netProfit >= 0
                                ? 'text-[#16A34A] dark:text-[#30D158]'
                                : 'text-[#DC2626] dark:text-[#FF453A]'
                            }`}
                          >
                            {formatBRL(metrics.netProfit)}
                          </span>
                          <MarginBadge
                            marginPct={metrics.netMarginPct}
                            status={metrics.status}
                          />
                        </div>
                      </td>
                      <td data-cell="actions" className="relative px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(event) => {
                            if (menuOpen) {
                              setOpenMenuId(null);
                              return;
                            }
                            const rect = event.currentTarget.getBoundingClientRect();
                            const below = window.innerHeight - rect.bottom;
                            const above = rect.top;
                            const openBelow = below >= 130 || below >= above;
                            setMenuPosition({
                              left: Math.max(8, Math.min(rect.right - 176, window.innerWidth - 184)),
                              ...(openBelow ? { top: rect.bottom + 4 } : { bottom: window.innerHeight - rect.top + 4 }),
                              maxHeight: Math.max(48, (openBelow ? below : above) - 12),
                            });
                            setOpenMenuId(product.id);
                          }}
                          aria-expanded={menuOpen}
                          aria-label={`Ações para ${product.name}`}
                          className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-black/[0.06] hover:text-[#1D1D1F] dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-[#F5F5F7]"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>

                        {menuOpen && createPortal(
                          <>
                          <div className="fixed inset-0 z-40" onClick={() => setOpenMenuId(null)} aria-hidden="true" />
                          <div className="glass-panel fixed z-50 w-44 overflow-y-auto p-1 text-left" style={menuPosition}>
                            {metrics.idealPrice !== null &&
                              metrics.idealPrice >
                                product.selling_price + 0.5 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    updateProduct(
                                      product.id,
                                      {
                                        selling_price: Number(
                                          metrics.idealPrice!.toFixed(2)
                                        ),
                                      },
                                      'Aplicar Preço Sugerido'
                                    );
                                  }}
                                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#087E73] transition hover:bg-black/[0.05] dark:text-[#5EEAD4] dark:hover:bg-white/[0.08]"
                                >
                                  <Sparkles className="h-3.5 w-3.5" />
                                  Aplicar sugerido
                                </button>
                              )}
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                openEditModal(product);
                              }}
                              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#1D1D1F] transition hover:bg-black/[0.05] dark:text-[#F5F5F7] dark:hover:bg-white/[0.08]"
                            >
                              <Edit3 className="h-3.5 w-3.5 text-zinc-500" />
                              Editar ficha
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                openDeleteConfirmation([product.id]);
                              }}
                              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#DC2626] transition hover:bg-[#DC2626]/10 dark:text-[#FF453A] dark:hover:bg-[#FF453A]/15"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Excluir
                            </button>
                          </div>
                          </>,
                          document.body
                        )}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md">
          <div className="glass-panel max-h-[90vh] w-full max-w-xl overflow-y-auto p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                {editingProduct ? 'Editar Produto' : 'Novo Produto no Catálogo'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl p-1.5 text-zinc-500 transition hover:bg-black/[0.06] dark:text-zinc-400 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Nome do Produto *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.name}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, name: e.target.value }))
                    }
                    className="glass-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    SKU
                  </label>
                  <input
                    type="text"
                    value={formState.sku}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, sku: e.target.value }))
                    }
                    className="glass-input w-full px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Categoria
                  </label>
                  <input
                    type="text"
                    value={formState.category}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, category: e.target.value }))
                    }
                    className="glass-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Canal de Venda
                  </label>
                  <select
                    value={formState.channel_id}
                    onChange={(e)=>{
                      const id=e.target.value;
                      const ch=channels.find(c=>c.id===id)??JEWELRY_CHANNEL_PRESETS.find(c=>c.id===id);
                      setFormState(s=>ch?{...s,channel_id:id,channel_name:ch.name,commission_rate:ch.commission_rate,payment_fee_rate:ch.payment_fee_rate,anticipation_fee_rate:ch.anticipation_fee_rate,fixed_fee:ch.fixed_fee}:{...s,channel_id:''});
                    }}
                    className="glass-input w-full px-3 py-2 text-sm"
                  >
                    <option value="">{formState.channel_name || 'Canal personalizado'}</option>
                    <optgroup label="Canais cadastrados">{channels.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.name} ({ch.commission_rate + ch.payment_fee_rate}%)
                      </option>
                    ))}</optgroup>
                    <optgroup label="Presets ilustrativos">{JEWELRY_CHANNEL_PRESETS.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button type="button" className={!formState.semijewelry_cost&&!formState.niche_cost?'btn-apple-primary px-3 py-2 text-xs':'btn-apple-secondary px-3 py-2 text-xs'} onClick={()=>setFormState(s=>({...s,cmv:s.semijewelry_cost?calculateSemijewelryCosts(s.semijewelry_cost,s.packaging_cost,s.labor_cost).cmv:s.niche_cost?calculateNicheCosts(s.niche_cost,s.packaging_cost,s.labor_cost).cmv:s.cmv,semijewelry_cost:null,niche_cost:null}))}>Custo geral</button>
                <button type="button" className={formState.semijewelry_cost?'btn-apple-primary px-3 py-2 text-xs':'btn-apple-secondary px-3 py-2 text-xs'} onClick={()=>setFormState(s=>({...s,category:'Semijoias',semijewelry_cost:s.semijewelry_cost??{...EMPTY_SEMIJEWELRY},niche_cost:null}))}>Semijoias</button>
                <button type="button" className={formState.niche_cost?.kind==='perfumaria'?'btn-apple-primary px-3 py-2 text-xs':'btn-apple-secondary px-3 py-2 text-xs'} onClick={()=>setFormState(s=>({...s,category:'Perfumaria',semijewelry_cost:null,niche_cost:s.niche_cost?.kind==='perfumaria'?s.niche_cost:{...EMPTY_PERFUME}}))}>Perfumaria</button>
                <button type="button" className={formState.niche_cost?.kind==='confeccao'?'btn-apple-primary px-3 py-2 text-xs':'btn-apple-secondary px-3 py-2 text-xs'} onClick={()=>setFormState(s=>({...s,category:'Moda e vestuário',semijewelry_cost:null,niche_cost:s.niche_cost?.kind==='confeccao'?s.niche_cost:{...EMPTY_CLOTHING}}))}>Moda e vestuário</button>
              </div>
              {formState.semijewelry_cost && <SemijewelryEditor value={formState.semijewelry_cost} onChange={v=>setFormState(s=>({...s,semijewelry_cost:v}))} packaging={formState.packaging_cost} assembly={formState.labor_cost}/>}
              {formState.niche_cost && <NicheCostEditor value={formState.niche_cost} onChange={v=>setFormState(s=>({...s,niche_cost:v}))} packaging={formState.packaging_cost} labor={formState.labor_cost}/>}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    CMV (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formState.semijewelry_cost?calculateSemijewelryCosts(formState.semijewelry_cost,formState.packaging_cost,formState.labor_cost).cmv:formState.niche_cost?calculateNicheCosts(formState.niche_cost,formState.packaging_cost,formState.labor_cost).cmv:formState.cmv}
                    readOnly={!!formState.semijewelry_cost||!!formState.niche_cost}
                    onChange={(e) =>
                      setFormState((s) => ({
                        ...s,
                        cmv: Number(e.target.value) || 0,
                      }))
                    }
                    className="glass-input w-full px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    {formState.niche_cost?.kind==='perfumaria'?'Frasco e embalagem (R$)':'Embalagem (R$)'}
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
                    className="glass-input w-full px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    {formState.niche_cost?.kind==='confeccao'?'Costura e mão de obra (R$)':formState.niche_cost?.kind==='perfumaria'?'Envase e mão de obra (R$)':'Mão de obra (R$)'}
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
                    className="glass-input w-full px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
              </div>

              <PaidTrafficEditor value={formState.paid_traffic_cost} onChange={n=>setFormState(s=>({...s,paid_traffic_cost:n}))} sellingPrice={formState.selling_price} monthlyUnits={formState.monthly_units_sold}/>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {([{key:'commission_rate',label:'Comissão (%)'},{key:'payment_fee_rate',label:'Cartão (%)'},{key:'anticipation_fee_rate',label:'Antecipação (%)'},{key:'fixed_fee',label:'Taxa fixa (R$)'}] as const).map(({key,label})=><label className="text-xs font-medium text-zinc-600 dark:text-zinc-400" key={key}>{label}<input type="number" min="0" max={key==='fixed_fee'?undefined:99.99} step="0.01" aria-label={label} value={formState[key]} onChange={e=>setFormState(s=>({...s,[key]:Number(e.target.value)||0}))} className="glass-input mt-1 w-full px-3 py-2 font-mono text-sm"/></label>)}
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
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
                    className="glass-input w-full px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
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
                    className="glass-input w-full px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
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
                    className="glass-input w-full px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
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
                    className="glass-input w-full px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-apple-secondary px-4 py-2 text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-apple-primary px-5 py-2 text-sm"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-md">
          <div className="glass-panel max-h-[90vh] w-full max-w-3xl overflow-y-auto p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5 text-[#087E73] dark:text-[#5EEAD4]" />
                <h2 className="text-lg font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Importação Assistida CSV / Excel
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCsvModalOpen(false)}
                className="rounded-xl p-1.5 text-zinc-500 transition hover:bg-black/[0.06] dark:text-zinc-400 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
              <span>
                Envie um arquivo <code>.csv</code> (vírgula ou ponto-e-vírgula).
                Validamos cada linha antes de salvar.
              </span>
              <button
                type="button"
                onClick={handleDownloadCsvTemplate}
                className="font-medium text-[#087E73] hover:underline dark:text-[#5EEAD4]"
              >
                Baixar modelo CSV
              </button>
            </div>

            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvFileChange}
              className="mb-4 block w-full rounded-xl border border-dashed border-black/15 bg-white/30 p-4 text-xs text-zinc-600 file:mr-4 file:rounded-lg file:border-0 file:bg-[#087E73] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-[#066B62] dark:border-white/15 dark:bg-white/[0.04] dark:text-zinc-400 dark:file:bg-[#0A84FF]"
            />

            {csvHeaders.length > 0 && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {(
                    [
                      { key: 'name', label: 'Nome do Produto *' },
                      { key: 'cmv', label: 'CMV / Custo (R$), ou bruto + banho' },
                      { key: 'price', label: 'Preço de Venda (R$) *' },
                      { key: 'packaging', label: 'Embalagem (opcional)' },
                      { key: 'units', label: 'Vendas/mês (opcional)' },
                      { key: 'channel', label: 'Canal (opcional)' },
                      { key: 'traffic', label: 'Tráfego pago por unidade (R$)' },
                      { key: 'commission', label: 'Comissão (%)' },
                      { key:'rawPiece',label:'Semijoias: bruto (R$)' },
                      { key:'plating',label:'Semijoias: banho pronto (R$)' },
                      { key:'stones',label:'Semijoias: pedras (R$)' },
                      { key:'assembly',label:'Mão de obra / montagem (R$)' },
                      { key:'loss',label:'Semijoias: perdas (%)' },
                      { key:'niche',label:'Ficha especializada (JSON opcional)' },
                    ] as const
                  ).map((field) => (
                    <div key={field.key}>
                      <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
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
                        className="glass-input w-full px-2.5 py-2 text-xs"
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
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#16A34A]/10 px-3 py-1 font-medium text-[#16A34A] dark:bg-[#30D158]/15 dark:text-[#30D158]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {csvValidation.validRows.length} linhas válidas
                  </span>
                  {csvValidation.invalidRows.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DC2626]/10 px-3 py-1 font-medium text-[#DC2626] dark:bg-[#FF453A]/15 dark:text-[#FF453A]">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {csvValidation.invalidRows.length} inválidas (serão
                      ignoradas)
                    </span>
                  )}
                </div>

                {/* Row-by-row Preview Table */}
                <div className="glass-subpanel max-h-56 overflow-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-white/80 backdrop-blur-md dark:bg-[#1C1C1E]/90">
                      <tr className="border-b border-black/[0.06] text-[10px] uppercase tracking-wider text-zinc-500 dark:border-white/[0.08]">
                        <th className="px-3 py-2">Linha</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Produto</th>
                        <th className="px-3 py-2">CMV</th>
                        <th className="px-3 py-2">Preço</th>
                        <th className="px-3 py-2">Canal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                      {csvValidation.evaluated.slice(0, 25).map((row) => (
                        <tr
                          key={row.lineNumber}
                          className={
                            row.isValid
                              ? ''
                              : 'bg-[#DC2626]/5 text-[#DC2626] dark:text-[#FF453A]'
                          }
                        >
                          <td className="px-3 py-2 font-mono tabular-nums">
                            #{row.lineNumber}
                          </td>
                          <td className="px-3 py-2">
                            {row.isValid ? (
                              <span className="font-medium text-[#16A34A] dark:text-[#30D158]">
                                OK
                              </span>
                            ) : (
                              <span className="font-medium text-[#DC2626] dark:text-[#FF453A]">
                                {row.errors.join(', ')}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 font-medium">{row.name}</td>
                          <td className="px-3 py-2 font-mono tabular-nums">
                            {formatBRL(row.cmv)}
                          </td>
                          <td className="px-3 py-2 font-mono tabular-nums">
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
                    className="btn-apple-secondary px-4 py-2 text-xs"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={csvValidation.validRows.length === 0}
                    onClick={handleConfirmCsvImport}
                    className="btn-apple-primary px-4 py-2 text-xs"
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
        <div className="flex min-h-screen items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#087E73] border-t-transparent dark:border-[#5EEAD4]" />
        </div>
      }
    >
      <ProdutosContent />
    </Suspense>
  );
}
