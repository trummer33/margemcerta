import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Building2, CreditCard, Users, ShieldCheck, LayoutDashboard, Mail, ArrowLeft, CheckCircle2, Wallet, BadgeCheck, Clock3, ChevronLeft, ChevronRight, Search, Package } from 'lucide-react';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/server/supabase-admin';
import { getConfiguredAdminAccess, canAccessAdminSection, canManageCommercial } from '@/lib/server/admin-gate';
import { MONTHLY_GRACE_MS, subscriptionAccess } from '@/lib/renewal';
import { AdminMfa } from './AdminMfa';
import { CommercialReadOnly } from './CommercialReadOnly';
import { CommercialUnread } from './CommercialUnread';
import { CommercialDesk } from './CommercialDesk';
import { commercialSender } from '@/lib/commercial-admin';
import { BrandLogo } from '@/components/BrandLogo';
import { SupportProductCatalog } from './SupportProductCatalog';
import { TestOrganizationArchive } from './TestOrganizationArchive';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const metadata: Metadata = { title: 'Administração', robots: { index: false, follow: false } };

const PAGE_SIZE = 30;
const brl = (amount: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amount / 100);
const date = (value: string | null | undefined) => value && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—';
const plans = { demo: 'Demonstração', essencial: 'Essencial', pro: 'Pro', multi_loja: 'Multi-Loja' } as const;
const plan = (value: string) => plans[value as keyof typeof plans] ?? value;
const nav = [
  ['visao-geral', 'Visão geral', LayoutDashboard, 'Acompanhe clientes, pagamentos e novas oportunidades comerciais.'],
  ['empresas', 'Empresas', Building2, 'Consulte empresas, planos, situação e vencimentos.'],
  ['pagamentos', 'Pagamentos', Wallet, 'Acompanhe os pedidos Pix confirmados e ainda sem confirmação.'],
  ['comercial', 'Comercial', Mail, 'Revise os contatos interessados em conhecer o Margenvo.'],
  ['suporte', 'Suporte de produtos', Package, 'Consulte apenas empresas que autorizaram acesso temporário ao catálogo.'],
] as const;
type Section = typeof nav[number][0];
type Params = Record<string, string | string[] | undefined>;
type Filters = { section: Section; q: string; plan: string; state: string; due: string; license: string; archive: string; records: string; page: number };
const one = (v: string | string[] | undefined) => typeof v === 'string' ? v : '';
const allowed = (v: string, values: readonly string[]) => values.includes(v) ? v : '';
const sectionClass = 'rounded-2xl border border-[#303034] bg-[#171719] shadow-sm overflow-hidden';
const fieldClass = 'w-full min-h-11 rounded-xl border border-zinc-500 bg-[#0B0B0D] px-3 py-2 text-sm text-[#F5F5F7] focus-visible:outline-[#5EEAD4]';
const linkClass = 'admin-action admin-action-secondary';
const pattern = (value: string) => '%' + value.replace(/[\\%_]/g, '\\$&') + '%';
const adminUrl = (section: Section, filters: Partial<Filters> = {}) => {
  const query = new URLSearchParams();
  if (section !== 'visao-geral') query.set('section', section);
  if (filters.q) query.set('q', filters.q);
  if (filters.plan) query.set('plan', filters.plan);
  if (filters.state) query.set('state', filters.state);
  if (filters.due) query.set('due', filters.due);
  if (filters.license) query.set('license', filters.license);
  if (filters.archive) query.set('archive', filters.archive);
  if (filters.records) query.set('records', filters.records);
  if (filters.page && filters.page > 1) query.set('page', String(filters.page));
  return '/admin' + (query.size ? '?' + query.toString() : '');
};
function options(value: string, entries: readonly (readonly [string, string])[]) {
  return <>{entries.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</>;
}
function Empty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-12 text-center text-sm text-zinc-400">{children}</p>;
}
function Pager({ filters, total }: { filters: Filters; total: number }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#303034] p-4 text-sm text-zinc-300">
    <p>{total} registro(s) · Página {filters.page} de {pages}</p>
    <div className="flex flex-wrap gap-2">
      {filters.page > 1 && <Link prefetch={false} className={linkClass} href={adminUrl(filters.section, {...filters, page: filters.page - 1})}><ChevronLeft className="h-4 w-4"/> Anterior</Link>}
      {filters.page < pages && <Link prefetch={false} className={linkClass} href={adminUrl(filters.section, {...filters, page: filters.page + 1})}>Próxima <ChevronRight className="h-4 w-4"/></Link>}
    </div>
  </div>;
}
function FilterForm({ filters }: { filters: Filters }) {
  return <form action="/admin" method="get" className="grid gap-3 rounded-2xl border border-[#303034] bg-[#171719] p-4 sm:grid-cols-2 xl:grid-cols-4">
    <input type="hidden" name="section" value={filters.section}/>
    {filters.section !== 'pagamentos' && <label className="space-y-2 text-sm text-zinc-300"><span>Buscar empresa</span><input name="q" defaultValue={filters.q} maxLength={100} className={fieldClass} placeholder="Nome da empresa"/></label>}
    <label className="space-y-2 text-sm text-zinc-300"><span>Plano {filters.section === 'comercial' ? 'de interesse' : ''}</span><select name="plan" defaultValue={filters.plan} className={fieldClass}>{options(filters.plan, [['','Todos'],...(filters.section === 'empresas' ? [['demo','Demonstração']] as const : []),['essencial','Essencial'],['pro','Pro'],['multi_loja','Multi-Loja']])}</select></label>
    {filters.section === 'empresas' && <>
      <label className="space-y-2 text-sm text-zinc-300"><span>Situação</span><select name="state" defaultValue={filters.state} className={fieldClass}>{options(filters.state, [['','Todas'],['active','Ativa (inclui tolerância)'],['expired','Vencida'],['inactive','Inativa'],['trialing','Teste'],['past_due','Em atraso'],['canceled','Cancelada']])}</select></label>
      <label className="space-y-2 text-sm text-zinc-300"><span>Vencimento</span><select name="due" defaultValue={filters.due} className={fieldClass}>{options(filters.due, [['','Todos'],['soon','Próximos 7 dias'],['past','Data já passou'],['none','Sem data definida']])}</select></label>
      <label className="space-y-2 text-sm text-zinc-300"><span>Licença</span><select name="license" defaultValue={filters.license} className={fieldClass}>{options(filters.license, [['commercial','Comercial (padrão)'],['internal','Interna vitalícia'],['all','Todas']])}</select></label>
    </>}
    {(filters.section === 'empresas' || filters.section === 'pagamentos') && <label className="space-y-2 text-sm text-zinc-300"><span>Registros de teste</span><select name="records" defaultValue={filters.records} className={fieldClass}>{options(filters.records,[['normal','Ocultar testes (padrão)'],['test','Somente testes'],['all','Todos os registros'],...(filters.section==='empresas'?[['archived','Testes arquivados']] as const:[])])}</select></label>}
    {filters.section === 'pagamentos' && <label className="space-y-2 text-sm text-zinc-300"><span>Situação Pix</span><select name="state" defaultValue={filters.state} className={fieldClass}>{options(filters.state, [['','Todos'],['confirmed','Confirmado'],['pending','Pendente'],['expired','Prazo expirado']])}</select></label>}
    {filters.section === 'comercial' && <>
      <label className="space-y-2 text-sm text-zinc-300"><span>Situação</span><select name="state" defaultValue={filters.state} className={fieldClass}>{options(filters.state, [['','Todas'],['pending','Pendente'],['responded','Respondido']])}</select></label>
      <label className="space-y-2 text-sm text-zinc-300"><span>Arquivo</span><select name="archive" defaultValue={filters.archive} className={fieldClass}>{options(filters.archive, [['','Ativos'],['archived','Arquivados'],['all','Todos']])}</select></label>
    </>}
    <div className="flex flex-wrap items-end gap-2"><button type="submit" className="admin-action admin-action-primary"><Search className="h-4 w-4"/> Filtrar</button><Link prefetch={false} href={adminUrl(filters.section)} className={linkClass}>Limpar</Link></div>
  </form>;
}
function orgStatus(org: { subscription_status: string; current_period_end: string | null; billing_cycle: string | null }, now: number) {
  if (org.subscription_status === 'active') {
    if (org.current_period_end && Date.parse(org.current_period_end) <= now) return subscriptionAccess(org.subscription_status, org.current_period_end, org.billing_cycle, now) ? 'Em tolerância' : 'Vencida';
    return 'Ativa';
  }
  return ({inactive:'Inativa',trialing:'Teste',past_due:'Em atraso',canceled:'Cancelada'} as Record<string,string>)[org.subscription_status] ?? org.subscription_status;
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<Params> }) {
  const id = process.env.MARGEM_ADMIN_USER_ID;
  const traineeId = process.env.MARGEM_ADMIN_TRAINEE_USER_ID;
  if ((!id && !traineeId) || !process.env.SUPABASE_SERVICE_ROLE_KEY) notFound();
  const auth = await createSupabaseServerClient();
  if (!auth) notFound();
  const { data: claims, error: claimError } = await auth.auth.getClaims();
  const { data: user, error: userError } = await auth.auth.getUser();
  const access = claimError || userError ? {role:null,gate:'denied' as const} : getConfiguredAdminAccess(user.user?.id,claims?.claims);
  const gate = access.gate;
  if (gate === 'denied') notFound();
  if (gate === 'mfa_required') return <main className="admin-theme dark min-h-screen bg-[#0B0B0D] p-4 sm:p-8 text-white"><div className="mx-auto max-w-lg pt-10 sm:pt-20"><Link href="/dashboard" className={'mb-5 ' + linkClass}><ArrowLeft className="h-4 w-4"/> Voltar ao dashboard</Link><AdminMfa/></div></main>;
  const params = await searchParams;
  const db = createSupabaseAdminClient();
  if (!db) notFound();
  const isOwner = access.role==='owner';
  const canOperateCommercial = canManageCommercial(access);
  const section = (allowed(one(params.section), nav.map(n => n[0])) || 'visao-geral') as Section;
  if (!canAccessAdminSection(access,section)) notFound();
  const visibleNav=nav.filter(([key])=>canAccessAdminSection(access,key));
  const pageParam = Number(one(params.page));
  const filters: Filters = {
    section,
    q: one(params.q).trim().slice(0, 100),
    plan: allowed(one(params.plan), section === 'empresas' ? Object.keys(plans) : ['essencial','pro','multi_loja']),
    state: allowed(one(params.state), section === 'empresas' ? ['active','expired','inactive','trialing','past_due','canceled'] : section === 'pagamentos' ? ['confirmed','pending','expired'] : section === 'comercial' ? ['pending','responded'] : []),
    due: section === 'empresas' ? allowed(one(params.due), ['soon','past','none']) : '',
    license: section === 'empresas' ? (allowed(one(params.license), ['internal','commercial','all']) || 'commercial') : '',
    records: (section === 'empresas' || section === 'pagamentos') ? (allowed(one(params.records), section==='empresas'?['normal','test','all','archived']:['normal','test','all']) || 'normal') : '',
    archive: section === 'comercial' ? allowed(one(params.archive), ['archived','all']) : '',
    page: Math.min(10000, Math.max(1, Number.isSafeInteger(pageParam) ? pageParam : 1)),
  };
  const offset = (filters.page - 1) * PAGE_SIZE;
  const now = Date.now();
  const iso = new Date(now).toISOString();
  const cutoff = new Date(now - 45 * 60000).toISOString();
  const graceCutoff = new Date(now - MONTHLY_GRACE_MS).toISOString();
  const current = nav.find(n => n[0] === section)!;
  let content: ReactNode;
  let failed = false;
  let renderedWatermark: string | null = null;

  if (section === 'visao-geral') {
    const [organizations, active, internal, confirmed, pending, leads, recent] = await Promise.all([
      db.from('organizations').select('id',{count:'exact',head:true}).eq('internal_license',false).eq('admin_test_record',false),
      db.from('organizations').select('id',{count:'exact',head:true}).eq('subscription_status','active').eq('internal_license',false).eq('admin_test_record',false).neq('plan_tier','demo').or('current_period_end.is.null,current_period_end.gt.' + iso + ',and(billing_cycle.eq.monthly,current_period_end.gt.' + graceCutoff + ')'),
      db.from('organizations').select('id',{count:'exact',head:true}).eq('internal_license',true),
      db.from('billing_orders').select('id',{count:'exact',head:true}).eq('test_mode',false).eq('admin_test_record',false).not('paid_at','is',null),
      db.from('billing_orders').select('id',{count:'exact',head:true}).eq('test_mode',false).eq('admin_test_record',false).is('paid_at',null).gt('created_at',cutoff),
      db.from('commercial_leads_admin').select('id',{count:'exact',head:true}).is('archived_at',null),
      db.from('billing_orders').select('amount_cents').eq('test_mode',false).eq('admin_test_record',false).not('paid_at','is',null).order('paid_at',{ascending:false}).limit(30),
    ]);
    failed = [organizations,active,internal,confirmed,pending,leads,recent].some(r => !!r.error);
    const cards = [
      { label:'Empresas cadastradas',value:organizations.count??0,icon:Building2,sub:'Sem contas internas e testes identificados',href:adminUrl('empresas') },
      { label:'Assinaturas ativas',value:active.count??0,icon:CreditCard,sub:'Inclui tolerância; sem licenças internas',href:adminUrl('empresas',{state:'active',license:'commercial'}) },
      { label:'Licenças internas',value:internal.count??0,icon:BadgeCheck,sub:'Sem cobrança comercial',href:adminUrl('empresas',{license:'internal'}) },
      { label:'Pedidos comerciais',value:leads.count??0,icon:Users,sub:'Solicitações não arquivadas',href:adminUrl('comercial') },
      { label:'Pix confirmados',value:confirmed.count??0,icon:CheckCircle2,sub:'Pagamentos confirmados',href:adminUrl('pagamentos',{state:'confirmed'}) },
      { label:'Pix pendentes',value:pending.count??0,icon:Clock3,sub:'Ainda dentro do prazo de 45 minutos',href:adminUrl('pagamentos',{state:'pending'}) },
    ];
    content = <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">{cards.map(({label,value,icon:Icon,sub,href}) => <Link prefetch={false} key={label} href={href} className="group min-w-0 break-words rounded-2xl border border-[#303034] bg-[#171719] p-4 hover:border-[#32D5B0] sm:p-5"><div className="flex items-center justify-between gap-2"><Icon className="h-5 w-5 text-[#5EEAD4]"/><ChevronRight className="h-4 w-4 text-zinc-400 group-hover:text-[#5EEAD4]"/></div><p className="mt-4 text-xs text-zinc-300 sm:text-sm">{label}</p><strong className="mt-1 block text-3xl font-bold">{value}</strong><p className="mt-2 text-xs text-zinc-400">{sub}</p></Link>)}</div>
      <div className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-emerald-800/70 bg-emerald-950/50 p-5 sm:p-7"><div><p className="text-sm font-medium text-emerald-200">Recebimentos Pix recentes</p><strong className="mt-2 block text-3xl font-extrabold sm:text-4xl">{brl(recent.data?.reduce((sum,p) => sum + p.amount_cents, 0) ?? 0)}</strong><p className="mt-2 text-xs text-emerald-200/70">Valor bruto de até 30 Pix confirmados, excluindo testes marcados. Não equivale à receita líquida.</p></div><Link prefetch={false} href={adminUrl('pagamentos',{state:'confirmed'})} className={linkClass}>Ver pagamentos <ChevronRight className="h-4 w-4"/></Link></div>
      <div className="grid gap-4 lg:grid-cols-3">{visibleNav.slice(1).map(([key,label,Icon,description]) => <Link prefetch={false} key={key} href={adminUrl(key)} className="rounded-2xl border border-[#303034] bg-[#171719] p-5 hover:border-[#32D5B0]"><Icon className="mb-3 h-5 w-5 text-[#5EEAD4]"/><h2 className="text-lg font-semibold">{label}</h2><p className="mt-2 text-sm text-zinc-400">{description}</p></Link>)}</div>
    </>;
  } else if (section === 'empresas') {
    let query = db.from('organizations').select('id,name,plan_tier,subscription_status,created_at,internal_license,current_period_end,billing_cycle,admin_test_record,admin_test_archived_at',{count:'exact'});
    if (filters.q) query = query.ilike('name', pattern(filters.q));
    if (filters.plan) query = query.eq('plan_tier',filters.plan);
    if (filters.license !== 'all') query = query.eq('internal_license',filters.license === 'internal');
    if (filters.records === 'archived') query = query.eq('admin_test_record',true).not('admin_test_archived_at','is',null);
    else { query = query.is('admin_test_archived_at',null); if (filters.records !== 'all') query = query.eq('admin_test_record', filters.records === 'test'); }
    if (filters.state === 'active') query = query.eq('subscription_status','active').neq('plan_tier','demo').or('current_period_end.is.null,current_period_end.gt.' + iso + ',and(billing_cycle.eq.monthly,current_period_end.gt.' + graceCutoff + ')');
    else if (filters.state === 'expired') query = query.eq('subscription_status','active').lte('current_period_end',iso).or('billing_cycle.is.null,billing_cycle.neq.monthly,current_period_end.lte.' + graceCutoff);
    else if (filters.state) query = query.eq('subscription_status',filters.state);
    if (filters.due === 'soon') query = query.gt('current_period_end',iso).lte('current_period_end',new Date(now+7*86400000).toISOString());
    if (filters.due === 'past') query = query.lte('current_period_end',iso);
    if (filters.due === 'none') query = query.is('current_period_end',null);
    const result = await query.order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+PAGE_SIZE-1);
    failed = !!result.error;
    content = <><FilterForm filters={filters}/><section className={sectionClass}><div className="border-b border-[#303034] p-5"><h2 className="font-bold">Empresas</h2><p className="mt-1 text-sm text-zinc-400">A lista padrão exclui contas internas e testes identificados. Identifique empresas que são exclusivamente de teste. Use Somente testes para removê-las da lista e Testes arquivados para restaurar. Nenhum dado é apagado.</p></div><div className="overflow-x-auto"><table className="table-cards admin-table w-full text-left text-sm sm:min-w-[820px]"><thead className="bg-[#111113] text-xs text-zinc-400"><tr>{['Empresa','Plano','Situação','Vencimento','Cadastro','Licença','Ações'].map(label=><th className="p-4" key={label}>{label}</th>)}</tr></thead><tbody>{result.data?.map(o=><tr key={o.id} className="border-t border-[#303034]"><td data-cell="main" className="break-words p-4 font-medium">{o.name}{o.admin_test_record && <span className="ml-2 rounded-lg bg-amber-500/15 px-2 py-1 text-xs text-amber-300">Teste</span>}</td><td data-label="Plano" className="p-4">{plan(o.plan_tier)}</td><td data-label="Situação" className="p-4">{orgStatus(o,now)}</td><td data-label="Vencimento" className="p-4">{o.internal_license ? 'Vitalícia' : date(o.current_period_end)}</td><td data-label="Cadastro" className="p-4">{date(o.created_at)}</td><td data-label="Licença" className="p-4"><span className={'rounded-full px-2.5 py-1 text-xs ' + (o.internal_license?'bg-teal-500/15 text-[#5EEAD4]':'bg-[#222224] text-zinc-300')}>{o.internal_license?'Interna vitalícia':'Comercial / demonstração'}</span></td><td data-label="Ações" className="p-4">{!o.internal_license && isOwner && user.user?.id===id && (o.admin_test_record || ['inactive','canceled','trialing'].includes(o.subscription_status)) && <TestOrganizationArchive id={o.id} name={o.name} archived={!!o.admin_test_archived_at} test={o.admin_test_record}/>}</td></tr>)}</tbody></table></div>{!result.data?.length && <Empty>Nenhuma empresa encontrada.</Empty>}<Pager filters={filters} total={result.count??0}/></section></>;
  } else if (section === 'pagamentos') {
    let query = db.from('billing_orders').select('id,organization_id,plan_tier,cycle,amount_cents,paid_at,created_at,admin_test_record,organizations(name,current_period_end,internal_license)',{count:'exact'}).eq('test_mode',false);
    if (filters.records !== 'all') query = query.eq('admin_test_record',filters.records === 'test');
    if (filters.plan) query = query.eq('plan_tier',filters.plan);
    if (filters.state === 'confirmed') query = query.not('paid_at','is',null);
    if (filters.state === 'pending') query = query.is('paid_at',null).gt('created_at',cutoff);
    if (filters.state === 'expired') query = query.is('paid_at',null).lte('created_at',cutoff);
    const result = await query.order(filters.state === 'confirmed' ? 'paid_at' : 'created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+PAGE_SIZE-1);
    failed = !!result.error;
    content = <><FilterForm filters={filters}/><section className={sectionClass}><div className="border-b border-[#303034] p-5"><h2 className="font-bold">Pedidos Pix</h2><p className="mt-1 text-sm text-zinc-400">Um pedido sem confirmação fica pendente por até 45 minutos. Prazo expirado não significa cancelamento definitivo no provedor. Somente Pix confirmados contam como recebidos; transações reais de teste estão incluídas. O vencimento indica a assinatura atual da empresa, não o pedido histórico.</p></div><div className="overflow-x-auto"><table className="table-cards admin-table w-full text-left text-sm sm:min-w-[960px]"><thead className="bg-[#111113] text-xs text-zinc-400"><tr>{['Empresa','Plano','Valor','Situação','Criado em','Pago em','Vencimento da assinatura atual'].map(label=><th className="p-4" key={label}>{label}</th>)}</tr></thead><tbody>{result.data?.map(p=>{
      const related = p.organizations as unknown as {name:string;current_period_end:string|null;internal_license:boolean} | {name:string;current_period_end:string|null;internal_license:boolean}[] | null;
      const org = Array.isArray(related) ? related[0] : related; const company = org?.name;
      const state = p.paid_at ? 'Confirmado' : Date.parse(p.created_at) > now-45*60000 ? 'Pendente' : 'Prazo expirado';
      return <tr key={p.id} className="border-t border-[#303034]"><td data-cell="main" className="break-words p-4 font-medium">{company || 'Empresa não identificada'}{p.admin_test_record && <span className="ml-2 rounded-lg bg-amber-500/15 px-2 py-1 text-xs text-amber-300">Pix de teste real</span>}</td><td data-label="Plano" className="p-4">{plan(p.plan_tier)} · {p.cycle==='annual'?'Anual':'Mensal'}</td><td data-label="Valor" className={'p-4 font-semibold ' + (p.paid_at?'text-emerald-400':'text-zinc-200')}>{brl(p.amount_cents)}</td><td data-label="Situação" className="p-4"><span className={'rounded-full px-2.5 py-1 text-xs ' + (p.paid_at?'bg-emerald-500/15 text-emerald-300':state==='Pendente'?'bg-amber-500/15 text-amber-300':'bg-[#222224] text-zinc-300')}>{state}</span></td><td data-label="Criado em" className="p-4">{date(p.created_at)}</td><td data-label="Pago em" className="p-4">{date(p.paid_at)}</td><td data-label="Vencimento da assinatura atual" className="p-4">{!org ? 'Empresa indisponível' : org.internal_license ? 'Vitalícia' : org.current_period_end ? date(org.current_period_end) : 'Sem data definida'}</td></tr>;
    })}</tbody></table></div>{!result.data?.length && <Empty>Nenhum pedido encontrado.</Empty>}<Pager filters={filters} total={result.count??0}/></section></>;
  } else if(section==='suporte') {
    if(!isOwner || !user.user?.id) notFound();
    content=<SupportProductCatalog db={db} adminId={user.user.id} params={params}/>;
  } else {
    let query = db.from('commercial_leads_admin').select('id,name,email,whatsapp,company_name,plan_interest,created_at,response_status,responded_at,archived_at',{count:'exact'});
    if (filters.state) query = query.eq('response_status',filters.state);
    if (filters.archive === 'archived') query = query.not('archived_at','is',null);
    else if (filters.archive !== 'all') query = query.is('archived_at',null);
    if (filters.q) query = query.ilike('company_name',pattern(filters.q));
    if (filters.plan) query = query.eq('plan_interest',filters.plan);
    const result = await query.order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+PAGE_SIZE-1);
    failed = !!result.error;
    if (isOwner && !failed && filters.page === 1 && !filters.q && !filters.plan && !filters.state && !filters.archive) renderedWatermark = result.data?.[0]?.created_at ?? null;
    const leads=(result.data ?? []).map(l => ({ id:l.id, name:l.name, email:l.email, whatsapp:l.whatsapp, company_name:l.company_name, plan:plan(l.plan_interest), received:date(l.created_at), response_status:l.response_status, responded:l.responded_at ? date(l.responded_at) : '', archived:l.archived_at ? date(l.archived_at) : '' }));
    content = <><FilterForm filters={filters}/><section className={sectionClass}><div className="border-b border-[#303034] p-5"><h2 className="font-bold">Central comercial</h2><p className="mt-1 text-sm text-zinc-400">{canOperateCommercial?'Prepare um rascunho, registre respostas manualmente e arquive solicitações sem apagar o histórico.':'Consulte os pedidos, contatos e a situação das respostas. Este perfil não pode enviar mensagens ou alterar registros.'}</p></div>{canOperateCommercial?<CommercialDesk leads={leads} defaultSender={commercialSender(user.user?.id,id,traineeId)}/>:<CommercialReadOnly leads={leads}/>}<Pager filters={filters} total={result.count??0}/></section></>;
  }

  console.info('platform_admin_dashboard_view');
  return <div className="admin-theme dark relative min-h-screen bg-[#0B0B0D] text-[#F5F5F7]" style={{colorScheme:'dark'}}>
    <aside className="flex flex-col border-r border-[#303034] bg-[#111113] lg:fixed lg:inset-y-0 lg:w-56 lg:overflow-y-auto">
      <div className="flex items-center gap-2.5 p-4"><span className="rounded-xl bg-[#222224] p-2 ring-1 ring-white/10 dark"><BrandLogo size="lg"/></span><div className="text-sm font-bold tracking-tight">Margenvo<span className="block text-xs font-normal text-[#5EEAD4]">{commercialSender(user.user?.id,id,traineeId)==='joao'?'João Vitor · Proprietário':isOwner?'Pedro · Proprietário':'Pedro · Comercial'}</span></div></div>
      <div className="px-3 pb-2 lg:px-2.5"><Link href="/dashboard" className="admin-nav-item border border-zinc-500 bg-[#222224] text-white hover:bg-zinc-700"><ArrowLeft className="h-4 w-4 shrink-0 text-[#5EEAD4]"/>Voltar ao dashboard</Link></div>
      <nav className="grid grid-cols-2 gap-1 px-3 pb-3 sm:flex sm:flex-wrap lg:flex-col lg:px-2.5 lg:py-2" aria-label="Seções administrativas">
        {visibleNav.map(([key,label,Icon])=><Link prefetch={false} href={adminUrl(key)} key={key} aria-current={section===key?'page':undefined} className={'admin-nav-item last:odd:col-span-2 ' + (section===key?'bg-teal-500/15 text-[#5EEAD4] ring-1 ring-teal-400/60':'text-zinc-300 hover:bg-[#222224] hover:text-white')}><Icon className="h-4 w-4 shrink-0 text-[#5EEAD4]"/>{label}{isOwner && key === 'comercial' && <CommercialUnread renderedWatermark={renderedWatermark}/>}</Link>)}
      </nav>
      <div className="mt-auto hidden p-5 lg:block"><div className="rounded-xl border border-[#303034] bg-[#111113] p-4 text-xs text-zinc-400"><div className="flex items-center gap-2 font-semibold text-[#5EEAD4]"><ShieldCheck className="h-4 w-4"/> Sessão protegida</div><p className="mt-2">Acesso restrito e autenticação de dois fatores.</p></div></div>
    </aside>
    <main className="min-w-0 px-4 py-6 sm:px-6 sm:py-6 lg:ml-56">
      <div className="mx-auto max-w-7xl space-y-5">
        <header><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#5EEAD4]">Centro de controle · Produção</p><h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-[28px]">{current[1]}</h1><p className="mt-2 text-sm text-zinc-400">{current[3]}</p>{!isOwner&&<p className="mt-3 inline-flex rounded-full border border-zinc-600 px-3 py-1 text-xs font-semibold text-zinc-300">Perfil comercial · Demais áreas somente leitura</p>}</header>
        {failed ? <section role="alert" className={sectionClass}><h2 className="p-5 font-bold">Consulta temporariamente indisponível.</h2><p className="px-5 pb-5 text-zinc-400">Tente novamente mais tarde.</p></section> : content}
        <footer className="flex items-center gap-2 text-xs text-zinc-400"><ShieldCheck className="h-4 w-4 shrink-0"/> Acesso protegido · Nenhuma chave ou senha exibida.</footer>
      </div>
    </main>
  </div>;
}
