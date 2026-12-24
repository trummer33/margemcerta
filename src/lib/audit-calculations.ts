import { calculatePricing, calculateProductMetrics } from './pricing';
import type { Product, SalesChannel } from './types';

export function calculateAuditData(products: Product[], channels: SalesChannel[], allocatedFixedCostPerUnit: number, totalMonthlyFixedCosts: number) {
    const items = products.map((product) => {
      const current = calculateProductMetrics(
        product,
        allocatedFixedCostPerUnit,
        totalMonthlyFixedCosts
      );

      let bestChannelName = product.channel_name;
      let bestProfit = current.netProfit;
      let bestMarginPct = current.netMarginPct;

      channels.forEach((ch) => {
        const calc = calculatePricing({
          cmv: product.cmv,
          packagingCost: product.packaging_cost,
          laborCost: product.labor_cost,
          paidTrafficCost: product.paid_traffic_cost ?? 0,
          allocatedFixedCost: allocatedFixedCostPerUnit,
          commissionRate: ch.commission_rate,
          paymentFeeRate: ch.payment_fee_rate,
          anticipationFeeRate: ch.anticipation_fee_rate,
          fixedFee: ch.fixed_fee,
          taxRate: product.tax_rate,
          sellingPrice: product.selling_price,
          desiredMargin: product.desired_margin,
        });
        if (calc.netProfit > bestProfit) {
          bestProfit = calc.netProfit;
          bestMarginPct = calc.netMarginPct;
          bestChannelName = ch.name;
        }
      });

      const units = Math.max(0, product.monthly_units_sold || 0);
      const monthlyProfit = current.netProfit * units;
      const monthlyLoss = current.netProfit < 0 ? Math.abs(monthlyProfit) : 0;

      const idealMonthlyProfit =
        current.idealPrice !== null
          ? calculatePricing({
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
              sellingPrice: current.idealPrice,
              desiredMargin: product.desired_margin,
            }).netProfit * units
          : monthlyProfit;

      const monthlyUpside = Math.max(0, idealMonthlyProfit - monthlyProfit);
      const adjustmentPct =
        current.idealPrice !== null && product.selling_price > 0
          ? ((current.idealPrice - product.selling_price) /
              product.selling_price) *
            100
          : 0;

      return {
        product,
        current,
        units,
        monthlyProfit,
        monthlyLoss,
        monthlyUpside,
        adjustmentPct,
        bestChannelName,
        bestProfit,
        bestMarginPct,
        channelGainPerUnit: Math.max(0, bestProfit - current.netProfit),
      };
    });

    const totalMonthlyLoss = items.reduce((acc, i) => acc + i.monthlyLoss, 0);
    const totalMonthlyUpside = items.reduce(
      (acc, i) => acc + i.monthlyUpside,
      0
    );
    const dangerCount = items.filter(
      (i) => i.current.status === 'danger'
    ).length;

    const top3ToAdjust = [...items]
      .sort((a, b) => {
        if (a.current.netMarginPct !== b.current.netMarginPct) {
          return a.current.netMarginPct - b.current.netMarginPct;
        }
        return b.monthlyUpside - a.monthlyUpside;
      })
      .slice(0, 3);

    return {
      items,
      totalMonthlyLoss,
      totalMonthlyUpside,
      dangerCount,
      top3ToAdjust,
    };
}
