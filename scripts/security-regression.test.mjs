import { test, expect } from 'bun:test';
import crypto from 'node:crypto';
import { verifyMercadoPagoSignature } from '../src/lib/server/mp-signature';
import { getPlanEntitlements } from '../src/lib/plans';
import { isBillingSandboxEnabled } from '../src/lib/server/billing-mode';
const secret='only-test-secret';
const ts='1704908010';
const id='12345';
const requestId='test-request';
const signature=crypto.createHmac('sha256',secret).update('id:'+id+';request-id:'+requestId+';ts:'+ts+';').digest('hex');
function request(paymentId=id, sig=signature) { return new Request('https://example.test/webhook?data.id='+paymentId,{headers:{'x-request-id':requestId,'x-signature':'ts='+ts+',v1='+sig}}); }
test('accepts correct Mercado Pago signature',()=>expect(verifyMercadoPagoSignature(request(),secret)).toBe(true));
test('rejects modified payment id',()=>expect(verifyMercadoPagoSignature(request('54321'),secret)).toBe(false));
test('rejects missing or invalid hash',()=>expect(verifyMercadoPagoSignature(request(id,'bad'),secret)).toBe(false));
test('rejects wrong secret',()=>expect(verifyMercadoPagoSignature(request(),'another-secret')).toBe(false));
test('plan limits align with database migration',()=>{expect(getPlanEntitlements('demo').maxProducts).toBe(15);expect(getPlanEntitlements('demo').maxExportsPerMonth).toBe(5);expect(getPlanEntitlements('essencial').maxProducts).toBe(50);expect(getPlanEntitlements('essencial').maxExportsPerMonth).toBe(50);expect(getPlanEntitlements('pro').maxProducts).toBeNull();});

import { isLivePixEnabled, canConfirmLivePix } from '../src/lib/server/billing-mode';
test('pilot only permits the configured account',()=>{const before=process.env.BILLING_ENABLE_LIVE; const hashBefore=process.env.BILLING_PILOT_USER_SHA256; try {process.env.BILLING_ENABLE_LIVE='pilot';process.env.BILLING_PILOT_USER_SHA256=crypto.createHash('sha256').update('pilot@example.test').digest('hex');expect(isLivePixEnabled('pilot@example.test')).toBe(true);expect(isLivePixEnabled('other@example.test')).toBe(false);expect(isLivePixEnabled()).toBe(false);expect(canConfirmLivePix()).toBe(true);} finally {if(before===undefined)delete process.env.BILLING_ENABLE_LIVE;else process.env.BILLING_ENABLE_LIVE=before;if(hashBefore===undefined)delete process.env.BILLING_PILOT_USER_SHA256;else process.env.BILLING_PILOT_USER_SHA256=hashBefore;}});

import { matchesApprovedPix } from '../src/lib/server/pix-reconciliation';
const order={id:'00000000-0000-4000-8000-000000000001',provider_payment_id:'123',amount_cents:16900,test_mode:false};
const verified={id:123,external_reference:order.id,status:'approved',currency_id:'BRL',payment_method_id:'pix',live_mode:true,transaction_amount:169};
test('recovery accepts only the exact approved provider payment',()=>{
 expect(matchesApprovedPix(verified,order)).toBe(true);
 for (const change of [{id:124},{status:'pending'},{external_reference:'other'},{currency_id:'USD'},{payment_method_id:'credit_card'},{live_mode:false},{transaction_amount:1}]) {
   expect(matchesApprovedPix({...verified,...change},order)).toBe(false);
 }
});
test('parallel recovery rejects orders from a different tenant reference',async()=>{
 const another={...order,id:'00000000-0000-4000-8000-000000000002'};
 const results=await Promise.all(Array.from({length:100},(_,i)=>Promise.resolve(matchesApprovedPix(verified,i%2?another:order))));
 expect(results.filter(Boolean).length).toBe(50);
});

import { pixProviderRequest } from '../src/lib/server/pix-reservation';
const reservation={id:'00000000-0000-4000-8000-000000000003',provider_payment_id:null,expires_at:'2026-12-23T08:00:00Z'};
test('100 concurrent attempts use the same provider idempotency key and exact body',async()=>{
 const requests=await Promise.all(Array.from({length:100},()=>Promise.resolve(pixProviderRequest(reservation,'mock','https://example.test','owner@example.test','essencial','monthly',79))));
 const keys=requests.map(([,init])=>init.headers['X-Idempotency-Key']);
 const bodies=requests.map(([,init])=>init.body);
 expect(new Set(keys).size).toBe(1);
 expect(new Set(bodies).size).toBe(1);
 expect(JSON.parse(bodies[0]).external_reference).toBe(reservation.id);
 expect(JSON.parse(bodies[0]).date_of_expiration).toBe('2026-12-23T08:00:00.000Z');
});
test('a recorded provider payment is retrieved, never recreated',()=>{
 const [url,init]=pixProviderRequest({...reservation,provider_payment_id:'12345'},'mock','https://example.test','owner@example.test','essencial','monthly',79);
 expect(url).toEndWith('/12345');
 expect(init.method).toBeUndefined();
 expect(init.body).toBeUndefined();
});
test('separate reservations use distinct provider keys',()=>{
 const [,a]=pixProviderRequest(reservation,'mock','https://example.test','owner@example.test','essencial','monthly',79);
 const [,b]=pixProviderRequest({...reservation,id:'00000000-0000-4000-8000-000000000004'},'mock','https://example.test','other@example.test','essencial','monthly',79);
 expect(a.headers['X-Idempotency-Key']).not.toBe(b.headers['X-Idempotency-Key']);
});

import { evaluateAdminGate } from '../src/lib/server/admin-gate';
test('admin disabled unless explicitly configured and identity is verified',()=>{
 const id='00000000-0000-4000-8000-000000000001';
 expect(evaluateAdminGate(undefined,id,{sub:id,aal:'aal2'})).toBe('denied');
 expect(evaluateAdminGate(id,undefined,{sub:id,aal:'aal2'})).toBe('denied');
 expect(evaluateAdminGate(id,'other',{sub:id,aal:'aal2'})).toBe('denied');
 expect(evaluateAdminGate(id,id,{sub:'other',aal:'aal2'})).toBe('denied');
 expect(evaluateAdminGate(id,id,{sub:id,aal:'aal1'})).toBe('mfa_required');
 expect(evaluateAdminGate(id,id,{sub:id,aal:'aal2'})).toBe('allowed');
});

import { isLegacyAuthEnabled, verifySessionToken } from '../src/lib/server/auth-store';
test('legacy login is disabled in all Vercel deployments',()=>{
 const original=process.env.VERCEL_ENV;
 try {
   for(const env of ['production','preview']){
     process.env.VERCEL_ENV=env;
     expect(isLegacyAuthEnabled()).toBe(false);
     expect(verifySessionToken('untrusted')).toBeNull();
   }
 } finally {if(original===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=original;}
});

import { canDeleteUnlinkedAccount } from '../src/lib/server/account-deletion';
test('account deletion cannot remove an organization or administrative account',()=>{
 expect(canDeleteUnlinkedAccount('owner','admin',[{organization_id:'a'}],null)).toBe(false);
 expect(canDeleteUnlinkedAccount('member','admin',[{organization_id:'a'}],null)).toBe(false);
 expect(canDeleteUnlinkedAccount('admin','admin',[],null)).toBe(false);
 expect(canDeleteUnlinkedAccount('user','admin',null,'failed')).toBe(false);
 expect(canDeleteUnlinkedAccount('user','admin',[],null)).toBe(true);
});

import {canAccessPremium,summarizeScenario} from '../src/lib/premium';
test('premium access requires verified active plan and rejects expired or invalid expiry',()=>{
 const now=Date.parse('2026-12-23T12:00:00Z');
 for(const tier of ['demo','essencial',null]) expect(canAccessPremium(tier,'active',null,'pro',now)).toBe(false);
 expect(canAccessPremium('pro','active',null,'pro',now)).toBe(true);
 expect(canAccessPremium('pro','active',null,'multi',now)).toBe(false);
 expect(canAccessPremium('multi_loja','active',null,'multi',now)).toBe(true);
 expect(canAccessPremium('multi_loja','active',null,'pro',now)).toBe(true);
 expect(canAccessPremium('multi_loja','inactive',null,'multi',now)).toBe(false);
 expect(canAccessPremium('multi_loja','active','2026-12-23T11:59:00Z','multi',now)).toBe(false);
 expect(canAccessPremium('multi_loja','active','not-a-date','multi',now)).toBe(false);
});
test('premium scenario computes cost and commission changes without mutating product',()=>{
 const product={id:'1',organization_id:'a',name:'Example',sku:'ABC',category:'Test',cmv:40,packaging_cost:0,labor_cost:0,channel_id:null,channel_name:'Balcao',commission_rate:10,payment_fee_rate:0,anticipation_fee_rate:0,fixed_fee:0,tax_rate:0,selling_price:100,desired_margin:25,monthly_units_sold:10};
 const original=structuredClone(product);
 const result=summarizeScenario([product],0,0,-10,10,5);
 expect(result.originalProfit).toBe(500);
 expect(result.revenue).toBe(900);
 expect(result.profit).toBeCloseTo(325);
 expect(result.projectedChange).toBeCloseTo(-175);
 expect(product).toEqual(original);
 expect(summarizeScenario([],0,0).margin).toBeNull();
});

import {subscriptionAccess,renewalState,isLowerPlan,MONTHLY_GRACE_MS} from '../src/lib/renewal';
test('monthly grace only lasts five days and paid annual or unknown cycle gets no extension',()=>{
 const expiry=Date.parse('2026-12-23T12:00:00Z'),end=new Date(expiry).toISOString();
 expect(subscriptionAccess('active',end,'monthly',expiry+MONTHLY_GRACE_MS-1)).toBe(true);
 expect(subscriptionAccess('active',end,'monthly',expiry+MONTHLY_GRACE_MS)).toBe(false);
 expect(subscriptionAccess('active',end,'annual',expiry)).toBe(false);
 expect(subscriptionAccess('active',end,null,expiry)).toBe(false);
 expect(subscriptionAccess('inactive',end,'monthly',expiry+1)).toBe(false);
 expect(canAccessPremium('multi_loja','active',end,'multi',expiry+1,'monthly')).toBe(true);
 expect(canAccessPremium('multi_loja','active',end,'multi',expiry+MONTHLY_GRACE_MS,'monthly')).toBe(false);
 expect(renewalState('multi_loja','active',end,'monthly',expiry)?.kind).toBe('grace');
 expect(renewalState('multi_loja','active',end,'monthly',expiry+MONTHLY_GRACE_MS)?.kind).toBe('expired');
 expect(renewalState('pro','active',end,'annual',expiry-86400000)?.kind).toBe('soon');
 expect(renewalState('multi_loja','active',null,null,expiry)).toBeNull();
 expect(isLowerPlan('multi_loja','pro')).toBe(true);
 expect(isLowerPlan('pro','multi_loja')).toBe(false);
});

import { commercialWatermark, commercialBadge } from '../src/lib/commercial-unread';
test('commercial unread watermark preserves the database microsecond timestamp and validates query values', () => {
  expect(commercialWatermark('2026-12-23T12:00:00.123456+00:00')).toBe('2026-12-23T12:00:00.123456Z');
  expect(commercialWatermark('2026-12-23T12:00:00.123Z')).toBe('2026-12-23T12:00:00.123000Z');
  expect(commercialWatermark('2026-12-23T12:00:00+00:00')).toBe('2026-12-23T12:00:00.000000Z');
  expect(commercialWatermark('2026-12-23T12:00:00.123457Z') > commercialWatermark('2026-12-23T12:00:00.123456Z')).toBe(true);
  for (const value of [null, '', 'now()', '2026-02-30T00:00:00Z', '2026-12-23T12:00:00Z,or', '2026-12-23T12:00:00+03:00']) {
    expect(commercialWatermark(value)).toBeNull();
  }
});
test('commercial unread indicator hides zero and caps above nine', () => {
  expect(commercialBadge(0)).toBe('');
  expect(commercialBadge(1)).toBe('1');
  expect(commercialBadge(9)).toBe('9');
  expect(commercialBadge(10)).toBe('9+');
  expect(commercialBadge(100)).toBe('9+');
});

import { brazilianWhatsApp, commercialEmail, renderCommercialTemplate, sameOriginMutation, isCommercialAction, isCommercialLeadId } from '../src/lib/commercial-admin';
test('commercial drafts validate Brazilian DDD, numbers and email before offering contact links', () => {
  expect(brazilianWhatsApp('(67) 99999-1234')).toBe('5567999991234');
  expect(brazilianWhatsApp('+55 (41) 3333-1234')).toBe('554133331234');
  for (const phone of ['', '(00) 99999-1234', '99999-1234', '+1 212 555 1234', '++5567999991234', '(67) 199999999', '67a999991234']) expect(brazilianWhatsApp(phone)).toBeNull();
  expect(commercialEmail('cliente+loja@example.com')).toBe('cliente+loja@example.com');
  for (const email of ['', 'abc', 'cliente@example.com\nBcc:foo@example.com', 'cliente@example.com?bcc=outro@example.com']) expect(commercialEmail(email)).toBeNull();
  expect(renderCommercialTemplate('Oi {nome}, {empresa} / {plano}', 'João', 'Loja', 'Pro')).toBe('Oi João, Loja / Pro');
  expect(renderCommercialTemplate('Oi {nome}, {empresa}', '{empresa}', '')).toBe('Oi {empresa}, sua empresa');
});
test('commercial state accepts only valid action, UUID and an explicit same-origin JSON mutation', () => {
  const resource = 'https://example.test/api/admin/commercial-state';
  const req = (headers) => new Request(resource, { method: 'POST', headers });
  expect(sameOriginMutation(req({origin:'https://example.test','content-type':'application/json','sec-fetch-site':'same-origin'}))).toBe(true);
  for (const headers of [
    {'content-type':'application/json'},
    {origin:'https://evil.test','content-type':'application/json'},
    {origin:'https://example.test','content-type':'application/json','sec-fetch-site':'cross-site'},
    {origin:'https://example.test','content-type':'text/plain'},
  ]) expect(sameOriginMutation(req(headers))).toBe(false);
  for (const action of ['archive','restore','pending','responded']) expect(isCommercialAction(action)).toBe(true);
  for (const action of ['delete','send',null,{},'Respondido']) expect(isCommercialAction(action)).toBe(false);
  expect(isCommercialLeadId('00000000-0000-4000-8000-000000000001')).toBe(true);
  expect(isCommercialLeadId('00000000-0000-4000-8000-000000000001,foo')).toBe(false);
});

import { createAuditLink, buildAuditSnapshot } from '../src/lib/server/audit-share';
const auditOrg={id:'00000000-0000-4000-8000-000000000010',name:'Empresa autenticada',default_tax_rate:6,include_fixed_cost_allocation:false,monthly_sales_estimate:1,plan_tier:'essencial',subscription_status:'active',current_period_end:null,billing_cycle:'monthly'};
function auditRequest(body) {return new Request('https://example.test/api/audits/share',{method:'POST',headers:{'content-type':'application/json',origin:'https://example.test'},body:JSON.stringify(body)});}
function fakeAuditDb({saveError=false,quota=0}={}) {
 let stored;
 const db={
   from(table) {
     let queryOrg;
     const builder={
       select(){return builder;},eq(_key,value){queryOrg=value;return builder;},gt(){return builder;},order(){return builder;},
       single:async()=>({data:queryOrg===auditOrg.id?auditOrg:null,error:null}),
       range:async()=>({data:[],error:null}),
       then(resolve){return Promise.resolve({count:quota,error:null}).then(resolve);},
     };
     return builder;
   },
   async rpc(_name,args){stored=args;return {data:saveError?null:true,error:saveError?{message:'Unavailable'}:null};},
 };
 return {db,getStored:()=>stored};
}
test('audit link creation rejects missing or cross-tenant membership before writing', async()=>{
 const noTenant=await createAuditLink(auditRequest({organizationId:auditOrg.id}),async()=>null);
 expect(noTenant.status).toBe(401);
 const mock=fakeAuditDb();
 const auth=async(_req,id)=>id===auditOrg.id?{admin:mock.db,organizationId:id,user:{id:'owner'}}:null;
 const cross=await createAuditLink(auditRequest({organizationId:'00000000-0000-4000-8000-000000000099'}),auth);
 expect(cross.status).toBe(401);expect(mock.getStored()).toBeUndefined();
});
test('authorized audit derives snapshot from verified company, not submitted values; saves before returning link',async()=>{
 const mock=fakeAuditDb();
 const auth=async(_req,id)=>({admin:mock.db,organizationId:id,user:{id:'owner'}});
 const result=await createAuditLink(auditRequest({organizationId:auditOrg.id,ttlHours:72,snapshot:{companyName:'Forged',totalMonthlyUpsideBRL:99999}}),auth);
 expect(result.status).toBe(201); expect(result.headers.get('cache-control')).toBe('private, no-store');
 expect(mock.getStored().p_payload.companyName).toBe(auditOrg.name);
 expect(mock.getStored().p_payload.source).toBe('tenant_data');
 expect(mock.getStored().p_payload.totalMonthlyUpsideBRL).toBe(0);
 expect((await result.json()).sharePath).toStartWith('/auditoria/publica/');
});
test('audit creation fails closed on database error or quota',async()=>{
 for(const options of [{saveError:true},{quota:15}]){
   const mock=fakeAuditDb(options);
   const auth=async(_req,id)=>({admin:mock.db,organizationId:id,user:{id:'owner'}});
   const result=await createAuditLink(auditRequest({organizationId:auditOrg.id}),auth);
   expect(result.status).toBe(options.quota?429:503);
   expect((await result.json()).sharePath).toBeUndefined();
 }
 const invalid=await createAuditLink(auditRequest({organizationId:auditOrg.id,ttlHours:999}),async()=>{throw Error('must not authorize');});
 expect(invalid.status).toBe(400);
});
test('audit snapshot preserves the shared calculation and excludes arbitrary client overrides',()=>{
 const p={id:'p',organization_id:auditOrg.id,name:'Item',sku:'SKU',channel_name:'Balcao',cmv:40,packaging_cost:0,labor_cost:0,commission_rate:0,payment_fee_rate:0,anticipation_fee_rate:0,fixed_fee:0,tax_rate:0,selling_price:100,desired_margin:25,monthly_units_sold:10};
 const s=buildAuditSnapshot(auditOrg,[p],[],[],Date.parse('2026-12-23T12:00:00Z'));
 expect(s.totalSkus).toBe(1);expect(s.skuWinners[0].currentProfit).toBe(60);expect(s.companyName).toBe(auditOrg.name);
});

import { evaluateAdminAccess, canAccessAdminSection, canManageCommercial } from '../src/lib/server/admin-gate';
test('admin trainee is an immutable separate UUID with mandatory AAL2 and read-only sections',()=>{
 const owner='10000000-0000-4000-8000-000000000001',trainee='10000000-0000-4000-8000-000000000002',stranger='10000000-0000-4000-8000-000000000003';
 const access=(id,aal,sub=id)=>evaluateAdminAccess(owner,trainee,id,{sub,aal});
 expect(access(stranger,'aal2')).toEqual({role:null,gate:'denied'});
 expect(access(trainee,'aal2',owner)).toEqual({role:null,gate:'denied'});
 expect(access(trainee,'aal1')).toEqual({role:'trainee',gate:'mfa_required'});
 expect(canAccessAdminSection(access(trainee,'aal1'),'visao-geral')).toBe(false);
 expect(access(trainee,'aal2')).toEqual({role:'trainee',gate:'allowed'});
 expect(canAccessAdminSection(access(trainee,'aal2'),'visao-geral')).toBe(true);
 for (const section of ['empresas','pagamentos','comercial']) expect(canAccessAdminSection(access(trainee,'aal2'),section)).toBe(true);
 expect(canAccessAdminSection(access(trainee,'aal2'),'unknown')).toBe(false);
 expect(access(owner,'aal1')).toEqual({role:'owner',gate:'mfa_required'});
 expect(access(owner,'aal2')).toEqual({role:'owner',gate:'allowed'});
 for (const section of ['visao-geral','empresas','pagamentos','comercial']) expect(canAccessAdminSection(access(owner,'aal2'),section)).toBe(true);
 // Existing owner-only APIs must never use the trainee grant.
 expect(evaluateAdminGate(owner,trainee,{sub:trainee,aal:'aal2'})).toBe('denied');
 expect(evaluateAdminAccess(owner,undefined,trainee,{sub:trainee,aal:'aal2'}).gate).toBe('denied');
 expect(evaluateAdminAccess(owner,'lithiumsec@example.test',trainee,{sub:trainee,aal:'aal2'}).gate).toBe('denied');
});

test('support catalog is an owner-only administrative section even for AAL2 readers',()=>{
 const owner='10000000-0000-4000-8000-000000000001',trainee='10000000-0000-4000-8000-000000000002';
 expect(canAccessAdminSection(evaluateAdminAccess(owner,trainee,owner,{sub:owner,aal:'aal2'}),'suporte')).toBe(true);
 expect(canAccessAdminSection(evaluateAdminAccess(owner,trainee,owner,{sub:owner,aal:'aal1'}),'suporte')).toBe(false);
 expect(canAccessAdminSection(evaluateAdminAccess(owner,trainee,trainee,{sub:trainee,aal:'aal2'}),'suporte')).toBe(false);
});
test('commercial operation is the only new trainee write permission and requires AAL2',()=>{
 const owner='10000000-0000-4000-8000-000000000001',trainee='10000000-0000-4000-8000-000000000002';
 expect(canManageCommercial(evaluateAdminAccess(owner,trainee,owner,{sub:owner,aal:'aal2'}))).toBe(true);
 expect(canManageCommercial(evaluateAdminAccess(owner,trainee,trainee,{sub:trainee,aal:'aal2'}))).toBe(true);
 expect(canManageCommercial(evaluateAdminAccess(owner,trainee,trainee,{sub:trainee,aal:'aal1'}))).toBe(false);
 expect(canManageCommercial(evaluateAdminAccess(owner,trainee,trainee,{sub:owner,aal:'aal2'}))).toBe(false);
});
