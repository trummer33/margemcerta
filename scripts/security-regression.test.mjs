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
