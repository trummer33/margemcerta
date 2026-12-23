import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { evaluateAdminGate } from '@/lib/server/admin-gate';
import { AdminMfa } from './AdminMfa';

export const dynamic='force-dynamic';
export const revalidate=0;
export const metadata: Metadata={title:'Administração',robots:{index:false,follow:false}};

const brl=(amount:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(amount/100);
const date=(value:string)=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(new Date(value));

export default async function AdminPage() {
  // No client-side role or editable email is trusted; no service queries occur before this check.
  const id=process.env.MARGEM_ADMIN_USER_ID;
  if (!id || !process.env.SUPABASE_SERVICE_ROLE_KEY) notFound();
  const auth=await createSupabaseServerClient();
  if(!auth) notFound();
  const {data:claims,error:claimError}=await auth.auth.getClaims();
  const {data:user,error:userError}=await auth.auth.getUser();
  const gate=claimError||userError?'denied':evaluateAdminGate(id,user.user?.id,claims?.claims);
  if(gate==='denied') notFound();
  if(gate==='mfa_required') return <main className="min-h-screen bg-slate-950 text-white p-8"><div className="mx-auto max-w-lg pt-24"><AdminMfa/></div></main>;
  const db=createSupabaseAdminClient();
  if(!db) notFound();
  const [organizations,active,paid,recentOrg,recentPayment]=await Promise.all([
    db.from('organizations').select('id',{count:'exact',head:true}),
    db.from('organizations').select('id',{count:'exact',head:true}).eq('subscription_status','active'),
    db.from('billing_orders').select('id',{count:'exact',head:true}).eq('test_mode',false).not('paid_at','is',null),
    db.from('organizations').select('id,name,plan_tier,subscription_status,created_at').order('created_at',{ascending:false}).limit(30),
    db.from('billing_orders').select('id,plan_tier,cycle,amount_cents,paid_at').eq('test_mode',false).not('paid_at','is',null).order('paid_at',{ascending:false}).limit(30),
  ]);
  if([organizations,active,paid,recentOrg,recentPayment].some(r=>r.error)) return <main className="relative bg-slate-950 text-white min-h-screen p-8"><h1>Consulta temporariamente indisponível.</h1><p>Tente novamente mais tarde.</p></main>;
  const cards=[['Empresas cadastradas',organizations.count],['Assinaturas ativas',active.count],['Pagamentos Pix confirmados',paid.count]] as const;
  console.info('platform_admin_dashboard_view');
  return <main className="relative min-h-screen bg-slate-950 text-white px-5 py-10">
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div><p className="text-xs font-bold uppercase tracking-widest text-emerald-400">MargemCerta · Acesso restrito</p><h1 className="mt-2 text-3xl font-extrabold">Painel administrativo</h1><p className="mt-2 text-slate-400">Dados de produção · somente leitura · autenticação em dois fatores</p></div>
        <Link href="/dashboard" className="rounded-lg border border-slate-700 px-4 py-3 text-sm">Voltar ao aplicativo</Link>
      </header>
      <div className="my-8 grid gap-4 sm:grid-cols-3">{cards.map(([label,count])=><article key={label} className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><p className="text-sm text-slate-400">{label}</p><strong className="mt-2 block text-3xl text-emerald-400">{count??'—'}</strong></article>)}</div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900 p-5"><h2 className="mb-5 font-bold text-xl">Empresas recentes</h2><table className="w-full text-left text-sm"><thead className="text-slate-400"><tr><th className="py-2">Empresa</th><th>Plano</th><th>Situação</th></tr></thead><tbody>{recentOrg.data?.map(o=><tr key={o.id} className="border-t border-slate-800"><td className="py-3">{o.name}</td><td>{o.plan_tier}</td><td>{o.subscription_status}</td></tr>)}</tbody></table>{!recentOrg.data?.length&&<p className="text-slate-400">Nenhuma empresa cadastrada.</p>}</section>
        <section className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900 p-5"><h2 className="mb-5 font-bold text-xl">Pix confirmados recentes</h2><table className="w-full text-left text-sm"><thead className="text-slate-400"><tr><th className="py-2">Plano</th><th>Valor</th><th>Pago em</th></tr></thead><tbody>{recentPayment.data?.map(p=><tr key={p.id} className="border-t border-slate-800"><td className="py-3">{p.plan_tier} / {p.cycle}</td><td>{brl(p.amount_cents)}</td><td>{date(p.paid_at)}</td></tr>)}</tbody></table>{!recentPayment.data?.length&&<p className="text-slate-400">Nenhum Pix confirmado.</p>}</section>
      </div>
      <p className="mt-6 text-xs text-slate-400">Mostrando até 30 registros recentes de cada tipo. Não são exibidas senhas, credenciais ou dados bancários.</p>
    </div>
  </main>;
}
