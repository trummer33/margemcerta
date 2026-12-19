export interface SharedAuditSnapshot {
  companyName: string;
  generatedAt: string;
  taxRatePct: number;
  totalSkus: number;
  dangerCount: number;
  totalMonthlyLossBRL: number;
  totalMonthlyUpsideBRL: number;
  totalMonthlyFixedCostsBRL: number;
  top3ToAdjust: Array<{
    name: string;
    channelName: string;
    units: number;
    currentPrice: number;
    idealPrice: number | null;
    currentMarginPct: number;
    monthlyUpsideBRL: number;
  }>;
  skuWinners: Array<{
    name: string;
    sku: string;
    currentChannel: string;
    currentProfit: number;
    currentMarginPct: number;
    winningChannel: string;
    winningProfit: number;
    winningMarginPct: number;
    extraGainPerUnit: number;
  }>;
}

export interface SharedAuditRecord {
  token: string;
  payload: SharedAuditSnapshot;
  expiresAt: string;
  createdAt: string;
}

const globalAuditStore = globalThis as unknown as {
  __margemcertaSharedAudits?: Map<string, SharedAuditRecord>;
};

export const sharedAuditMemoryStore: Map<string, SharedAuditRecord> =
  globalAuditStore.__margemcertaSharedAudits ?? new Map<string, SharedAuditRecord>();

globalAuditStore.__margemcertaSharedAudits = sharedAuditMemoryStore;
