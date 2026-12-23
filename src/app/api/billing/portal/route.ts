import { resolveTenant } from '@/lib/server/tenant-auth';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  let body: { organizationId?: string | null };
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const origin =
    process.env.NEXT_PUBLIC_APP_URL ||
    'https://margemcerta-657518661246.us-east1.run.app';

  const stripeSecretKey = process.env.BILLING_ENABLE_STRIPE === 'true' ? process.env.STRIPE_SECRET_KEY : undefined;
  const tenant = await resolveTenant(request,body.organizationId,true);
  if (!tenant) return NextResponse.json({error:'Sessão ou empresa inválida.'},{status:401});
  const {data}=await tenant.admin.from('organizations').select('stripe_customer_id').eq('id',tenant.organizationId).single();
  if (stripeSecretKey && data?.stripe_customer_id) {
    try {
      const form = new URLSearchParams();
      form.set('customer', data.stripe_customer_id);
      form.set('return_url', `${origin}/precos`);

      const res = await fetch(
        'https://api.stripe.com/v1/billing_portal/sessions',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${stripeSecretKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        }
      );

      const portal = (await res.json()) as { url?: string };
      if (res.ok && portal.url) {
        return NextResponse.json({ mode: 'stripe', url: portal.url });
      }
    } catch {
      // Fallback to in-app portal
    }
  }

  return NextResponse.json({
    mode: 'managed_portal',
    url: '/precos?portal=open',
  });
}
