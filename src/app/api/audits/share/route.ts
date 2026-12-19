import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  sharedAuditMemoryStore,
  type SharedAuditSnapshot,
} from '@/lib/server/audit-store';
import { checkRateLimit, getClientIp } from '@/lib/server/rate-limit';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`audit-share:${ip}`, 15, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Limite temporário de links gerados atingido. Tente em instantes.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
    );
  }

  let body: {
    organizationId?: string | null;
    ttlHours?: number;
    snapshot?: Partial<SharedAuditSnapshot>;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Dados do diagnóstico inválidos.' },
      { status: 400 }
    );
  }

  const raw = body.snapshot;
  if (!raw || !raw.companyName) {
    return NextResponse.json(
      { error: 'Resumo do diagnóstico incompleto.' },
      { status: 400 }
    );
  }

  // Strictly allowlist public-safe fields (never store internal IDs, emails, or admin flags)
  const sanitized: SharedAuditSnapshot = {
    companyName: String(raw.companyName).slice(0, 100),
    generatedAt: new Date().toISOString(),
    taxRatePct: Number(raw.taxRatePct) || 0,
    totalSkus: Math.max(0, Number(raw.totalSkus) || 0),
    dangerCount: Math.max(0, Number(raw.dangerCount) || 0),
    totalMonthlyLossBRL: Number(raw.totalMonthlyLossBRL) || 0,
    totalMonthlyUpsideBRL: Number(raw.totalMonthlyUpsideBRL) || 0,
    totalMonthlyFixedCostsBRL: Number(raw.totalMonthlyFixedCostsBRL) || 0,
    top3ToAdjust: Array.isArray(raw.top3ToAdjust)
      ? raw.top3ToAdjust.slice(0, 3).map((i) => ({
          name: String(i.name || '').slice(0, 100),
          channelName: String(i.channelName || '').slice(0, 60),
          units: Number(i.units) || 0,
          currentPrice: Number(i.currentPrice) || 0,
          idealPrice: i.idealPrice !== null ? Number(i.idealPrice) : null,
          currentMarginPct: Number(i.currentMarginPct) || 0,
          monthlyUpsideBRL: Number(i.monthlyUpsideBRL) || 0,
        }))
      : [],
    skuWinners: Array.isArray(raw.skuWinners)
      ? raw.skuWinners.slice(0, 50).map((s) => ({
          name: String(s.name || '').slice(0, 100),
          sku: String(s.sku || '').slice(0, 32),
          currentChannel: String(s.currentChannel || '').slice(0, 60),
          currentProfit: Number(s.currentProfit) || 0,
          currentMarginPct: Number(s.currentMarginPct) || 0,
          winningChannel: String(s.winningChannel || '').slice(0, 60),
          winningProfit: Number(s.winningProfit) || 0,
          winningMarginPct: Number(s.winningMarginPct) || 0,
          extraGainPerUnit: Number(s.extraGainPerUnit) || 0,
        }))
      : [],
  };

  const ttlHours = Math.min(168, Math.max(1, Number(body.ttlHours) || 72));
  const token = crypto.randomBytes(18).toString('base64url');
  const createdAt = new Date().toISOString();
  const expiresAt = new Date(
    Date.now() + ttlHours * 60 * 60 * 1000
  ).toISOString();

  sharedAuditMemoryStore.set(token, {
    token,
    payload: sanitized,
    createdAt,
    expiresAt,
  });

  const supabase = createSupabaseAdminClient();
  if (supabase) {
    try {
      const orgId =
        typeof body.organizationId === 'string' &&
        /^[0-9a-f-]{36}$/i.test(body.organizationId) &&
        body.organizationId !== '00000000-0000-0000-0000-000000000001'
          ? body.organizationId
          : null;

      await supabase.from('shared_audits').insert({
        token,
        organization_id: orgId,
        payload: sanitized,
        expires_at: expiresAt,
      });
    } catch {
      // Memory store still serves the link cleanly
    }
  }

  return NextResponse.json(
    {
      token,
      sharePath: `/auditoria/publica/${token}`,
      expiresAt,
    },
    { status: 201 }
  );
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = (searchParams.get('token') || '').trim();

  if (!token || !/^[A-Za-z0-9_-]{12,64}$/.test(token)) {
    return NextResponse.json(
      { error: 'Link de auditoria inválido.' },
      { status: 400 }
    );
  }

  const fromMemory = sharedAuditMemoryStore.get(token);
  if (fromMemory) {
    if (new Date(fromMemory.expiresAt).getTime() <= Date.now()) {
      sharedAuditMemoryStore.delete(token);
      return NextResponse.json(
        { error: 'Este link de auditoria expirou.' },
        { status: 410 }
      );
    }
    return NextResponse.json(fromMemory, { status: 200 });
  }

  const supabase = createSupabaseAdminClient();
  if (supabase) {
    try {
      const { data } = await supabase
        .from('shared_audits')
        .select('token, payload, expires_at, created_at')
        .eq('token', token)
        .maybeSingle();

      if (data) {
        if (new Date(data.expires_at).getTime() <= Date.now()) {
          return NextResponse.json(
            { error: 'Este link de auditoria expirou.' },
            { status: 410 }
          );
        }
        return NextResponse.json(
          {
            token: data.token,
            payload: data.payload,
            expiresAt: data.expires_at,
            createdAt: data.created_at,
          },
          { status: 200 }
        );
      }
    } catch {
      // Fall through to 404
    }
  }

  return NextResponse.json(
    { error: 'Diagnóstico não encontrado ou expirado.' },
    { status: 404 }
  );
}
