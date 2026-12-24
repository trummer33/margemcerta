import type { MarginStatus, PricingInput, PricingResult, Product } from './types';

export const PENDING_SIM_STORAGE_KEY = 'margemcerta_pending_sim_v1';
export const ACTIVE_SIM_STORAGE_KEY = 'margemcerta_active_sim_v1';

/**
 * Motor matemático exato de precificação baseado em Markup Divisor.
 *
 * Fórmulas:
 * - Soma_Taxas_% = Comissão + Pgto + Antecipação
 * - Preço Ideal = (Custo Total Unitário + Taxas Fixas) / (1 - (Soma_Taxas_% + Imposto_% + Margem_Desejada_%) / 100)
 * - Lucro Líquido (R$) = Preço de Venda - Custo Total Unitário - (Preço de Venda * (Soma_Taxas_% + Imposto_%) / 100) - Taxas Fixas (R$)
 */
export function calculatePricing(input: PricingInput): PricingResult {
  const cmv = Math.max(0, Number(input.cmv) || 0);
  const packagingCost = Math.max(0, Number(input.packagingCost) || 0);
  const laborCost = Math.max(0, Number(input.laborCost) || 0);
  const paidTrafficCost = Math.max(0, Number(input.paidTrafficCost) || 0);
  const allocatedFixedCost = Math.max(0, Number(input.allocatedFixedCost) || 0);

  const commissionRate = Math.max(0, Number(input.commissionRate) || 0);
  const paymentFeeRate = Math.max(0, Number(input.paymentFeeRate) || 0);
  const anticipationFeeRate = Math.max(0, Number(input.anticipationFeeRate) || 0);
  const fixedFee = Math.max(0, Number(input.fixedFee) || 0);
  const taxRate = Math.max(0, Number(input.taxRate) || 0);
  const sellingPrice = Math.max(0, Number(input.sellingPrice) || 0);
  const desiredMargin = Math.max(0, Number(input.desiredMargin) || 0);
  const totalMonthlyFixedCosts = Math.max(0, Number(input.totalMonthlyFixedCosts) || 0);

  const totalUnitCost = cmv + packagingCost + laborCost + allocatedFixedCost + paidTrafficCost;
  const totalFeeRatePct = commissionRate + paymentFeeRate + anticipationFeeRate;
  const totalVariableRatePct = totalFeeRatePct + taxRate;
  const totalPercentageWithDesiredMargin = totalVariableRatePct + desiredMargin;

  const isRateImpossible = totalVariableRatePct >= 100;
  const isMarginImpossible = totalPercentageWithDesiredMargin >= 100;

  let validationError: string | null = null;
  if (isRateImpossible) {
    validationError = `Taxas + impostos somam ${totalVariableRatePct.toFixed(1)}% (≥ 100%). Reduza as alíquotas para um cenário viável.`;
  } else if (isMarginImpossible) {
    validationError = `Taxas (${totalFeeRatePct.toFixed(1)}%) + Imposto (${taxRate.toFixed(1)}%) + Margem Desejada (${desiredMargin.toFixed(1)}%) somam ${totalPercentageWithDesiredMargin.toFixed(1)}% (≥ 100%). Reduza a margem desejada ou as taxas do canal.`;
  }

  const feeAmount = sellingPrice * (totalFeeRatePct / 100) + fixedFee;
  const taxAmount = sellingPrice * (taxRate / 100);
  const totalDeductions = sellingPrice * (totalVariableRatePct / 100) + fixedFee;
  const netRevenueAfterFees = sellingPrice - totalDeductions;

  const netProfit =
    sellingPrice -
    totalUnitCost -
    sellingPrice * (totalVariableRatePct / 100) -
    fixedFee;

  const netMarginPct = sellingPrice > 0 ? (netProfit / sellingPrice) * 100 : 0;

  const status: MarginStatus = getMarginStatus(netMarginPct);

  let idealPrice: number | null = null;
  let markupDivisor: number | null = null;

  if (!isMarginImpossible) {
    markupDivisor = 1 - totalPercentageWithDesiredMargin / 100;
    if (markupDivisor > 0) {
      idealPrice = (totalUnitCost + fixedFee) / markupDivisor;
    }
  }

  const breakEvenUnits =
    totalMonthlyFixedCosts > 0 && netProfit > 0
      ? Math.ceil(totalMonthlyFixedCosts / netProfit)
      : null;

  return {
    totalUnitCost,
    paidTrafficCost,
    totalFeeRatePct,
    totalVariableRatePct,
    totalPercentageWithDesiredMargin,
    isRateImpossible,
    isMarginImpossible,
    validationError,
    feeAmount,
    taxAmount,
    totalDeductions,
    netRevenueAfterFees,
    netProfit,
    netMarginPct,
    status,
    idealPrice,
    markupDivisor,
    breakEvenUnits,
  };
}

export function getMarginStatus(netMarginPct: number): MarginStatus {
  if (netMarginPct > 20) return 'healthy';
  if (netMarginPct >= 10) return 'warning';
  return 'danger';
}

export function calculateProductMetrics(
  product: Product,
  allocatedFixedCostPerUnit = 0,
  totalMonthlyFixedCosts = 0
): PricingResult {
  return calculatePricing({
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
    sellingPrice: product.selling_price,
    desiredMargin: product.desired_margin,
    totalMonthlyFixedCosts,
  });
}

export function formatBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatPercent(value: number, decimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(decimals).replace('.', ',')}%`;
}

export function formatInteger(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: 0,
  }).format(safe);
}
