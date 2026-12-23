import crypto from 'node:crypto';

export function verifyMercadoPagoSignature(request: Request, secret: string): boolean {
  const id = new URL(request.url).searchParams.get('data.id');
  const requestId = request.headers.get('x-request-id');
  const fields = Object.fromEntries((request.headers.get('x-signature') || '').split(',').map(part => part.trim().split('=')));
  if (!id || !requestId || !/^\d+$/.test(fields.ts || '') || !/^[0-9a-f]{64}$/i.test(fields.v1 || '')) return false;
  const expected=crypto.createHmac('sha256',secret).update('id:'+id.toLowerCase()+';request-id:'+requestId+';ts:'+fields.ts+';').digest();
  return crypto.timingSafeEqual(expected,Buffer.from(fields.v1,'hex'));
}
