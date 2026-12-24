/** Manual, per-piece cost model. The metal factor is an illustrative pricing
 * convention supplied by the seller; it is not a physical plating specification. */
export type SemijewelryCost = {
  rawPiece: number;
  metal?: 'ouro' | 'prata' | 'rodio' | 'outro';
  platingMode: 'formula' | 'quoted';
  weightGrams: number;
  thousandths: number;
  metalPricePerGram: number;
  platingLabor: number;
  quotedPlatingCost: number;
  stonesCost: number;
  lossRate: number;
};

export const EMPTY_SEMIJEWELRY: SemijewelryCost = {
  rawPiece: 0, metal:'ouro', platingMode: 'quoted', weightGrams: 0, thousandths: 0,
  metalPricePerGram: 0, platingLabor: 0, quotedPlatingCost: 0, stonesCost: 0, lossRate: 0,
};

/** Fictional values from João's supplied example. */
export const EXAMPLE_SEMIJEWELRY: SemijewelryCost = {
  rawPiece: 4, metal:'ouro', platingMode: 'formula', weightGrams: 4, thousandths: 5,
  metalPricePerGram: 700, platingLabor: 2, quotedPlatingCost: 0, stonesCost: 0, lossRate: 4,
};

export function nonnegative(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
export function normalizeSemijewelry(value: unknown): SemijewelryCost | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Partial<SemijewelryCost>;
  return {
    rawPiece: nonnegative(v.rawPiece),
    metal: v.metal==='prata'||v.metal==='rodio'||v.metal==='outro'?v.metal:'ouro',
    platingMode: v.platingMode === 'formula' ? 'formula' : 'quoted',
    weightGrams: nonnegative(v.weightGrams),
    thousandths: nonnegative(v.thousandths),
    metalPricePerGram: nonnegative(v.metalPricePerGram),
    platingLabor: nonnegative(v.platingLabor),
    quotedPlatingCost: nonnegative(v.quotedPlatingCost),
    stonesCost: nonnegative(v.stonesCost),
    lossRate: Math.min(100, nonnegative(v.lossRate)),
  };
}

export function calculateSemijewelryCosts(input: SemijewelryCost, packaging = 0, assembly = 0) {
  const c = normalizeSemijewelry(input) ?? EMPTY_SEMIJEWELRY;
  const plating = c.platingMode === 'formula'
    ? (c.weightGrams * c.thousandths / 1000) * c.metalPricePerGram + c.platingLabor
    : c.quotedPlatingCost;
  const base = c.rawPiece + plating + c.stonesCost;
  const subtotal = base + nonnegative(packaging) + nonnegative(assembly);
  // Loss is a percentage allowance on the full direct cost (not yield loss).
  const loss = subtotal * c.lossRate / 100;
  // Materialize CMV rounded consistently with the existing numeric(12,2).
  const cmv = roundMoney(base + loss);
  return { plating: roundMoney(plating), loss: roundMoney(loss), subtotal: roundMoney(subtotal), cmv,
    total: roundMoney(cmv + nonnegative(packaging) + nonnegative(assembly)) };
}

export function calculatePaidTrafficCost(spend: number, attributedUnits: number): number | null {
  if (!Number.isFinite(spend) || !Number.isFinite(attributedUnits) || spend < 0 || attributedUnits <= 0 || !Number.isInteger(attributedUnits)) return null;
  // Four decimals avoids cents-rounding drift in monthly attribution.
  return Math.round((spend / attributedUnits) * 10000) / 10000;
}

/** Editable illustrative presets; no claim about market commission rates. */
export const JEWELRY_CHANNEL_PRESETS = [
  {id:'preset:atacado', name:'Atacado', commission_rate:0, payment_fee_rate:0, anticipation_fee_rate:0, fixed_fee:0},
  {id:'preset:varejo', name:'Varejo', commission_rate:0, payment_fee_rate:4, anticipation_fee_rate:0, fixed_fee:0},
  {id:'preset:revendedora', name:'Revendedora / consignado', commission_rate:30, payment_fee_rate:4, anticipation_fee_rate:0, fixed_fee:0},
  {id:'preset:online', name:'Online / loja própria', commission_rate:0, payment_fee_rate:4, anticipation_fee_rate:0, fixed_fee:0},
] as const;
