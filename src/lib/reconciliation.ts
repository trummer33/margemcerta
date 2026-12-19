export type ReconciliationPresetId = 'ifood' | 'mercado_livre' | 'shopee';

export interface ReconciliationPreset {
  id: ReconciliationPresetId;
  label: string;
  channelMatchKeywords: string[];
  description: string;
  grossColumns: string[];
  feeColumns: string[];
  netColumns: string[];
  sampleCsv: string;
}

export interface ReconciliationResult {
  id: string;
  presetId: ReconciliationPresetId;
  channelName: string;
  expectedRatePct: number;
  effectiveRatePct: number;
  divergencePct: number; // effective - expected (positivo = canal cobrando mais que o cadastrado)
  totalGrossBRL: number;
  totalFeesBRL: number;
  monthlyImpactBRL: number;
  rowsAnalyzed: number;
  createdAt: string;
}

export const RECONCILIATION_PRESETS: Record<
  ReconciliationPresetId,
  ReconciliationPreset
> = {
  ifood: {
    id: 'ifood',
    label: 'iFood (Extrato Financeiro)',
    channelMatchKeywords: ['ifood'],
    description:
      'Lê repasses do Portal do Parceiro iFood (Valor dos Itens vs. Comissão + Taxa Pgto + Antecipação).',
    grossColumns: ['valor dos itens', 'valor bruto', 'total pedido', 'faturamento'],
    feeColumns: ['comissao ifood', 'comissão ifood', 'total taxas', 'taxas', 'descontos ifood'],
    netColumns: ['repasse liquido', 'repasse líquido', 'valor liquido', 'valor líquido'],
    sampleCsv: [
      'Pedido;Data;Valor dos Itens;Comissao iFood;Repasse Liquido',
      'IF-9012;15/12/2026;89,80;28,29;61,51',
      'IF-9013;15/12/2026;64,90;20,44;44,46',
      'IF-9014;16/12/2026;112,00;35,28;76,72',
      'IF-9015;16/12/2026;54,90;17,29;37,61',
      'IF-9016;17/12/2026;76,50;24,10;52,40',
    ].join('\n'),
  },
  mercado_livre: {
    id: 'mercado_livre',
    label: 'Mercado Livre (Relatório de Vendas)',
    channelMatchKeywords: ['mercado livre', 'ml'],
    description:
      'Lê planilhas de vendas do Mercado Livre somando tarifa percentual + taxa fixa por unidade.',
    grossColumns: ['receita por produtos', 'valor da venda', 'valor bruto', 'total'],
    feeColumns: ['tarifa de venda', 'tarifa ml', 'custo de venda', 'taxas'],
    netColumns: ['valor liquido', 'valor líquido', 'total liquido', 'repasse'],
    sampleCsv: [
      'Venda;Anuncio;Receita por Produtos;Tarifa de Venda;Valor Liquido',
      'ML-4410;Molho Especial 250g;29,90;11,83;18,07',
      'ML-4411;Kit 3 Temperos Dry Rub;69,90;19,98;49,92',
      'ML-4412;Molho Especial 250g;59,80;22,46;37,34',
      'ML-4413;Kit 3 Temperos Dry Rub;69,90;20,30;49,60',
    ].join('\n'),
  },
  shopee: {
    id: 'shopee',
    label: 'Shopee (Extrato de Renda)',
    channelMatchKeywords: ['shopee'],
    description:
      'Lê extratos de Renda do Seller Center Shopee (Comissão + Frete Grátis Extra + Taxa de Transação).',
    grossColumns: ['valor do pedido', 'preco original', 'preço original', 'valor bruto'],
    feeColumns: ['total taxas shopee', 'comissao shopee', 'comissão shopee', 'taxas'],
    netColumns: ['renda estimada', 'valor liquido', 'valor líquido', 'repasse'],
    sampleCsv: [
      'Pedido;Produto;Valor do Pedido;Total Taxas Shopee;Renda Estimada',
      'SH-7781;Avental Couro Gourmet;89,90;21,58;68,32',
      'SH-7782;Avental Couro Gourmet;89,90;22,02;67,88',
      'SH-7783;Kit Tempero Shopee;54,90;13,95;40,95',
      'SH-7784;Avental Couro Gourmet;179,80;43,15;136,65',
    ].join('\n'),
  },
};

function parseBrNum(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw
    .replace(/R\$/gi, '')
    .replace(/\s+/g, '')
    .replace(/\.(?=\d{3}(?:,|$))/g, '')
    .replace(',', '.');
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.abs(num) : 0;
}

export function reconcileChannelCsv(
  presetId: ReconciliationPresetId,
  csvText: string,
  channelName: string,
  expectedRatePct: number
): { result: ReconciliationResult | null; error: string | null } {
  const preset = RECONCILIATION_PRESETS[presetId];
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      result: null,
      error: 'A planilha precisa conter cabeçalho e ao menos 1 linha de venda.',
    };
  }

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const split = (line: string) =>
    line.split(delimiter).map((c) => c.replace(/^"|"$/g, '').trim());

  const headers = split(lines[0]).map((h) => h.toLowerCase());
  const findCol = (candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h.includes(c)));

  const grossIdx = findCol(preset.grossColumns);
  const feeIdx = findCol(preset.feeColumns);
  const netIdx = findCol(preset.netColumns);

  if (grossIdx === -1 || (feeIdx === -1 && netIdx === -1)) {
    return {
      result: null,
      error: `Colunas não reconhecidas para ${preset.label}. Use o extrato padrão ou clique em "Carregar extrato de exemplo".`,
    };
  }

  let totalGross = 0;
  let totalFees = 0;
  let rowsAnalyzed = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = split(lines[i]);
    const gross = parseBrNum(cols[grossIdx]);
    if (gross <= 0) continue;

    let fee = 0;
    if (feeIdx !== -1) {
      fee = parseBrNum(cols[feeIdx]);
    } else if (netIdx !== -1) {
      const net = parseBrNum(cols[netIdx]);
      fee = Math.max(0, gross - net);
    }

    totalGross += gross;
    totalFees += fee;
    rowsAnalyzed += 1;
  }

  if (rowsAnalyzed === 0 || totalGross <= 0) {
    return {
      result: null,
      error: 'Nenhuma linha com faturamento válido encontrada na planilha.',
    };
  }

  const effectiveRatePct = (totalFees / totalGross) * 100;
  const divergencePct = effectiveRatePct - expectedRatePct;
  const monthlyImpactBRL = (Math.abs(divergencePct) / 100) * totalGross;

  return {
    error: null,
    result: {
      id: `rec-${presetId}-${Date.now()}`,
      presetId,
      channelName,
      expectedRatePct: Number(expectedRatePct.toFixed(2)),
      effectiveRatePct: Number(effectiveRatePct.toFixed(2)),
      divergencePct: Number(divergencePct.toFixed(2)),
      totalGrossBRL: Number(totalGross.toFixed(2)),
      totalFeesBRL: Number(totalFees.toFixed(2)),
      monthlyImpactBRL: Number(monthlyImpactBRL.toFixed(2)),
      rowsAnalyzed,
      createdAt: new Date().toISOString(),
    },
  };
}
