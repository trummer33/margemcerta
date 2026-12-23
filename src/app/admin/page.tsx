import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Building2, CreditCard, Users, ShieldCheck, LayoutDashboard, Mail, ArrowLeft, CheckCircle2, Wallet, BadgeCheck, Clock3 } from 'lucide-react';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { evaluateAdminGate } from '@/lib/server/admin-gate';
import { AdminMfa } from './AdminMfa';

export const dynamic='force-dynamic';
export const revalidate=0;
export const metadata: Metadata={title:'Administração',robots:{index:false,follow:false}};
const brl=(amount:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(amount/100);
const date=(value:string)=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(new Date(value));
const plan=(value:string)=>({demo:'Demonstração',essencial:'Essencial',pro:'Pro',multi_loja:'Multi-Loja'}[value]??value);
const status=(value:string)=>({active:'Ativa',inactive:'Inativa',trialing:'Teste',past_due:'Vencida',canceled:'Cancelada'}[value]??value);
const nav=[['#visao-geral','Visão geral',LayoutDashboard],['#empresas','Empresas',Building2],['#pagamentos','Pagamentos',Wallet],['#comercial','Comercial',Mail]] as const;

export default async function AdminPage() {
  const id=process.env.MARGEM_ADMIN_USER_ID;
  if (!id || !process.env.SUPABASE_SERVICE_ROLE_KEY) notFound();
  const auth=await createSupabaseServerClient();
  if(!auth) notFound();
  const {data:claims,error:claimError}=await auth.auth.getClaims();
  const {data:user,error:userError}=await auth.auth.getUser();
  const gate=claimError||userError?'denied':evaluateAdminGate(id,user.user?.id,claims?.claims);
  if(gate==='denied') notFound();
  if(gate==='mfa_required') return <main className="min-h-screen bg-slate-950 text-white p-8"><div className="mx-auto max-w-lg pt-10 sm:pt-20"><Link href="/dashboard" className="mb-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold hover:bg-slate-800"><ArrowLeft className="h-4 w-4"/> Voltar ao dashboard</Link><AdminMfa/></div></main>;
  const db=createSupabaseAdminClient();
  if(!db) notFound();
  const [organizations,active,internal,paid,recentOrg,recentPayment,leads,recentLeads]=await Promise.all([
    db.from('organizations').select('id',{count:'exact',head:true}),
    db.from('organizations').select('id',{count:'exact',head:true}).eq('subscription_status','active').eq('internal_license',false).or('current_period_end.is.null,current_period_end.gt.'+new Date().toISOString()),
    db.from('organizations').select('id',{count:'exact',head:true}).eq('internal_license',true),
    db.from('billing_orders').select('id',{count:'exact',head:true}).eq('test_mode',false).not('paid_at','is',null),
    db.from('organizations').select('id,name,plan_tier,subscription_status,created_at,internal_license,current_period_end').order('created_at',{ascending:false}).limit(30),
    db.from('billing_orders').select('id,plan_tier,cycle,amount_cents,paid_at').eq('test_mode',false).not('paid_at','is',null).order('paid_at',{ascending:false}).limit(30),
    db.from('commercial_leads').select('id',{count:'exact',head:true}),
    db.from('commercial_leads').select('id,name,email,whatsapp,company_name,plan_interest,created_at').order('created_at',{ascending:false}).limit(30),
  ]);
  if([organizations,active,internal,paid,recentOrg,recentPayment,leads,recentLeads].some(r=>r.error)) return <main className="relative bg-slate-950 text-white min-h-screen p-8"><h1>Consulta temporariamente indisponível.</h1><p>Tente novamente mais tarde.</p><Link href="/dashboard" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold hover:bg-slate-800"><ArrowLeft className="h-4 w-4"/> Voltar ao dashboard</Link></main>;
  const cards=[
    {label:'Empresas',value:organizations.count??0,icon:Building2,sub:'Cadastros realizados'},
    {label:'Assinaturas ativas',value:active.count??0,icon:CreditCard,sub:'Exclui licenças internas'},
    {label:'Licenças internas',value:internal.count??0,icon:BadgeCheck,sub:'Sem cobrança comercial'},
    {label:'Pedidos comerciais',value:leads.count??0,icon:Users,sub:'Solicitações de demonstração'},
  ];
  const grossRecent=recentPayment.data?.reduce((sum,p)=>sum+p.amount_cents,0)??0;
  const section='rounded-2xl border border-slate-800 bg-slate-900/80 shadow-sm overflow-hidden scroll-mt-24';
  console.info('platform_admin_dashboard_view');
  return <div className="relative min-h-screen bg-[#0a1020] text-slate-100">
    <aside className="lg:fixed lg:inset-y-0 lg:w-64 lg:overflow-y-auto border-r border-slate-800 bg-[#0d1526] flex flex-col">
      <div className="p-5 lg:p-7 flex items-center gap-3"><span className="rounded-xl bg-emerald-500 p-2.5 text-slate-950"><ShieldCheck className="w-6 h-6"/></span><div className="font-bold tracking-tight">MargemCerta<span className="block text-xs font-normal text-emerald-400">ADMINISTRADOR</span></div></div>
      <div className="px-3 pb-3 lg:px-4"><Link href="/dashboard" className="flex min-h-11 items-center gap-3 rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800"><ArrowLeft className="h-5 w-5 text-emerald-400"/>Voltar ao dashboard</Link></div>
      <nav className="flex lg:flex-col overflow-x-auto lg:overflow-visible gap-1 px-3 pb-3 lg:px-4 lg:py-5" aria-label="Seções administrativas">
        {nav.map(([href,label,Icon])=><a href={href} key={href} className="flex items-center shrink-0 gap-3 rounded-xl px-4 py-3 text-sm text-slate-300 hover:text-white hover:bg-slate-800 focus-visible:outline-emerald-400"><Icon className="w-5 h-5 text-emerald-400"/>{label}</a>)}
      </nav>
      <div className="hidden lg:block mt-auto p-5"><div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 text-xs text-slate-400"><div className="flex gap-2 items-center font-semibold text-emerald-400"><ShieldCheck className="w-4 h-4"/> Sessão protegida</div><p className="mt-2">Acesso restrito, somente leitura e autenticação de dois fatores.</p></div></div>
    </aside>
    <main className="lg:ml-64 px-4 sm:px-7 py-6 sm:py-10">
      <div className="mx-auto max-w-7xl space-y-7">
        <header id="visao-geral" className="flex flex-wrap justify-between items-center gap-4 scroll-mt-24">
          <div><p className="text-emerald-400 text-xs font-bold uppercase tracking-[0.18em]">Centro de controle · Produção</p><h1 className="font-extrabold tracking-tight mt-2 text-3xl sm:text-4xl">Visão geral</h1><p className="text-sm text-slate-400 mt-2">Acompanhe clientes, pagamentos e novas oportunidades comerciais.</p></div>
        </header>
        <div className="grid gap-4 grid-cols-2 xl:grid-cols-4">{cards.map(({label,value,icon:Icon,sub})=><article key={label} className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-5"><Icon className="w-5 h-5 text-emerald-400"/><p className="mt-4 text-xs sm:text-sm text-slate-300">{label}</p><strong className="block text-3xl font-bold mt-1">{value}</strong><p className="mt-2 text-xs text-slate-400">{sub}</p></article>)}</div>
        <div className="rounded-2xl bg-emerald-950/50 border border-emerald-800/70 p-5 sm:p-7 flex flex-wrap justify-between gap-5 items-center"><div><p className="text-sm text-emerald-200 font-medium">Recebimentos Pix recentes</p><strong className="block text-3xl sm:text-4xl font-extrabold mt-2">{brl(grossRecent)}</strong><p className="text-xs text-emerald-200/70 mt-2">Valor bruto dos últimos até 30 Pix confirmados, incluindo transações reais de teste.</p></div><div className="rounded-xl border border-emerald-800 bg-emerald-950/60 p-4"><CheckCircle2 className="w-5 h-5 text-emerald-400"/><strong className="block text-2xl mt-2">{paid.count??0}</strong><span className="text-xs text-emerald-200">Pix confirmados no total</span></div></div>
        <section id="empresas" className={section}>
          <div className="p-5 border-b border-slate-800 flex gap-2 items-center"><Building2 className="w-5 h-5 text-emerald-400"/><h2 className="text-lg font-bold">Empresas recentes</h2></div>
          <div className="overflow-x-auto"><table className="table-cards admin-table w-full text-left text-sm sm:min-w-[570px]"><thead className="bg-slate-950/50 text-xs text-slate-400"><tr><th className="p-4">Empresa</th><th className="p-4">Plano</th><th className="p-4">Situação</th><th className="p-4">Licença</th></tr></thead><tbody>{recentOrg.data?.map(o=><tr key={o.id} className="border-t border-slate-800/80"><td data-cell="main" className="p-4 font-medium break-words">{o.name}</td><td data-label="Plano" className="p-4">{plan(o.plan_tier)}</td><td data-label="Situação" className="p-4">{status(o.current_period_end&&Date.parse(o.current_period_end)<=Date.now()?'past_due':o.subscription_status)}</td><td data-label="Licença" className="p-4"><span className={"text-xs rounded-full px-2.5 py-1 "+(o.internal_license?'bg-violet-500/15 text-violet-300':'bg-slate-800 text-slate-300')}>{o.internal_license?'Interna vitalícia':'Comercial / demonstração'}</span></td></tr>)}</tbody></table></div>
          {!recentOrg.data?.length&&<p className="p-5 text-sm text-slate-400">Nenhuma empresa cadastrada.</p>}
        </section>
        <section id="pagamentos" className={section}>
          <div className="p-5 border-b border-slate-800 flex gap-2 items-center"><Wallet className="w-5 h-5 text-emerald-400"/><h2 className="text-lg font-bold">Pix confirmados recentes</h2></div>
          <div className="overflow-x-auto"><table className="table-cards admin-table w-full text-left text-sm sm:min-w-[460px]"><thead className="bg-slate-950/50 text-xs text-slate-400"><tr><th className="p-4">Plano</th><th className="p-4">Valor</th><th className="p-4">Pago em</th></tr></thead><tbody>{recentPayment.data?.map(p=><tr key={p.id} className="border-t border-slate-800/80"><td data-cell="main" className="p-4 font-medium break-words">{plan(p.plan_tier)} · {p.cycle==='annual'?'Anual':'Mensal'}</td><td data-label="Valor" className="p-4 text-emerald-400 font-semibold">{brl(p.amount_cents)}</td><td data-label="Pago em" className="p-4 text-slate-300">{date(p.paid_at)}</td></tr>)}</tbody></table></div>
          {!recentPayment.data?.length&&<p className="p-5 text-sm text-slate-400">Nenhum Pix confirmado.</p>}
        </section>
        <section id="comercial" className={section}>
          <div className="p-5 border-b border-slate-800 flex gap-2 items-center"><Mail className="w-5 h-5 text-emerald-400"/><h2 className="text-lg font-bold">Solicitações de demonstração</h2></div>
          {recentLeads.data?.length?<div className="divide-y divide-slate-800">{recentLeads.data.map(l=><article key={l.id} className="p-5 flex flex-wrap justify-between gap-3"><div className="min-w-0"><h3 className="font-bold break-words">{l.company_name||'Empresa não informada'}</h3><p className="text-sm text-slate-300 mt-1 break-words">{l.name} · {l.email}{l.whatsapp?' · '+l.whatsapp:''}</p><p className="text-xs text-slate-400 mt-2 flex items-center gap-1.5"><Clock3 className="w-3.5 h-3.5"/>{date(l.created_at)}</p></div><span className="self-start rounded-full bg-emerald-500/10 text-emerald-300 px-3 py-1 text-xs">Interesse: {plan(l.plan_interest)}</span></article>)}</div>:<div className="p-10 text-center"><Mail className="mx-auto w-10 h-10 text-slate-600"/><p className="mt-3 font-semibold">Nenhuma solicitação ainda</p><p className="mt-1 text-sm text-slate-400">Aqui aparecerão os interessados que enviarem o formulário do site.</p></div>}
        </section>
        <footer className="flex items-center gap-2 text-xs text-slate-400"><ShieldCheck className="w-4 h-4"/> Somente leitura · até 30 registros recentes por seção · nenhuma chave ou senha exibida.</footer>
      </div>
    </main>
  </div>;
}
