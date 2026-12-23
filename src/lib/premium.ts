import type { Product } from './types';
import { calculateProductMetrics } from './pricing';
import { subscriptionAccess } from './renewal';

export type PremiumArea = 'pro' | 'multi';
export function canAccessPremium(plan: string | null | undefined, status: string | null | undefined, end: string | null | undefined, area: PremiumArea, now = Date.now(), cycle?:string|null) {
  if (!subscriptionAccess(status,end,cycle,now)) return false;
  return area === 'multi' ? plan === 'multi_loja' : plan === 'pro' || plan === 'multi_loja';
}
export function summarizeScenario(products: Product[], fixed: number, allocated: number, pricePct = 0, costPct = 0, feePoints = 0) {
  let revenue = 0, profit = 0, originalRevenue = 0, originalProfit = 0, belowTarget = 0, losses = 0;
  const rows = products.map(p => {
    const units = Math.max(0, Number(p.monthly_units_sold) || 0);
    const current = calculateProductMetrics(p, allocated, fixed);
    const variant = {...p, selling_price: p.selling_price * (1 + pricePct / 100), cmv: p.cmv * (1 + costPct / 100), commission_rate: Math.max(0, p.commission_rate + feePoints)};
    const projected = calculateProductMetrics(variant, allocated, fixed);
    originalRevenue += p.selling_price * units;
    originalProfit += current.netProfit * units;
    revenue += variant.selling_price * units;
    profit += projected.netProfit * units;
    if (projected.netProfit < 0) losses++;
    if (projected.netMarginPct < p.desired_margin) belowTarget++;
    return {id:p.id, name:p.name, sku:p.sku, channel:p.channel_name, price:variant.selling_price, margin:projected.netMarginPct, unitProfit:projected.netProfit, change:(projected.netProfit-current.netProfit)*units, target:p.desired_margin};
  });
  return {count:products.length, revenue, profit, originalRevenue, originalProfit, margin:revenue > 0 ? profit/revenue*100 : null, losses, belowTarget, projectedChange:profit-originalProfit, risks: rows.sort((a,b)=>a.margin-b.margin).slice(0,12)};
}
