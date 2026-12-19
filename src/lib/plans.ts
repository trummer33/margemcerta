export type PlanTier = 'demo' | 'essencial' | 'pro' | 'multi_loja';

export type SubscriptionStatus =
  | 'inactive'
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'canceled';

export interface PlanEntitlements {
  tier: PlanTier;
  label: string;
  monthlyPriceBRL: number;
  maxProducts: number | null; // null = ilimitado
  maxExportsPerMonth: number | null; // null = ilimitado
  allowAuditShareLink: boolean;
  allowChannelReconciliation: boolean;
}

export const PLAN_ENTITLEMENTS: Record<PlanTier, PlanEntitlements> = {
  demo: {
    tier: 'demo',
    label: 'Modo Demonstração',
    monthlyPriceBRL: 0,
    maxProducts: 15,
    maxExportsPerMonth: 5,
    allowAuditShareLink: true,
    allowChannelReconciliation: true,
  },
  essencial: {
    tier: 'essencial',
    label: 'Essencial',
    monthlyPriceBRL: 79,
    maxProducts: 50,
    maxExportsPerMonth: 50,
    allowAuditShareLink: true,
    allowChannelReconciliation: true,
  },
  pro: {
    tier: 'pro',
    label: 'Pro',
    monthlyPriceBRL: 169,
    maxProducts: null,
    maxExportsPerMonth: null,
    allowAuditShareLink: true,
    allowChannelReconciliation: true,
  },
  multi_loja: {
    tier: 'multi_loja',
    label: 'Multi-Loja',
    monthlyPriceBRL: 349,
    maxProducts: null,
    maxExportsPerMonth: null,
    allowAuditShareLink: true,
    allowChannelReconciliation: true,
  },
};

export function getPlanEntitlements(tier?: string | null): PlanEntitlements {
  if (tier && tier in PLAN_ENTITLEMENTS) {
    return PLAN_ENTITLEMENTS[tier as PlanTier];
  }
  return PLAN_ENTITLEMENTS.demo;
}
