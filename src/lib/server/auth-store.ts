import crypto from 'crypto';
import fs from 'fs';
import { DEMO_CHANNELS } from '@/lib/demo-data';
import type {
  FixedCost,
  Organization,
  PriceAdjustmentLog,
  Product,
  SalesChannel,
} from '@/lib/types';
import type { ReconciliationResult } from '@/lib/reconciliation';

export const SESSION_COOKIE_NAME = 'mc_session';

export function isLegacyAuthEnabled(): boolean {
  return process.env.NODE_ENV !== 'production' && process.env.VERCEL_ENV !== 'production' && process.env.VERCEL_ENV !== 'preview' && !process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
}

export interface StoredUser {
  id: string;
  email: string;
  name: string;
  organizationId: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

export interface TenantSnapshot {
  organization: Organization;
  channels: SalesChannel[];
  fixedCosts: FixedCost[];
  products: Product[];
  priceAdjustments: PriceAdjustmentLog[];
  reconciliations: ReconciliationResult[];
}

interface AuthDbFile {
  users: StoredUser[];
  tenants: Record<string, TenantSnapshot>;
}

const DB_PATH = '/tmp/margemcerta-auth-db.json';
const SESSION_SECRET = process.env.AUTH_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

let memoryDb: AuthDbFile | null = null;

function loadDb(): AuthDbFile {
  if (memoryDb) return memoryDb;
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as AuthDbFile;
      if (parsed && Array.isArray(parsed.users) && parsed.tenants) {
        memoryDb = parsed;
        return memoryDb;
      }
    }
  } catch {
    // Initialize fresh DB below
  }
  memoryDb = { users: [], tenants: {} };
  return memoryDb;
}

function saveDb(db: AuthDbFile): void {
  memoryDb = db;
  try {
    const tmpPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db), 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
  } catch {
    // Keep in-memory state if disk is read-only
  }
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(
  password: string,
  salt: string,
  expectedHash: string
): boolean {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function createSessionToken(payload: {
  userId: string;
  email: string;
  organizationId: string;
}): string {
  if (!isLegacyAuthEnabled()) throw new Error("Legacy authentication disabled");
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 30; // 30 days
  const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): {
  userId: string;
  email: string;
  organizationId: string;
} | null {
  if (!isLegacyAuthEnabled()) return null;
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expBuf)
  ) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8')
    ) as {
      userId?: string;
      email?: string;
      organizationId?: string;
      exp?: number;
    };
    if (!decoded.userId || !decoded.email || !decoded.organizationId) {
      return null;
    }
    if (decoded.exp && Date.now() > decoded.exp) {
      return null;
    }
    return {
      userId: decoded.userId,
      email: decoded.email,
      organizationId: decoded.organizationId,
    };
  } catch {
    return null;
  }
}

function buildInitialTenant(
  organizationId: string,
  companyName: string
): TenantSnapshot {
  const organization: Organization = {
    id: organizationId,
    name: companyName || 'Minha Empresa',
    business_type: 'delivery',
    tax_regime: 'simples_nacional',
    default_tax_rate: 6.0,
    include_fixed_cost_allocation: false,
    monthly_sales_estimate: 400,
    onboarding_completed: false,
    plan_tier: 'essencial',
    subscription_status: 'active',
  };

  const channels: SalesChannel[] = DEMO_CHANNELS.map((ch) => ({
    ...ch,
    id: `${organizationId}-${ch.slug}`,
    organization_id: organizationId,
  }));

  return {
    organization,
    channels,
    fixedCosts: [],
    products: [],
    priceAdjustments: [],
    reconciliations: [],
  };
}

export function registerUser(input: {
  email: string;
  password: string;
  companyName: string;
}):
  | { ok: true; user: { id: string; email: string; name: string }; tenant: TenantSnapshot }
  | { ok: false; status: number; error: string } {
  const normalizedEmail = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return { ok: false, status: 400, error: 'Informe um e-mail válido.' };
  }
  if (!input.password || input.password.length < 6) {
    return {
      ok: false,
      status: 400,
      error: 'A senha precisa ter pelo menos 6 caracteres.',
    };
  }

  const db = loadDb();
  const exists = db.users.some((u) => u.email === normalizedEmail);
  if (exists) {
    return {
      ok: false,
      status: 409,
      error: 'Este e-mail já está cadastrado. Faça login para acessar.',
    };
  }

  const userId = `usr_${crypto.randomUUID()}`;
  const organizationId = `org_${crypto.randomUUID()}`;
  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(input.password, salt);
  const companyName = input.companyName.trim() || 'Minha Empresa';

  const storedUser: StoredUser = {
    id: userId,
    email: normalizedEmail,
    name: companyName,
    organizationId,
    passwordSalt: salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  const tenant = buildInitialTenant(organizationId, companyName);
  db.users.push(storedUser);
  db.tenants[organizationId] = tenant;
  saveDb(db);

  return {
    ok: true,
    user: { id: userId, email: normalizedEmail, name: companyName },
    tenant,
  };
}

export function authenticateUser(input: {
  email: string;
  password: string;
}):
  | { ok: true; user: { id: string; email: string; name: string }; tenant: TenantSnapshot }
  | { ok: false; status: number; error: string } {
  const normalizedEmail = input.email.trim().toLowerCase();
  const db = loadDb();
  const user = db.users.find((u) => u.email === normalizedEmail);
  if (!user || !verifyPassword(input.password, user.passwordSalt, user.passwordHash)) {
    return { ok: false, status: 401, error: 'E-mail ou senha incorretos.' };
  }

  let tenant = db.tenants[user.organizationId];
  if (!tenant) {
    tenant = buildInitialTenant(user.organizationId, user.name);
    db.tenants[user.organizationId] = tenant;
    saveDb(db);
  }

  return {
    ok: true,
    user: { id: user.id, email: user.email, name: user.name },
    tenant,
  };
}

export function getTenantForSession(session: {
  userId: string;
  email: string;
  organizationId: string;
}): { user: { id: string; email: string }; tenant: TenantSnapshot } {
  const db = loadDb();
  let tenant = db.tenants[session.organizationId];
  if (!tenant) {
    tenant = buildInitialTenant(session.organizationId, 'Minha Empresa');
    db.tenants[session.organizationId] = tenant;
    saveDb(db);
  }
  return {
    user: { id: session.userId, email: session.email },
    tenant,
  };
}

export function saveTenantForSession(
  organizationId: string,
  snapshot: TenantSnapshot
): TenantSnapshot {
  const db = loadDb();
  const existingOrg = db.tenants[organizationId]?.organization;
  const sanitized: TenantSnapshot = {
    ...snapshot,
    organization: {
      ...snapshot.organization,
      id: organizationId,
      plan_tier: existingOrg?.plan_tier ?? 'essencial',
      subscription_status: existingOrg?.subscription_status ?? 'active',
      stripe_customer_id: existingOrg?.stripe_customer_id ?? null,
    },
  };
  db.tenants[organizationId] = sanitized;
  saveDb(db);
  return sanitized;
}

export function deleteUserBySession(session: {
  userId: string;
  organizationId: string;
}): void {
  const db = loadDb();
  db.users = db.users.filter((u) => u.id !== session.userId);
  delete db.tenants[session.organizationId];
  saveDb(db);
}
