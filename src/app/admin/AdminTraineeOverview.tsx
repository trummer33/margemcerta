import Link from 'next/link';
import { Building2, CreditCard, Users, ShieldCheck, ArrowLeft, CheckCircle2, Clock3 } from 'lucide-react';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { MONTHLY_GRACE_MS } from '@/lib/renewal';

export async function AdminTraineeOverview({ db }: { db: NonNullable<ReturnType<typeof createSupabaseAdminClient>> }) {
  const now=Date.now();
  const iso=new Date(now).toISOString();
  const graceCutoff=new Date(now-MONTHLY_GRACE_MS).toISOString();
  const cutoff=new Date(now-45*60000).toISOString();
  // Head-only counts; no rows, names, emails, IDs, order values or contact records.
  const [organizations,active,confirmed,pending,leads]=await Promise.all([
    db.from('organizations').select('id',{count:'exact',head:true}),
    db.from('organizations').select('id',{count:'exact',head:true}).eq('subscription_status','active').eq('internal_license',false).neq('plan_tier','demo').or('current_period_end.is.null,current_period_end.gt.'+iso+',and(billing_cycle.eq.monthly,current_period_end.gt.'+graceCutoff+')'),
    db.from('billing_orders').select('id',{count:'exact',head:true}).eq('test_mode',false).not('paid_at','is',null),
    db.from('billing_orders').select('id',{count:'exact',head:true}).eq('test_mode',false).is('paid_at',null).gt('created_at',cutoff),
    db.from('commercial_leads_admin').select('id',{count:'exact',head:true}).is('archived_at',null),
  ]);
  const failed=[organizations,active,confirmed,pending,leads].some(result=>!!result.error || result.count===null);
  const cards=[
    { label:'Empresas cadastradas',value:organizations.count,icon:Building2,description:'Total de cadastros' },
    { label:'Assinaturas ativas',value:active.count,icon:CreditCard,description:'Exclui licenças internas; inclui tolerância' },
    { label:'Pix confirmados',value:confirmed.count,icon:CheckCircle2,description:'Quantidade de pagamentos confirmados' },
    { label:'Pix pendentes',value:pending.count,icon:Clock3,description:'Quantidade ainda dentro do prazo' },
    { label:'Pedidos comerciais',value:leads.count,icon:Users,description:'Quantidade de solicitações não arquivadas' },
  ];

  return <main className="min-h-screen bg-[#0a1020] p-4 text-slate-100 sm:p-8" style={{colorScheme:'dark'}}>
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3"><span className="rounded-xl bg-emerald-500 p-2.5 text-slate-950"><ShieldCheck className="h-6 w-6"/></span><div className="font-bold tracking-tight">MargemCerta<span className="block text-xs font-normal text-emerald-400">ADMIN · APRENDIZ</span></div></div>
        <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold hover:bg-slate-800"><ArrowLeft className="h-4 w-4"/>Voltar ao dashboard</Link>
      </header>
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-7">
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">Acesso restrito</p>
        <h1 className="mt-2 text-3xl font-bold">Visão geral</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">Acompanhe os indicadores gerais da plataforma. Seu perfil é somente leitura, sem acesso a dados individuais, contatos, detalhes de pagamentos ou alterações administrativas.</p>
      </section>
      {failed ? <section role="alert" className="rounded-2xl border border-slate-800 bg-slate-900 p-5">Indicadores temporariamente indisponíveis. Tente novamente mais tarde.</section> :
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{cards.map(({label,value,description,icon:Icon})=><article className="rounded-2xl border border-slate-800 bg-slate-900 p-5" key={label}><Icon className="h-5 w-5 text-emerald-400"/><p className="mt-4 text-sm text-slate-300">{label}</p><strong className="mt-1 block text-3xl font-bold">{value}</strong><p className="mt-2 text-xs text-slate-400">{description}</p></article>)}</div>}
      <footer className="flex items-center gap-2 text-xs text-slate-400"><ShieldCheck className="h-4 w-4"/>Sessão verificada em dois fatores · Somente indicadores agregados.</footer>
    </div>
  </main>;
}
