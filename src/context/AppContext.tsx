'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEMO_CHANNELS,
  DEMO_FIXED_COSTS,
  DEMO_ORGANIZATION,
  DEMO_PRODUCTS,
} from '@/lib/demo-data';
import {
  getPlanEntitlements,
  type PlanEntitlements,
  type PlanTier,
} from '@/lib/plans';
import type { ReconciliationResult } from '@/lib/reconciliation';
import { subscriptionAccess } from '@/lib/renewal';
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from '@/lib/supabase/client';
import { formatSupabaseError } from '@/lib/supabase/errors';
import type {
  BusinessType,
  CommercialLead,
  FixedCost,
  Organization,
  PriceAdjustmentLog,
  Product,
  SalesChannel,
  TaxRegime,
  ToastItem,
} from '@/lib/types';

interface AuthUser {
  id: string;
  email: string;
}

interface DemoPersistedState {
  organization: Organization;
  channels: SalesChannel[];
  fixedCosts: FixedCost[];
  products: Product[];
  priceAdjustments?: PriceAdjustmentLog[];
  reconciliations?: ReconciliationResult[];
  demoExportsUsed?: number;
}

export const DEMO_LIMITS = {
  maxProducts: 15,
  maxExports: 5,
} as const;

export type ThemePreference = 'system' | 'light' | 'dark';

interface AppContextValue {
  user: AuthUser | null;
  canAccessAdmin: boolean;
  adminCommercialOperator: boolean;
  adminIdentity: 'primary'|'secondary'|null;
  isDemoMode: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
  supabaseEnabled: boolean;
  theme: 'dark' | 'light';
  themePreference: ThemePreference;
  setThemePreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
  organization: Organization | null;
  activePlanTier: PlanTier;
  planLimits: PlanEntitlements;
  activatePlan: (tier: PlanTier) => Promise<void>;
  channels: SalesChannel[];
  fixedCosts: FixedCost[];
  products: Product[];
  priceAdjustments: PriceAdjustmentLog[];
  reconciliations: ReconciliationResult[];
  saveReconciliation: (item: ReconciliationResult) => Promise<boolean>;
  demoExportsUsed: number;
  demoLimits: typeof DEMO_LIMITS;
  trackExport: () => Promise<boolean>;
  leadModalOpen: boolean;
  leadModalPlan: CommercialLead['plan_interest'];
  openLeadModal: (plan?: CommercialLead['plan_interest']) => void;
  closeLeadModal: () => void;
  submitCommercialLead: (
    payload: Omit<CommercialLead, 'id' | 'organization_id' | 'created_at'>
  ) => Promise<boolean>;
  totalMonthlyFixedCosts: number;
  allocatedFixedCostPerUnit: number;
  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  removeToast: (id: string) => void;
  enterDemoMode: (showOnboarding?: boolean) => void;
  resetDemoData: () => void;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signInWithGoogle: (next?: string) => Promise<{ error: string | null }>;
  requestPasswordReset: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
    companyName: string
  ) => Promise<{ error: string | null; needsEmailConfirmation?: boolean }>;
  signOut: () => Promise<boolean>;
  deleteAccount: () => Promise<{ error: string | null }>;
  refreshOrganizationPlan: () => Promise<PlanTier | null>;
  organizations: Organization[];
  switchOrganization: (orgId: string) => Promise<void>;
  createOrganization: (payload: {
    name: string;
    business_type: BusinessType;
    tax_regime: TaxRegime;
    default_tax_rate: number;
  }) => Promise<{ error: string | null }>;
  completeOnboarding: (payload: {
    name: string;
    business_type: BusinessType;
    tax_regime: TaxRegime;
    default_tax_rate: number;
  }) => Promise<void>;
  updateOrganization: (patch: Partial<Organization>) => Promise<void>;
  addProduct: (
    product: Omit<Product, 'id' | 'organization_id' | 'created_at' | 'updated_at'>
  ) => Promise<Product | null>;
  updateProduct: (
    id: string,
    patch: Partial<Product>,
    adjustmentReason?: string
  ) => Promise<boolean>;
  bulkUpdateProducts: (
    updates: Array<{ id: string; patch: Partial<Product> }>,
    reason?: string
  ) => Promise<number>;
  deleteProduct: (id: string) => Promise<void>;
  bulkDeleteProducts: (ids: string[]) => Promise<string[]>;
  bulkImportProducts: (
    items: Array<
      Omit<Product, 'id' | 'organization_id' | 'created_at' | 'updated_at'>
    >
  ) => Promise<number>;
  addChannel: (
    channel: Omit<SalesChannel, 'id' | 'organization_id'>
  ) => Promise<void>;
  updateChannel: (id: string, patch: Partial<SalesChannel>) => Promise<void>;
  deleteChannel: (id: string) => Promise<void>;
  addFixedCost: (
    cost: Omit<FixedCost, 'id' | 'organization_id'>
  ) => Promise<void>;
  updateFixedCost: (id: string, patch: Partial<FixedCost>) => Promise<void>;
  deleteFixedCost: (id: string) => Promise<void>;
}

const DEMO_STORAGE_KEY = 'margemcerta_demo_state_v1';
const DEMO_ACTIVE_KEY = 'margemcerta_demo_active_v1';
const THEME_STORAGE_KEY = 'margemcerta_theme_v1';

const AppContext = createContext<AppContextValue | undefined>(undefined);

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const supabaseEnabled = isSupabaseConfigured();
  const [user, setUser] = useState<AuthUser | null>(null);
  const verifiedUserId = useRef<string | null>(null);
  const authGeneration = useRef(0);
  const tenantLoadGeneration = useRef(0);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [verifiedAdminId, setVerifiedAdminId] = useState<string | null>(null);
  const [adminRole,setAdminRole] = useState<'owner'|'trainee'|null>(null);
  const [adminIdentity,setAdminIdentity] = useState<'primary'|'secondary'|null>(null);
  const currentUserId = user?.id;
  useEffect(() => {
    setVerifiedAdminId(null);
    setAdminRole(null);
    setAdminIdentity(null);
    if (!currentUserId || isDemoMode || currentUserId === 'demo-user') return;
    const abort = new AbortController();
    fetch('/api/admin/access', {cache:'no-store', signal:abort.signal})
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (!abort.signal.aborted && data?.adminUserId === currentUserId) { setVerifiedAdminId(currentUserId); setAdminRole(data.role === 'trainee' ? 'trainee' : 'owner'); setAdminIdentity(data.identity==='primary'||data.identity==='secondary'?data.identity:null); } })
      .catch(() => {});
    return () => abort.abort();
  }, [currentUserId,isDemoMode]);
  const canAccessAdmin = !isDemoMode && !!currentUserId && verifiedAdminId === currentUserId;
  const [theme, setTheme] = useState<'dark' | 'light'>('light');

  const [organization, setOrganization] = useState<Organization | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [channels, setChannels] = useState<SalesChannel[]>([]);
  const [fixedCosts, setFixedCosts] = useState<FixedCost[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [priceAdjustments, setPriceAdjustments] = useState<PriceAdjustmentLog[]>(
    []
  );
  const [reconciliations, setReconciliations] = useState<
    ReconciliationResult[]
  >([]);
  const [demoExportsUsed, setDemoExportsUsed] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Ignore stale organization fetches after logout or account changes.
  const clearIdentity = useCallback((forgetOrganization = true) => {
    authGeneration.current++;
    tenantLoadGeneration.current++;
    verifiedUserId.current = null;
    setUser(null); setIsDemoMode(false);
    setOrganization(null); setOrganizations([]); setChannels([]);
    setFixedCosts([]); setProducts([]); setPriceAdjustments([]); setReconciliations([]);
    setDemoExportsUsed(0); setVerifiedAdminId(null); setAdminRole(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(DEMO_ACTIVE_KEY);
      if (forgetOrganization) localStorage.removeItem('margemcerta_active_org_v1');
    }
  }, []);

  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [leadModalPlan, setLeadModalPlan] =
    useState<CommercialLead['plan_interest']>('pro');

  const activePlanTier: PlanTier =
    isDemoMode ? organization?.plan_tier ?? 'demo' : subscriptionAccess(organization?.subscription_status,organization?.current_period_end,organization?.billing_cycle) ? organization?.plan_tier ?? 'demo' : 'demo';
  const planLimits = useMemo(
    () => getPlanEntitlements(activePlanTier),
    [activePlanTier]
  );

  const openLeadModal = useCallback(
    (plan: CommercialLead['plan_interest'] = 'pro') => {
      setLeadModalPlan(plan);
      setLeadModalOpen(true);
    },
    []
  );

  const closeLeadModal = useCallback(() => {
    setLeadModalOpen(false);
  }, []);

  const addToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const [themePreference, setThemePreferenceState] =
    useState<ThemePreference>('system');

  const applyResolvedTheme = useCallback((pref: ThemePreference) => {
    if (typeof window === 'undefined') return;
    const prefersDark =
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    const resolved: 'dark' | 'light' =
      pref === 'system' ? (prefersDark ? 'dark' : 'light') : pref;
    setTheme(resolved);
    document.documentElement.classList.toggle('dark', resolved === 'dark');
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    const pref: ThemePreference =
      raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system';
    setThemePreferenceState(pref);
    applyResolvedTheme(pref);

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      const current = localStorage.getItem(THEME_STORAGE_KEY) || 'system';
      if (current === 'system') {
        applyResolvedTheme('system');
      }
    };
    media.addEventListener?.('change', onChange);
    return () => media.removeEventListener?.('change', onChange);
  }, [applyResolvedTheme]);

  const setThemePreference = useCallback(
    (pref: ThemePreference) => {
      setThemePreferenceState(pref);
      if (typeof window !== 'undefined') {
        localStorage.setItem(THEME_STORAGE_KEY, pref);
      }
      applyResolvedTheme(pref);
    },
    [applyResolvedTheme]
  );

  const toggleTheme = useCallback(() => {
    const next: ThemePreference =
      themePreference === 'system'
        ? theme === 'dark'
          ? 'light'
          : 'dark'
        : themePreference === 'dark'
          ? 'light'
          : 'dark';
    setThemePreference(next);
  }, [themePreference, theme, setThemePreference]);

  const persistDemoState = useCallback((state: DemoPersistedState) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
    }
  }, []);

  const loadDemoData = useCallback((forceOnboarding = false) => {
    let state: DemoPersistedState = {
      organization: {
        ...DEMO_ORGANIZATION,
        plan_tier: 'demo',
        subscription_status: 'inactive',
        onboarding_completed: !forceOnboarding,
      },
      channels: DEMO_CHANNELS,
      fixedCosts: DEMO_FIXED_COSTS,
      products: DEMO_PRODUCTS,
      priceAdjustments: [],
      reconciliations: [],
      demoExportsUsed: 0,
    };

    if (!forceOnboarding && typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(DEMO_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as DemoPersistedState;
          if (parsed?.organization && Array.isArray(parsed?.products)) {
            state = {
              ...parsed,
              organization: {
                ...parsed.organization,
                plan_tier: parsed.organization.plan_tier ?? 'demo',
              },
              priceAdjustments: Array.isArray(parsed.priceAdjustments)
                ? parsed.priceAdjustments
                : [],
              reconciliations: Array.isArray(parsed.reconciliations)
                ? parsed.reconciliations
                : [],
              demoExportsUsed: Number(parsed.demoExportsUsed) || 0,
            };
          }
        }
      } catch {
        // Fallback to default demo state
      }
    }

    setIsDemoMode(true);
    setUser({ id: 'demo-user', email: 'demo@margenvo.com.br' });
    setOrganization(state.organization);
    setChannels(state.channels);
    setFixedCosts(state.fixedCosts);
    setProducts(state.products);
    setPriceAdjustments(state.priceAdjustments ?? []);
    setReconciliations(state.reconciliations ?? []);
    setDemoExportsUsed(state.demoExportsUsed ?? 0);
    if (typeof window !== 'undefined') {
      localStorage.setItem(DEMO_ACTIVE_KEY, 'true');
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
    }
  }, []);

  const fetchSupabaseTenantData = useCallback(
    async (userId: string, preferredOrgId?: string) => {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      const generation = ++tenantLoadGeneration.current;
      const currentLoad = () => generation === tenantLoadGeneration.current && verifiedUserId.current === userId;

      try {
        const { data: memberships, error: memErr } = await supabase
          .from('organization_members')
          .select('organization_id')
          .eq('user_id', userId);

        if (!currentLoad()) return;
        if (memErr || !memberships || memberships.length === 0) {
          const qs = preferredOrgId
            ? `?organizationId=${encodeURIComponent(preferredOrgId)}`
            : '';
          const {
            data: { session: activeSession },
          } = await supabase.auth.getSession();
          const bootHeaders: Record<string, string> = {};
          if (activeSession?.access_token) {
            bootHeaders.Authorization = `Bearer ${activeSession.access_token}`;
          }
          const bootRes = await fetch(`/api/tenant/bootstrap${qs}`, {
            cache: 'no-store',
            headers: bootHeaders,
          });
          if (bootRes.ok) {
            const boot = (await bootRes.json()) as {
              activeOrgId: string;
              organizations: Organization[];
              channels: SalesChannel[];
              fixedCosts: FixedCost[];
              products: Product[];
              priceAdjustments: PriceAdjustmentLog[];
              reconciliations: Array<{
                id: string;
                preset_id: ReconciliationResult['presetId'];
                channel_name: string;
                expected_rate_pct: number;
                effective_rate_pct: number;
                divergence_pct: number;
                monthly_impact_brl: number;
                rows_analyzed: number;
                created_at: string;
              }>;
            };
            if (!currentLoad()) return;
            const normalizedOrgs: Organization[] = (
              boot.organizations ?? []
            ).map((o) => ({
              ...o,
              default_tax_rate: Number(o.default_tax_rate),
              monthly_sales_estimate: Number(o.monthly_sales_estimate),
              exports_used_this_month: Number(o.exports_used_this_month || 0),
            }));
            setOrganizations(normalizedOrgs);
            const current =
              normalizedOrgs.find((o) => o.id === boot.activeOrgId) ??
              normalizedOrgs[0] ??
              null;
            if (!current) throw new Error("Empresa não encontrada.");
            if (current) {
              setOrganization(current);
              setDemoExportsUsed(Number(current.exports_used_this_month || 0));
              if (typeof window !== 'undefined') {
                localStorage.setItem('margemcerta_active_org_v1', current.id);
              }
            }
            setChannels(
              (boot.channels ?? []).map((c) => ({
                ...c,
                commission_rate: Number(c.commission_rate),
                payment_fee_rate: Number(c.payment_fee_rate),
                anticipation_fee_rate: Number(c.anticipation_fee_rate),
                fixed_fee: Number(c.fixed_fee),
              }))
            );
            setFixedCosts(
              (boot.fixedCosts ?? []).map((f) => ({
                ...f,
                monthly_amount: Number(f.monthly_amount),
              }))
            );
            setProducts(
              (boot.products ?? []).map((p) => ({
                ...p,
                cmv: Number(p.cmv),
                packaging_cost: Number(p.packaging_cost),
                labor_cost: Number(p.labor_cost),
                paid_traffic_cost: Number(p.paid_traffic_cost ?? 0),
                commission_rate: Number(p.commission_rate),
                payment_fee_rate: Number(p.payment_fee_rate),
                anticipation_fee_rate: Number(p.anticipation_fee_rate),
                fixed_fee: Number(p.fixed_fee),
                tax_rate: Number(p.tax_rate),
                selling_price: Number(p.selling_price),
                desired_margin: Number(p.desired_margin),
                monthly_units_sold: Number(p.monthly_units_sold),
              }))
            );
            setPriceAdjustments(
              (boot.priceAdjustments ?? []).map((a) => ({
                ...a,
                previous_price: Number(a.previous_price),
                new_price: Number(a.new_price),
              }))
            );
            setReconciliations(
              (boot.reconciliations ?? []).map((r) => ({
                id: r.id,
                presetId: r.preset_id,
                channelName: r.channel_name,
                expectedRatePct: Number(r.expected_rate_pct),
                effectiveRatePct: Number(r.effective_rate_pct),
                divergencePct: Number(r.divergence_pct),
                totalGrossBRL: 0,
                totalFeesBRL: 0,
                monthlyImpactBRL: Number(r.monthly_impact_brl),
                rowsAnalyzed: Number(r.rows_analyzed),
                createdAt: r.created_at,
              }))
            );
            return;
          }

          throw new Error('Não foi possível carregar sua empresa. Recarregue a página.');
        }

        const orgIds = memberships
          .map((m) => m.organization_id as string)
          .filter(Boolean);
        if (orgIds.length === 0) return;

        const savedOrgId =
          typeof window !== 'undefined'
            ? localStorage.getItem('margemcerta_active_org_v1')
            : null;
        const orgId =
          (preferredOrgId && orgIds.includes(preferredOrgId)
            ? preferredOrgId
            : null) ||
          (savedOrgId && orgIds.includes(savedOrgId) ? savedOrgId : null) ||
          orgIds[0];

        const [allOrgsRes, chRes, fcRes, prodRes, adjRes, recRes] =
          await Promise.all([
            supabase.from('organizations').select('*').in('id', orgIds),
            supabase
              .from('sales_channels')
              .select('*')
              .eq('organization_id', orgId)
              .order('created_at', { ascending: true }),
            supabase
              .from('fixed_costs')
              .select('*')
              .eq('organization_id', orgId)
              .order('created_at', { ascending: true }),
            supabase
              .from('products')
              .select('*')
              .eq('organization_id', orgId)
              .order('created_at', { ascending: false }),
            supabase
              .from('price_adjustments')
              .select('*')
              .eq('organization_id', orgId)
              .order('created_at', { ascending: false })
              .limit(50),
            supabase
              .from('channel_reconciliations')
              .select('*')
              .eq('organization_id', orgId)
              .order('created_at', { ascending: false })
              .limit(10),
          ]);

        if (!currentLoad()) return;
        const loadError = [allOrgsRes, chRes, fcRes, prodRes, adjRes, recRes].find((r) => r.error)?.error;
        if (loadError) throw loadError;
        if (!allOrgsRes.data?.length) throw new Error("Empresa não encontrada.");
        if (allOrgsRes.data && allOrgsRes.data.length > 0) {
          const normalizedOrgs: Organization[] = allOrgsRes.data.map((o) => ({
            ...o,
            default_tax_rate: Number(o.default_tax_rate),
            monthly_sales_estimate: Number(o.monthly_sales_estimate),
            exports_used_this_month: Number(o.exports_used_this_month || 0),
          }));
          setOrganizations(normalizedOrgs);
          const current =
            normalizedOrgs.find((o) => o.id === orgId) ?? normalizedOrgs[0];
          setOrganization(current);
          setDemoExportsUsed(Number(current.exports_used_this_month || 0));
          if (typeof window !== 'undefined') {
            localStorage.setItem('margemcerta_active_org_v1', current.id);
          }
        }

        if (chRes.data) {
          setChannels(
            chRes.data.map((c) => ({
              ...c,
              commission_rate: Number(c.commission_rate),
              payment_fee_rate: Number(c.payment_fee_rate),
              anticipation_fee_rate: Number(c.anticipation_fee_rate),
              fixed_fee: Number(c.fixed_fee),
            }))
          );
        }

        if (fcRes.data) {
          setFixedCosts(
            fcRes.data.map((f) => ({
              ...f,
              monthly_amount: Number(f.monthly_amount),
            }))
          );
        }

        if (prodRes.data) {
          setProducts(
            prodRes.data.map((p) => ({
              ...p,
              cmv: Number(p.cmv),
              packaging_cost: Number(p.packaging_cost),
              labor_cost: Number(p.labor_cost),
                paid_traffic_cost: Number(p.paid_traffic_cost ?? 0),
              commission_rate: Number(p.commission_rate),
              payment_fee_rate: Number(p.payment_fee_rate),
              anticipation_fee_rate: Number(p.anticipation_fee_rate),
              fixed_fee: Number(p.fixed_fee),
              tax_rate: Number(p.tax_rate),
              selling_price: Number(p.selling_price),
              desired_margin: Number(p.desired_margin),
              monthly_units_sold: Number(p.monthly_units_sold),
            }))
          );
        }

        if (adjRes.data) {
          setPriceAdjustments(
            adjRes.data.map((a) => ({
              ...a,
              previous_price: Number(a.previous_price),
              new_price: Number(a.new_price),
            }))
          );
        }

        if (recRes.data) {
          setReconciliations(
            recRes.data.map((r) => ({
              id: r.id,
              presetId: r.preset_id,
              channelName: r.channel_name,
              expectedRatePct: Number(r.expected_rate_pct),
              effectiveRatePct: Number(r.effective_rate_pct),
              divergencePct: Number(r.divergence_pct),
              totalGrossBRL: 0,
              totalFeesBRL: 0,
              monthlyImpactBRL: Number(r.monthly_impact_brl),
              rowsAnalyzed: Number(r.rows_analyzed),
              createdAt: r.created_at,
            }))
          );
        }
      } catch (err) {
        if (!currentLoad()) return;
        setOrganization(null); setOrganizations([]); setProducts([]); setChannels([]);
        setFixedCosts([]); setPriceAdjustments([]); setReconciliations([]);
        addToast({
          type: 'error',
          title: 'Falha ao sincronizar dados',
          description: formatSupabaseError(err),
        });
      }
    },
    [addToast]
  );

  useEffect(() => {
    let active = true;
    let pending: ReturnType<typeof setTimeout> | undefined;
    const supabase = createSupabaseBrowserClient();

    // The Auth server verifies the identity, rather than trusting cookie contents.
    const synchronize = async () => {
      if (!active || !supabase) return;
      let generation = ++authGeneration.current;
      try {
        const { data: { user: verified }, error } = await supabase.auth.getUser();
        if (!active || generation !== authGeneration.current) return;
        if (error || !verified || verified.is_anonymous) {
          clearIdentity();
          generation = authGeneration.current;
          return;
        }
        if (verifiedUserId.current !== verified.id) {
          clearIdentity(false);
          generation = authGeneration.current;
          verifiedUserId.current = verified.id;
          setUser({ id: verified.id, email: verified.email ?? '' });
          setIsLoading(true);
          await fetchSupabaseTenantData(verified.id);
        } else {
          setUser({ id: verified.id, email: verified.email ?? '' });
        }
      } catch {
        if (active && generation === authGeneration.current) {
          clearIdentity();
          generation = authGeneration.current;
        }
      } finally {
        if (active && generation === authGeneration.current) setIsLoading(false);
      }
    };
    if (supabase) {
      const {data:{subscription}} = supabase.auth.onAuthStateChange((event,session) => {
        if (!active) return;
        if (event === 'SIGNED_OUT' || (event === 'TOKEN_REFRESHED' && !session)) {
          if (pending) clearTimeout(pending);
          clearIdentity();
          setIsLoading(false);
        } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
          if (event === 'SIGNED_IN' && session?.user.id !== verifiedUserId.current) {
            clearIdentity(false); setIsLoading(true);
          }
          if (verifiedUserId.current !== session?.user.id || event === 'USER_UPDATED') {
            if (pending) clearTimeout(pending);
            pending = setTimeout(() => { void synchronize(); },0);
          }
        }
      });
      void synchronize();
      return () => {
        active = false;
        if (pending) clearTimeout(pending);
        subscription.unsubscribe();
        authGeneration.current++;
        tenantLoadGeneration.current++;
        verifiedUserId.current = null;
      };
    }
    async function initLocal() {
      setIsLoading(true);
      if (localStorage.getItem(DEMO_ACTIVE_KEY) === 'true') {
        if (active) { loadDemoData(false); setIsLoading(false); }
        return;
      }
        try {
          const res = await fetch('/api/auth/me', { cache: 'no-store' });
          if (res.ok && active) {
            const data = (await res.json()) as {
              authenticated?: boolean;
              user?: AuthUser;
              tenant?: {
                organization: Organization;
                channels: SalesChannel[];
                fixedCosts: FixedCost[];
                products: Product[];
                priceAdjustments: PriceAdjustmentLog[];
                reconciliations: ReconciliationResult[];
              };
            };
            if (data.authenticated && data.user && data.tenant) {
              setIsDemoMode(false);
              setUser(data.user);
              setOrganization(data.tenant.organization);
              setChannels(data.tenant.channels ?? []);
              setFixedCosts(data.tenant.fixedCosts ?? []);
              setProducts(data.tenant.products ?? []);
              setPriceAdjustments(data.tenant.priceAdjustments ?? []);
              setReconciliations(data.tenant.reconciliations ?? []);
            }
          }
        } catch {
          // Safe fallback when offline
        }
      if (active) setIsLoading(false);
    }
    void initLocal();
    return () => { active = false; };
  }, [clearIdentity, fetchSupabaseTenantData, loadDemoData]);

  useEffect(() => {
    if (isDemoMode && organization) {
      persistDemoState({
        organization,
        channels,
        fixedCosts,
        products,
        priceAdjustments,
        reconciliations,
        demoExportsUsed,
      });
      return;
    }

    if (!isDemoMode && !supabaseEnabled && user && organization) {
      const timer = setTimeout(() => {
        fetch('/api/tenant/state', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            organization,
            channels,
            fixedCosts,
            products,
            priceAdjustments,
            reconciliations,
          }),
        }).catch(() => {});
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [
    isDemoMode,
    supabaseEnabled,
    user,
    organization,
    channels,
    fixedCosts,
    products,
    priceAdjustments,
    reconciliations,
    demoExportsUsed,
    persistDemoState,
  ]);

  // Real organizations must use the server, never client-supplied plan/counts.
  const checkBackendEntitlement = useCallback(async (
    action: 'create_product' | 'import_products' | 'export_report', requestedAddition = 1
  ): Promise<boolean> => {
    if (isDemoMode) {
      const allowed = action === 'export_report'
        ? planLimits.maxExportsPerMonth === null || demoExportsUsed < planLimits.maxExportsPerMonth
        : planLimits.maxProducts === null || products.length + requestedAddition <= planLimits.maxProducts;
      if (!allowed) openLeadModal('pro');
      return allowed;
    }
    try {
      const supabase = createSupabaseBrowserClient();
      const session = (await supabase?.auth.getSession())?.data.session;
      if (!organization || !session) throw new Error('Sessão indisponível.');
      const res = await fetch('/api/entitlements/check', {
        method: 'POST',
        headers: {'Content-Type':'application/json', Authorization: 'Bearer ' + session.access_token},
        body: JSON.stringify({action, organizationId: organization.id, requestedAddition}),
      });
      const result = await res.json();
      if (!res.ok || !result.allowed) {
        addToast({type:res.status === 403 ? 'warning' : 'error', title:'Não foi possível autorizar a operação', description:result.error});
        if (res.status === 403) openLeadModal('pro');
        return false;
      }
      if (action === 'export_report') setDemoExportsUsed(Number(result.exportsUsed));
      return true;
    } catch {
      addToast({type:'error', title:'Não foi possível verificar seu plano. Tente novamente.'});
      return false;
    }
  }, [isDemoMode, organization, planLimits, products.length, demoExportsUsed, addToast, openLeadModal]);
  const trackExport = useCallback(async (): Promise<boolean> => {
    if (!(await checkBackendEntitlement('export_report'))) return false;
    if (isDemoMode) setDemoExportsUsed((prev) => prev + 1);
    return true;
  }, [checkBackendEntitlement, isDemoMode]);

  const activatePlan = useCallback(
    async (tier: PlanTier) => {
      if (!organization || !isDemoMode) return;
      const updated: Organization = {
        ...organization,
        plan_tier: tier,
        subscription_status: tier === 'demo' ? 'inactive' : 'active',
      };
      setOrganization(updated);

      addToast({
        type: 'success',
        title: `Plano ${getPlanEntitlements(tier).label} ativado!`,
        description: 'Seus novos limites de SKUs e exportações já estão ativos.',
      });
    },
    [addToast, isDemoMode, organization]
  );

  const saveReconciliation = useCallback(
    async (item: ReconciliationResult) => {
      if (!isDemoMode && organization) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          try {
            const { error } = await supabase.from('channel_reconciliations').insert({
              organization_id: organization.id,
              preset_id: item.presetId,
              channel_name: item.channelName,
              expected_rate_pct: item.expectedRatePct,
              effective_rate_pct: item.effectiveRatePct,
              divergence_pct: item.divergencePct,
              monthly_impact_brl: item.monthlyImpactBRL,
              rows_analyzed: item.rowsAnalyzed,
            });
            if (error) throw error;
          } catch (err) {
            addToast({type:'error', title:'Erro ao salvar reconciliação', description:formatSupabaseError(err)});
            return false;
          }
        }
      }
      setReconciliations((prev) => {
        const filtered = prev.filter((r) => r.presetId !== item.presetId);
        return [item, ...filtered];
      });
      return true;
    },
    [addToast, isDemoMode, organization]
  );

  const submitCommercialLead = useCallback(
    async (
      payload: Omit<CommercialLead, 'id' | 'organization_id' | 'created_at'>
    ): Promise<boolean> => {
      try {
        const res = await fetch('/api/leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            organization_id: organization?.id ?? null,
          }),
        });

        const data = (await res.json()) as { ok?: boolean; error?: string };

        if (!res.ok || !data.ok) {
          addToast({
            type: res.status === 429 ? 'warning' : 'error',
            title:
              res.status === 429
                ? 'Aguarde antes de reenviar'
                : 'Não foi possível enviar contato',
            description:
              data.error || 'Verifique os campos informados e tente novamente.',
          });
          return false;
        }

        addToast({
          type: 'success',
          title: 'Solicitação comercial recebida!',
          description:
            'Nossa equipe entrará em contato via WhatsApp ou e-mail em breve.',
        });
        return true;
      } catch (err) {
        addToast({
          type: 'error',
          title: 'Erro de conexão',
          description: formatSupabaseError(err),
        });
        return false;
      }
    },
    [addToast, organization?.id]
  );

  const enterDemoMode = useCallback(
    (showOnboarding = false) => {
      if (supabaseEnabled) return;
      loadDemoData(showOnboarding);
      addToast({
        type: 'info',
        title: 'Modo Demonstração ativado',
        description: 'Explore cinco exemplos fictícios e teste o simulador. Os dados ficam neste navegador.',
      });
    },
    [addToast, loadDemoData, supabaseEnabled]
  );

  const resetDemoData = useCallback(() => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(DEMO_STORAGE_KEY);
    }
    loadDemoData(false);
    addToast({
      type: 'success',
      title: 'Dados de demonstração restaurados',
      description: 'Os cinco produtos fictícios e presets originais foram recarregados.',
    });
  }, [addToast, loadDemoData]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        try {
          const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
          });
          const data = (await res.json()) as {
            error?: string;
            user?: AuthUser;
            tenant?: {
              organization: Organization;
              channels: SalesChannel[];
              fixedCosts: FixedCost[];
              products: Product[];
              priceAdjustments: PriceAdjustmentLog[];
              reconciliations: ReconciliationResult[];
            };
          };
          if (!res.ok || !data.user || !data.tenant) {
            return { error: data.error || 'E-mail ou senha incorretos.' };
          }
          if (typeof window !== 'undefined') {
            localStorage.removeItem(DEMO_ACTIVE_KEY);
          }
          setIsDemoMode(false);
          setUser(data.user);
          setOrganization(data.tenant.organization);
          setChannels(data.tenant.channels ?? []);
          setFixedCosts(data.tenant.fixedCosts ?? []);
          setProducts(data.tenant.products ?? []);
          setPriceAdjustments(data.tenant.priceAdjustments ?? []);
          setReconciliations(data.tenant.reconciliations ?? []);
          addToast({
            type: 'success',
            title: 'Bem-vindo de volta!',
            description: `Conectado como ${data.user.email}`,
          });
          return { error: null };
        } catch {
          return { error: 'Falha de conexão ao entrar. Tente novamente.' };
        }
      }

      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error || !data.user || data.user.is_anonymous || !data.session) {
          return { error: formatSupabaseError(error) };
        }

        if (typeof window !== 'undefined') {
          localStorage.removeItem(DEMO_ACTIVE_KEY);
        }
        clearIdentity(false);
        verifiedUserId.current = data.user.id;
        setIsLoading(true);
        setIsDemoMode(false);
        setUser({ id: data.user.id, email: data.user.email ?? email });
        await fetchSupabaseTenantData(data.user.id);
        if (verifiedUserId.current === data.user.id) setIsLoading(false);
        addToast({
          type: 'success',
          title: 'Bem-vindo de volta!',
          description: `Conectado como ${data.user.email}`,
        });
        return { error: null };
      } catch (err) {
        return { error: formatSupabaseError(err) };
      }
    },
    [addToast, clearIdentity, fetchSupabaseTenantData]
  );

  const signUp = useCallback(
    async (email: string, password: string, companyName: string) => {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        try {
          const res = await fetch('/api/auth/signup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email,
              password,
              companyName: companyName || 'Minha Empresa',
            }),
          });
          const data = (await res.json()) as {
            error?: string;
            user?: AuthUser;
            tenant?: {
              organization: Organization;
              channels: SalesChannel[];
              fixedCosts: FixedCost[];
              products: Product[];
              priceAdjustments: PriceAdjustmentLog[];
              reconciliations: ReconciliationResult[];
            };
          };
          if (!res.ok || !data.user || !data.tenant) {
            return {
              error: data.error || 'Não foi possível criar sua conta.',
            };
          }
          if (typeof window !== 'undefined') {
            localStorage.removeItem(DEMO_ACTIVE_KEY);
          }
          setIsDemoMode(false);
          setUser(data.user);
          setOrganization(data.tenant.organization);
          setChannels(data.tenant.channels ?? []);
          setFixedCosts(data.tenant.fixedCosts ?? []);
          setProducts(data.tenant.products ?? []);
          setPriceAdjustments(data.tenant.priceAdjustments ?? []);
          setReconciliations(data.tenant.reconciliations ?? []);
          addToast({
            type: 'success',
            title: 'Conta criada com sucesso!',
            description: 'Configure seu perfil fiscal para começar.',
          });
          return { error: null };
        } catch {
          return { error: 'Falha de conexão ao cadastrar. Tente novamente.' };
        }
      }

      try {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { company_name: companyName || 'Minha Empresa' },
            // Volta para o mesmo site (local ou público) após confirmar o e-mail.
            emailRedirectTo:
              typeof window !== 'undefined'
                ? `${window.location.origin}/entrar`
                : undefined,
          },
        });

        if (error) {
          return { error: formatSupabaseError(error) };
        }

        if (data.session && data.user && !data.user.is_anonymous) {
          if (typeof window !== 'undefined') {
            localStorage.removeItem(DEMO_ACTIVE_KEY);
          }
          clearIdentity(false);
          verifiedUserId.current = data.user.id;
          setIsLoading(true);
          setIsDemoMode(false);
          setUser({ id: data.user.id, email: data.user.email ?? email });
          await fetchSupabaseTenantData(data.user.id);
          if (verifiedUserId.current === data.user.id) setIsLoading(false);
          addToast({
            type: 'success',
            title: 'Conta criada com sucesso!',
            description: 'Vamos configurar seu perfil fiscal em 30 segundos.',
          });
          return { error: null };
        }

        addToast({
          type: 'info',
          title: 'Verifique seu e-mail',
          description:
            'Enviamos um link de confirmação para ativar sua conta.',
        });
        return { error: null, needsEmailConfirmation: true };
      } catch (err) {
        return { error: formatSupabaseError(err) };
      }
    },
    [addToast, clearIdentity, fetchSupabaseTenantData]
  );

  const signOut = useCallback(async (): Promise<boolean> => {
    const supabase = createSupabaseBrowserClient();
    try {
      if (supabase) {
        const {error} = await supabase.auth.signOut();
        if (error) throw error;
      } else if (!isDemoMode) {
        const response = await fetch('/api/auth/logout',{method:'POST'});
        if (!response.ok) throw new Error('Não foi possível encerrar a sessão.');
      }
    } catch (error) {
      addToast({type:'error',title:'Não foi possível sair',description:formatSupabaseError(error)});
      return false;
    }
    clearIdentity();
    addToast({type:'info',title:'Sessão encerrada'});
    return true;
  }, [addToast, clearIdentity, isDemoMode]);

  const signInWithGoogle = useCallback(async (next?: string) => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return {error:'Login com Google requer Supabase configurado neste ambiente.'};
    try {
      const callback = new URL('/auth/callback',window.location.origin);
      if(next) callback.searchParams.set('next',next);
      const {error} = await supabase.auth.signInWithOAuth({provider:'google', options:{redirectTo:callback.toString()}});
      return {error:error ? formatSupabaseError(error) : null};
    } catch(err) { return {error:formatSupabaseError(err)}; }
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { error: 'Informe um endereço de e-mail válido.' };
    }
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      return {
        error:
          'Recuperação de senha por e-mail está disponível com Supabase ativo.',
      };
    }
    try {
      const redirectTo =
        typeof window !== 'undefined'
          ? `${window.location.origin}/redefinir-senha`
          : undefined;
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo,
      });
      if (error) {
        return { error: formatSupabaseError(error) };
      }
      return { error: null };
    } catch (err) {
      return { error: formatSupabaseError(err) };
    }
  }, []);

  const updatePassword = useCallback(
    async (newPassword: string) => {
      if (!newPassword || newPassword.length < 6) {
        return { error: 'A senha precisa ter pelo menos 6 caracteres.' };
      }
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        return { error: 'Redefinição de senha requer Supabase configurado.' };
      }
      try {
        const { error } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (error) {
          return { error: formatSupabaseError(error) };
        }
        addToast({
          type: 'success',
          title: 'Senha atualizada!',
          description: 'Sua nova senha já está ativa.',
        });
        return { error: null };
      } catch (err) {
        return { error: formatSupabaseError(err) };
      }
    },
    [addToast]
  );

  const billingOrgId = organization?.id;
  const refreshOrganizationPlan = useCallback(async (): Promise<PlanTier | null> => {
    if (!billingOrgId || isDemoMode) return null;
    try {
      const client = createSupabaseBrowserClient();
      const session = (await client?.auth.getSession())?.data.session;
      if (!session) return null;
      const res = await fetch(
        `/api/billing/status?organizationId=${encodeURIComponent(billingOrgId)}`,
        { cache: 'no-store', headers: {Authorization:'Bearer '+session.access_token} }
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        planTier?: PlanTier | null;
        subscribedPlanTier?: PlanTier | null;
        billingCycle?: Organization['billing_cycle'];
        subscriptionStatus?: Organization['subscription_status'] | null;
        currentPeriodEnd?: string | null;
      };
      if (data.planTier) {
        setOrganization(prev => {
          if (!prev || prev.id !== billingOrgId) return prev;
          const nextStatus = data.subscriptionStatus || prev.subscription_status;
          const nextEnd = data.currentPeriodEnd ?? null;
          const nextTier = data.subscribedPlanTier ?? data.planTier!;
          const nextCycle = data.billingCycle ?? null;
          if (prev.plan_tier === nextTier && prev.subscription_status === nextStatus && prev.current_period_end === nextEnd && prev.billing_cycle === nextCycle) return prev;
          return {...prev, plan_tier:nextTier, subscription_status:nextStatus, current_period_end:nextEnd,billing_cycle:nextCycle};
        });
      }
      return data.planTier ?? null;
    } catch {
      return null;
    }
  }, [billingOrgId, isDemoMode]);

  useEffect(() => {
    if (!user?.id || !billingOrgId || isDemoMode) return;
    let lastCheck = 0;
    const recover = () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastCheck < 30_000) return;
      lastCheck = Date.now();
      void refreshOrganizationPlan();
    };
    recover();
    window.addEventListener('focus', recover);
    document.addEventListener('visibilitychange', recover);
    return () => {
      window.removeEventListener('focus', recover);
      document.removeEventListener('visibilitychange', recover);
    };
  }, [user?.id, billingOrgId, isDemoMode, refreshOrganizationPlan]);

  const switchOrganization = useCallback(
    async (orgId: string) => {
      if (!user || !supabaseEnabled || orgId === organization?.id) return;
      await fetchSupabaseTenantData(user.id, orgId);
      addToast({
        type: 'success',
        title: 'Unidade alterada',
        description: 'Dados da organização selecionada carregados.',
      });
    },
    [addToast, fetchSupabaseTenantData, organization?.id, supabaseEnabled, user]
  );

  const createOrganization = useCallback(
    async (payload: {
      name: string;
      business_type: BusinessType;
      tax_regime: TaxRegime;
      default_tax_rate: number;
    }): Promise<{ error: string | null }> => {
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (session?.access_token) {
            headers.Authorization = `Bearer ${session.access_token}`;
          }
        }

        const res = await fetch('/api/organizations', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          error?: string;
          organization?: Organization;
          channels?: SalesChannel[];
        };

        if (!res.ok || !data.organization) {
          return {
            error: data.error || 'Não foi possível criar a empresa.',
          };
        }

        const createdOrg: Organization = {
          ...data.organization,
          default_tax_rate: Number(data.organization.default_tax_rate),
          monthly_sales_estimate: Number(
            data.organization.monthly_sales_estimate || 400
          ),
          exports_used_this_month: Number(
            data.organization.exports_used_this_month || 0
          ),
        };

        const createdChannels: SalesChannel[] = (data.channels ?? []).map(
          (c) => ({
            ...c,
            commission_rate: Number(c.commission_rate),
            payment_fee_rate: Number(c.payment_fee_rate),
            anticipation_fee_rate: Number(c.anticipation_fee_rate),
            fixed_fee: Number(c.fixed_fee),
          })
        );

        setOrganizations((prev) => {
          const exists = prev.some((o) => o.id === createdOrg.id);
          return exists ? prev : [...prev, createdOrg];
        });
        setOrganization(createdOrg);
        setChannels(createdChannels);
        setFixedCosts([]);
        setProducts([]);
        setPriceAdjustments([]);
        setReconciliations([]);
        if (typeof window !== 'undefined') {
          localStorage.setItem('margemcerta_active_org_v1', createdOrg.id);
        }

        addToast({
          type: 'success',
          title: 'Empresa criada com sucesso!',
          description: `${createdOrg.name} já está ativa com os 12 canais configurados.`,
        });
        return { error: null };
      } catch {
        return { error: 'Falha de conexão ao criar empresa.' };
      }
    },
    [addToast]
  );

  const deleteAccount = useCallback(async (): Promise<{
    error: string | null;
  }> => {
    try {
      const res = await fetch('/api/account', { method: 'DELETE' });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        return {
          error:
            data.error ||
            'Não foi possível excluir sua conta. Tente novamente.',
        };
      }
      await signOut();
      return { error: null };
    } catch {
      return { error: 'Falha de conexão ao excluir sua conta.' };
    }
  }, [signOut]);

  const updateOrganization = useCallback(
    async (patch: Partial<Organization>) => {
      if (!organization) return;
      const updated = { ...organization, ...patch };
      if (!isDemoMode) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          try {
            const { error } = await supabase
              .from('organizations')
              .update({ ...patch, updated_at: new Date().toISOString() })
              .eq('id', organization.id).select('id').single();
            if (error) {
              addToast({
                type: 'error',
                title: 'Erro ao salvar organização',
                description: formatSupabaseError(error),
              });
              return;
            }
          } catch (err) {
            addToast({
              type: 'error',
              title: 'Erro de conexão',
              description: formatSupabaseError(err),
            });
            return;
          }
        }
      }
      setOrganization(updated);

      addToast({ type: 'success', title: 'Configurações atualizadas' });
    },
    [addToast, isDemoMode, organization]
  );

  const completeOnboarding = useCallback(
    async (payload: {
      name: string;
      business_type: BusinessType;
      tax_regime: TaxRegime;
      default_tax_rate: number;
    }) => {
      await updateOrganization({
        ...payload,
        onboarding_completed: true,
      });
    },
    [updateOrganization]
  );

  const recordPriceAdjustments = useCallback(
    async (
      entries: Array<{
        product_id: string;
        product_name: string;
        previous_price: number;
        new_price: number;
        reason: string;
      }>
    ) => {
      if (!organization || entries.length === 0) return;
      const now = new Date().toISOString();

      const logs: PriceAdjustmentLog[] = entries.map((e) => ({
        ...e,
        id: generateId('adj'),
        organization_id: organization.id,
        created_at: now,
      }));

      setPriceAdjustments((prev) => [...logs, ...prev].slice(0, 100));

      if (!isDemoMode) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          try {
            await supabase.from('price_adjustments').insert(
              entries.map((e) => ({
                organization_id: organization.id,
                product_id: e.product_id,
                product_name: e.product_name,
                previous_price: e.previous_price,
                new_price: e.new_price,
                reason: e.reason,
              }))
            );
          } catch {
            // Non-blocking audit log fallback
          }
        }
      }
    },
    [isDemoMode, organization]
  );

  const addProduct = useCallback(
    async (
      input: Omit<
        Product,
        'id' | 'organization_id' | 'created_at' | 'updated_at'
      >
    ): Promise<Product | null> => {
      if (!organization) return null;

      const allowed = await checkBackendEntitlement('create_product', 1);
      if (!allowed) return null;

      if (
        isDemoMode || !supabaseEnabled
      ) {
        const created: Product = {
          ...input,
          id: generateId('prod'),
          organization_id: organization.id,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        setProducts((prev) => [created, ...prev]);
        addToast({
          type: 'success',
          title: 'Produto salvo no catálogo',
          description: created.name,
        });
        return created;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) return null;

      try {
        const { data, error } = await supabase
          .from('products')
          .insert({ ...input, organization_id: organization.id })
          .select()
          .single();

        if (error || !data) {
          addToast({
            type: 'error',
            title: 'Erro ao salvar produto',
            description: formatSupabaseError(error),
          });
          return null;
        }

        const created: Product = {
          ...data,
          cmv: Number(data.cmv),
          packaging_cost: Number(data.packaging_cost),
          labor_cost: Number(data.labor_cost),
          paid_traffic_cost: Number(data.paid_traffic_cost ?? 0),
          commission_rate: Number(data.commission_rate),
          payment_fee_rate: Number(data.payment_fee_rate),
          anticipation_fee_rate: Number(data.anticipation_fee_rate),
          fixed_fee: Number(data.fixed_fee),
          tax_rate: Number(data.tax_rate),
          selling_price: Number(data.selling_price),
          desired_margin: Number(data.desired_margin),
          monthly_units_sold: Number(data.monthly_units_sold),
        };

        setProducts((prev) => [created, ...prev]);
        addToast({
          type: 'success',
          title: 'Produto salvo no catálogo',
          description: created.name,
        });
        return created;
      } catch (err) {
        addToast({
          type: 'error',
          title: 'Erro de conexão',
          description: formatSupabaseError(err),
        });
        return null;
      }
    },
    [addToast, checkBackendEntitlement, isDemoMode, organization, supabaseEnabled]
  );

  const updateProduct = useCallback(
    async (id: string, patch: Partial<Product>, adjustmentReason?: string) => {
      const existing = products.find((p) => p.id === id);

      if (!isDemoMode) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          try {
            const { error } = await supabase
              .from('products')
              .update({ ...patch, updated_at: new Date().toISOString() })
              .eq('id', id).select('id').single();
            if (error) {
              addToast({
                type: 'error',
                title: 'Erro ao atualizar produto',
                description: formatSupabaseError(error),
              });
              return false;
            }
          } catch (err) {
            addToast({
              type: 'error',
              title: 'Erro de conexão',
              description: formatSupabaseError(err),
            });
            return false;
          }
        }
      }
      setProducts((prev) =>
        prev.map((p) =>
          p.id === id
            ? { ...p, ...patch, updated_at: new Date().toISOString() }
            : p
        )
      );

      if (
        existing &&
        typeof patch.selling_price === 'number' &&
        Math.abs(patch.selling_price - existing.selling_price) >= 0.01
      ) {
        await recordPriceAdjustments([
          {
            product_id: existing.id,
            product_name: existing.name,
            previous_price: existing.selling_price,
            new_price: patch.selling_price,
            reason: adjustmentReason || 'Edição manual de preço',
          },
        ]);
      }

      addToast({ type: 'success', title: 'Produto atualizado' });
      return true;
    },
    [addToast, isDemoMode, products, recordPriceAdjustments]
  );

  const bulkUpdateProducts = useCallback(
    async (updates: Array<{ id: string; patch: Partial<Product> }>, reason = 'Aplicar preço sugerido em lote'): Promise<number> => {
      let completed = 0;
      for (const {id, patch} of updates) {
        if (await updateProduct(id, patch, reason)) completed++;
      }
      return completed;
    }, [updateProduct]
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      const target = products.find((p) => p.id === id);
      if (!isDemoMode) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          try {
            const { error } = await supabase
              .from('products')
              .delete()
              .eq('id', id).select('id').single();
            if (error) {
              addToast({
                type: 'error',
                title: 'Erro ao excluir produto',
                description: formatSupabaseError(error),
              });
              return;
            }
          } catch (err) {
            addToast({
              type: 'error',
              title: 'Erro de conexão',
              description: formatSupabaseError(err),
            });
            return;
          }
        }
      }
      setProducts((prev) => prev.filter((p) => p.id !== id));

      addToast({
        type: 'success',
        title: 'Produto excluído',
        description: target?.name,
      });
    },
    [addToast, isDemoMode, products]
  );

  const bulkDeleteProducts = useCallback(async (ids: string[]): Promise<string[]> => {
    const orgId = organization?.id;
    if (!orgId) return [];
    const requested = new Set(ids);
    const targets = products.filter(p => p.organization_id === orgId && requested.has(p.id)).map(p => p.id);
    if (!targets.length) return [];
    const deleted = new Set<string>();
    if (isDemoMode) {
      targets.forEach(id => deleted.add(id));
    } else {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        addToast({type:'error',title:'Exclusão indisponível',description:'Não foi possível conectar ao banco. Nenhum produto foi removido.'});
        return [];
      }
      // Limit request size and rely on tenant RLS plus the explicit organization filter.
      for (let i = 0; i < targets.length; i += 100) {
        try {
          const {data, error} = await supabase.from('products').delete().eq('organization_id', orgId).in('id', targets.slice(i,i+100)).select('id');
          if (error) break;
          for (const row of data ?? []) deleted.add(row.id);
        } catch { break; }
      }
    }
    setProducts(prev => prev.filter(p => p.organization_id !== orgId || !deleted.has(p.id)));
    addToast({type:deleted.size === targets.length?'success':'error',title:`${deleted.size} de ${targets.length} produtos excluídos`,description:deleted.size === targets.length?'Catálogo atualizado.':'Os produtos não confirmados continuam no catálogo. Tente novamente.'});
    return [...deleted];
  }, [organization?.id, products, isDemoMode, addToast]);

  const bulkImportProducts = useCallback(
    async (
      items: Array<
        Omit<Product, 'id' | 'organization_id' | 'created_at' | 'updated_at'>
      >
    ): Promise<number> => {
      if (!organization || items.length === 0) return 0;

      const allowed = await checkBackendEntitlement(
        'import_products',
        items.length
      );
      if (!allowed) return 0;

      if (
        isDemoMode || !supabaseEnabled
      ) {
        const created = items.map((item) => ({
          ...item,
          id: generateId('prod'),
          organization_id: organization.id,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }));
        setProducts((prev) => [...created, ...prev]);
        addToast({
          type: 'success',
          title: `${created.length} produtos importados`,
          description: 'Catálogo atualizado com recálculo automático de margens.',
        });
        return created.length;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) return 0;

      try {
        // PostgREST bulk inserts expect the same keys on every row. Keep mixed
        // general, semijoias and specialized worksheets compatible.
        const includeNiche=items.some(item=>item.niche_cost!==undefined);
        const payload = items.map((item) => ({
          ...item,
          semijewelry_cost:item.semijewelry_cost??null,
          paid_traffic_cost:item.paid_traffic_cost??0,
          ...(includeNiche?{niche_cost:item.niche_cost??null}:{}),
          organization_id: organization.id,
        }));

        const { data, error } = await supabase
          .from('products')
          .insert(payload)
          .select();

        if (error || !data) {
          addToast({
            type: 'error',
            title: 'Erro ao importar CSV',
            description: formatSupabaseError(error),
          });
          return 0;
        }

        const normalized: Product[] = data.map((p) => ({
          ...p,
          cmv: Number(p.cmv),
          packaging_cost: Number(p.packaging_cost),
          labor_cost: Number(p.labor_cost),
                paid_traffic_cost: Number(p.paid_traffic_cost ?? 0),
          commission_rate: Number(p.commission_rate),
          payment_fee_rate: Number(p.payment_fee_rate),
          anticipation_fee_rate: Number(p.anticipation_fee_rate),
          fixed_fee: Number(p.fixed_fee),
          tax_rate: Number(p.tax_rate),
          selling_price: Number(p.selling_price),
          desired_margin: Number(p.desired_margin),
          monthly_units_sold: Number(p.monthly_units_sold),
        }));

        setProducts((prev) => [...normalized, ...prev]);
        addToast({
          type: 'success',
          title: `${normalized.length} produtos importados`,
        });
        return normalized.length;
      } catch (err) {
        addToast({
          type: 'error',
          title: 'Erro ao importar CSV',
          description: formatSupabaseError(err),
        });
        return 0;
      }
    },
    [addToast, checkBackendEntitlement, isDemoMode, organization, supabaseEnabled]
  );

  const addChannel = useCallback(
    async (input: Omit<SalesChannel, 'id' | 'organization_id'>) => {
      if (!organization) return;

      if (
        isDemoMode || !supabaseEnabled
      ) {
        const created: SalesChannel = {
          ...input,
          id: generateId('ch'),
          organization_id: organization.id,
        };
        setChannels((prev) => [...prev, created]);
        addToast({
          type: 'success',
          title: 'Canal de venda adicionado',
          description: created.name,
        });
        return;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      try {
        const { data, error } = await supabase
          .from('sales_channels')
          .insert({ ...input, organization_id: organization.id })
          .select()
          .single();

        if (error || !data) {
          addToast({
            type: 'error',
            title: 'Erro ao adicionar canal',
            description: formatSupabaseError(error),
          });
          return;
        }

        setChannels((prev) => [
          ...prev,
          {
            ...data,
            commission_rate: Number(data.commission_rate),
            payment_fee_rate: Number(data.payment_fee_rate),
            anticipation_fee_rate: Number(data.anticipation_fee_rate),
            fixed_fee: Number(data.fixed_fee),
          },
        ]);
        addToast({
          type: 'success',
          title: 'Canal de venda adicionado',
          description: data.name,
        });
      } catch (err) {
        addToast({
          type: 'error',
          title: 'Erro ao adicionar canal',
          description: formatSupabaseError(err),
        });
      }
    },
    [addToast, isDemoMode, organization, supabaseEnabled]
  );

  const updateChannel = useCallback(
    async (id: string, patch: Partial<SalesChannel>) => {
      if (!isDemoMode) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          try {
            const { error } = await supabase
              .from('sales_channels')
              .update(patch)
              .eq('id', id).select('id').single();
            if (error) {
              addToast({
                type: 'error',
                title: 'Erro ao atualizar canal',
                description: formatSupabaseError(error),
              });
              return;
            }
          } catch (err) {
            addToast({
              type: 'error',
              title: 'Erro ao atualizar canal',
              description: formatSupabaseError(err),
            });
            return;
          }
        }
      }
      setChannels((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
      );
      addToast({ type: 'success', title: 'Preset de canal atualizado' });
    },
    [addToast, isDemoMode]
  );

  const deleteChannel = useCallback(
    async (id: string) => {
      if (!isDemoMode) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          try {
            const { error } = await supabase
              .from('sales_channels')
              .delete()
              .eq('id', id).select('id').single();
            if (error) {
              addToast({
                type: 'error',
                title: 'Erro ao remover canal',
                description: formatSupabaseError(error),
              });
              return;
            }
          } catch (err) {
            addToast({
              type: 'error',
              title: 'Erro ao remover canal',
              description: formatSupabaseError(err),
            });
            return;
          }
        }
      }
      setChannels((prev) => prev.filter((c) => c.id !== id));
      addToast({ type: 'success', title: 'Canal removido' });
    },
    [addToast, isDemoMode]
  );

  const addFixedCost = useCallback(
    async (input: Omit<FixedCost, 'id' | 'organization_id'>) => {
      if (!organization) return;

      if (
        isDemoMode || !supabaseEnabled
      ) {
        const created: FixedCost = {
          ...input,
          id: generateId('fc'),
          organization_id: organization.id,
        };
        setFixedCosts((prev) => [...prev, created]);
        addToast({
          type: 'success',
          title: 'Custo fixo adicionado',
          description: created.name,
        });
        return;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) return;
      try {
        const { data, error } = await supabase
          .from('fixed_costs')
          .insert({ ...input, organization_id: organization.id })
          .select()
          .single();

        if (error || !data) {
          addToast({
            type: 'error',
            title: 'Erro ao adicionar custo fixo',
            description: formatSupabaseError(error),
          });
          return;
        }

        setFixedCosts((prev) => [
          ...prev,
          { ...data, monthly_amount: Number(data.monthly_amount) },
        ]);
        addToast({
          type: 'success',
          title: 'Custo fixo adicionado',
          description: data.name,
        });
      } catch (err) {
        addToast({
          type: 'error',
          title: 'Erro ao adicionar custo fixo',
          description: formatSupabaseError(err),
        });
      }
    },
    [addToast, isDemoMode, organization, supabaseEnabled]
  );

  const updateFixedCost = useCallback(
    async (id: string, patch: Partial<FixedCost>) => {
      if (!isDemoMode) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          try {
            const { error } = await supabase
              .from('fixed_costs')
              .update(patch)
              .eq('id', id).select('id').single();
            if (error) {
              addToast({
                type: 'error',
                title: 'Erro ao atualizar custo fixo',
                description: formatSupabaseError(error),
              });
              return;
            }
          } catch (err) {
            addToast({
              type: 'error',
              title: 'Erro ao atualizar custo fixo',
              description: formatSupabaseError(err),
            });
            return;
          }
        }
      }
      setFixedCosts((prev) =>
        prev.map((fc) => (fc.id === id ? { ...fc, ...patch } : fc))
      );
      addToast({ type: 'success', title: 'Custo fixo atualizado' });
    },
    [addToast, isDemoMode]
  );

  const deleteFixedCost = useCallback(
    async (id: string) => {
      if (!isDemoMode) {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          try {
            const { error } = await supabase
              .from('fixed_costs')
              .delete()
              .eq('id', id).select('id').single();
            if (error) {
              addToast({
                type: 'error',
                title: 'Erro ao excluir custo fixo',
                description: formatSupabaseError(error),
              });
              return;
            }
          } catch (err) {
            addToast({
              type: 'error',
              title: 'Erro ao excluir custo fixo',
              description: formatSupabaseError(err),
            });
            return;
          }
        }
      }
      setFixedCosts((prev) => prev.filter((fc) => fc.id !== id));
      addToast({ type: 'success', title: 'Custo fixo excluído' });
    },
    [addToast, isDemoMode]
  );

  const totalMonthlyFixedCosts = useMemo(
    () =>
      fixedCosts
        .filter((f) => f.active)
        .reduce((acc, item) => acc + (Number(item.monthly_amount) || 0), 0),
    [fixedCosts]
  );

  const allocatedFixedCostPerUnit = useMemo(() => {
    if (!organization?.include_fixed_cost_allocation) return 0;
    const totalSold = products.reduce(
      (sum, p) => sum + (Number(p.monthly_units_sold) || 0),
      0
    );
    const divisor = Math.max(
      totalSold,
      organization.monthly_sales_estimate || 1
    );
    return totalMonthlyFixedCosts / divisor;
  }, [organization, products, totalMonthlyFixedCosts]);

  const value: AppContextValue = {
    user,
    canAccessAdmin,
    adminCommercialOperator: canAccessAdmin && adminRole==='trainee',
    adminIdentity: canAccessAdmin?adminIdentity:null,
    isDemoMode,
    isAuthenticated: Boolean(user || isDemoMode),
    isLoading,
    supabaseEnabled,
    theme,
    themePreference,
    setThemePreference,
    toggleTheme,
    organization,
    activePlanTier,
    planLimits,
    activatePlan,
    channels,
    fixedCosts,
    products,
    priceAdjustments,
    reconciliations,
    saveReconciliation,
    demoExportsUsed,
    demoLimits: DEMO_LIMITS,
    trackExport,
    leadModalOpen,
    leadModalPlan,
    openLeadModal,
    closeLeadModal,
    submitCommercialLead,
    totalMonthlyFixedCosts,
    allocatedFixedCostPerUnit,
    toasts,
    addToast,
    removeToast,
    enterDemoMode,
    resetDemoData,
    signIn,
    signInWithGoogle,
    requestPasswordReset,
    updatePassword,
    signUp,
    signOut,
    deleteAccount,
    refreshOrganizationPlan,
    organizations,
    switchOrganization,
    createOrganization,
    completeOnboarding,
    updateOrganization,
    addProduct,
    updateProduct,
    bulkUpdateProducts,
    deleteProduct,
    bulkDeleteProducts,
    bulkImportProducts,
    addChannel,
    updateChannel,
    deleteChannel,
    addFixedCost,
    updateFixedCost,
    deleteFixedCost,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp deve ser usado dentro de AppProvider');
  }
  return ctx;
}
