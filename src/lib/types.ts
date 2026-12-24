import type { SemijewelryCost } from './semijewelry';
import type { NicheCost } from './niche-cost';
import type { PlanTier, SubscriptionStatus } from './plans';

export type BusinessType = 'delivery' | 'loja_fisica' | 'ecommerce' | 'servicos';

export type TaxRegime = 'mei' | 'simples_nacional' | 'lucro_presumido';

export type MarginStatus = 'healthy' | 'warning' | 'danger';

export interface Organization {
  id: string;
  name: string;
  business_type: BusinessType;
  tax_regime: TaxRegime;
  default_tax_rate: number;
  include_fixed_cost_allocation: boolean;
  monthly_sales_estimate: number;
  onboarding_completed: boolean;
  plan_tier?: PlanTier;
  subscription_status?: SubscriptionStatus;
  current_period_end?: string | null;
  billing_cycle?: 'monthly' | 'annual' | null;
  stripe_customer_id?: string | null;
  exports_used_this_month?: number;
  internal_license?: boolean;
}

export interface SalesChannel {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  commission_rate: number;
  payment_fee_rate: number;
  anticipation_fee_rate: number;
  fixed_fee: number;
  color: string;
  is_default: boolean;
}

export interface FixedCost {
  id: string;
  organization_id: string;
  name: string;
  category: string;
  monthly_amount: number;
  active: boolean;
}

export interface Product {
  id: string;
  organization_id: string;
  name: string;
  sku: string;
  category: string;
  cmv: number;
  packaging_cost: number;
  labor_cost: number;
  semijewelry_cost?: SemijewelryCost | null;
  niche_cost?: NicheCost | null;
  paid_traffic_cost?: number;
  channel_id: string | null;
  channel_name: string;
  commission_rate: number;
  payment_fee_rate: number;
  anticipation_fee_rate: number;
  fixed_fee: number;
  tax_rate: number;
  selling_price: number;
  desired_margin: number;
  monthly_units_sold: number;
  created_at?: string;
  updated_at?: string;
}

export interface PricingInput {
  cmv: number;
  packagingCost: number;
  laborCost: number;
  paidTrafficCost?: number;
  allocatedFixedCost?: number;
  commissionRate: number;
  paymentFeeRate: number;
  anticipationFeeRate: number;
  fixedFee: number;
  taxRate: number;
  sellingPrice: number;
  desiredMargin: number;
  totalMonthlyFixedCosts?: number;
}

export interface PricingResult {
  totalUnitCost: number;
  paidTrafficCost: number;
  totalFeeRatePct: number;
  totalVariableRatePct: number;
  totalPercentageWithDesiredMargin: number;
  isRateImpossible: boolean;
  isMarginImpossible: boolean;
  validationError: string | null;
  feeAmount: number;
  taxAmount: number;
  totalDeductions: number;
  netRevenueAfterFees: number;
  netProfit: number;
  netMarginPct: number;
  status: MarginStatus;
  idealPrice: number | null;
  markupDivisor: number | null;
  breakEvenUnits: number | null;
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

export interface PriceAdjustmentLog {
  id: string;
  organization_id: string;
  product_id: string;
  product_name: string;
  previous_price: number;
  new_price: number;
  reason: string;
  created_at: string;
}

export interface CommercialLead {
  id: string;
  organization_id?: string | null;
  name: string;
  email: string;
  whatsapp: string;
  company_name: string;
  plan_interest: 'essencial' | 'pro' | 'multi_loja';
  created_at: string;
}
