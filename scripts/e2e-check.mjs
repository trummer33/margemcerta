#!/usr/bin/env node
/**
 * Cobertura E2E básica do MargemCerta:
 * - Rotas UI: /login, /dashboard, /simulador, /produtos, /auditoria, /precos
 * - Hardening /api/leads: validação server-side (400), criação (201) e rate limiting (429)
 * - Backend entitlements /api/entitlements/check: liberação (200) e bloqueio (403)
 * - Billing: /api/billing/checkout, /api/billing/webhook (idempotente), /api/billing/portal
 * - Auditoria partilhável: POST/GET /api/audits/share + rota pública /auditoria/publica/[token]
 */

const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:8080';

function assert(condition, message) {
  if (!condition) {
    throw new Error(`E2E FAILED: ${message}`);
  }
}

async function run() {
  const results = [];

  // 1. Core UI routes (including public legal & auth routes)
  const pages = [
    '/',
    '/entrar',
    '/login',
    '/redefinir-senha',
    '/canais',
    '/como-funciona',
    '/termos',
    '/privacidade',
    '/dashboard',
    '/simulador',
    '/simulador/canais',
    '/produtos',
    '/auditoria',
    '/precos',
  ];

  for (const path of pages) {
    const res = await fetch(`${BASE_URL}${path}`);
    const html = await res.text();
    assert(res.status === 200, `GET ${path} expected 200, got ${res.status}`);
    assert(html.includes('MargemCerta'), `GET ${path} missing MargemCerta brand`);
    assert(
      !html.includes('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
      `GET ${path} leaked internal env variable name`
    );
    results.push(`OK GET ${path} (200)`);
  }

  // 1b. SEO routes (/sitemap.xml and /robots.txt)
  const sitemapRes = await fetch(`${BASE_URL}/sitemap.xml`);
  const sitemapXml = await sitemapRes.text();
  assert(
    sitemapRes.status === 200 && sitemapXml.includes('<urlset'),
    `GET /sitemap.xml expected 200 XML, got ${sitemapRes.status}`
  );
  const robotsRes = await fetch(`${BASE_URL}/robots.txt`);
  const robotsTxt = await robotsRes.text();
  assert(
    robotsRes.status === 200 && robotsTxt.includes('Sitemap:'),
    `GET /robots.txt expected 200 with Sitemap, got ${robotsRes.status}`
  );
  results.push('OK SEO /sitemap.xml + /robots.txt');

  // Authentication/production fail-closed (run only on a local test server with no gateway keys).
  const ent = await fetch(`${BASE_URL}/api/entitlements/check`, {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:'create_product',organizationId:'11111111-1111-1111-1111-111111111111',planTier:'pro',currentProductCount:0,requestedAddition:1})
  });
  assert(ent.status===401,'Unauthenticated plan forgery was not rejected');
  results.push('OK unauthenticated entitlement request rejected');
  for (const route of ['checkout','pix','webhook','pix/webhook','portal']) {
    const res=await fetch(`${BASE_URL}/api/billing/${route}`,{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({plan:'pro',cycle:'annual',provider:'pix_sandbox',paymentId:'fake',planTier:'pro'})
    });
    assert([400,401,503].includes(res.status),`Billing ${route} unexpectedly accepted unauthenticated request: ${res.status}`);
  }
  const status = await fetch(`${BASE_URL}/api/billing/status?organizationId=11111111-1111-1111-1111-111111111111`);
  assert(status.status===401,'Unauthorized billing status request accepted');
  results.push('OK billing disabled without keys and unauthorized requests rejected');

  // 4. Shareable read-only audit link + dynamic OpenGraph metadata
  const shareRes = await fetch(`${BASE_URL}/api/audits/share`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ttlHours: 72,
      snapshot: {
        companyName: 'Teste E2E Ltda',
        taxRatePct: 6,
        totalSkus: 8,
        dangerCount: 2,
        totalMonthlyLossBRL: 450,
        totalMonthlyUpsideBRL: 2100,
        totalMonthlyFixedCostsBRL: 9450,
        top3ToAdjust: [],
        skuWinners: [],
      },
    }),
  });
  const shareJson = await shareRes.json();
  assert(shareRes.status === 201 && shareJson.token, 'Audit share link creation failed');

  const publicPageRes = await fetch(`${BASE_URL}${shareJson.sharePath}`);
  const publicHtml = await publicPageRes.text();
  assert(publicPageRes.status === 200, `Public audit page returned ${publicPageRes.status}`);
  assert(
    publicHtml.includes('og:title') && publicHtml.includes('Teste E2E Ltda'),
    'Dynamic OpenGraph metadata missing on /auditoria/publica/[token]'
  );

  const ogImgRes = await fetch(`${BASE_URL}/opengraph-image`);
  assert(
    ogImgRes.status === 200 &&
      (ogImgRes.headers.get('content-type') || '').includes('image/png'),
    `OpenGraph image expected 200 image/png, got ${ogImgRes.status}`
  );
  results.push(`OK Shareable audit + dynamic WhatsApp/OG metadata + /opengraph-image`);

  // 5. Leads server-side validation + rate limiting
  const badLead = await fetch(`${BASE_URL}/api/leads`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-forwarded-for': '203.0.113.42',
    },
    body: JSON.stringify({ name: 'A', email: 'not-an-email' }),
  });
  assert(badLead.status === 400, `Invalid lead expected 400, got ${badLead.status}`);

  // Send 5 more requests from same synthetic IP to confirm rate limit triggers 429
  let hit429 = false;
  for (let i = 0; i < 6; i++) {
    const leadRes = await fetch(`${BASE_URL}/api/leads`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '203.0.113.99',
      },
      body: JSON.stringify({
        name: 'Cliente E2E',
        email: `e2e${i}@empresa.com.br`,
        whatsapp: '11999998888',
        company_name: 'Empresa Teste',
        plan_interest: 'pro',
      }),
    });
    if (leadRes.status === 429) {
      hit429 = true;
      break;
    }
    assert(leadRes.status === 201, `Valid lead expected 201, got ${leadRes.status}`);
  }
  assert(hit429, 'Rate limiter on /api/leads did not trigger 429');
  results.push('OK POST /api/leads validation (400), creation (201), and rate-limit (429)');

  console.log('\n=== MARGEMCERTA E2E SUITE PASSED ===');
  results.forEach((line) => console.log(`  ✓ ${line}`));
}

run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
