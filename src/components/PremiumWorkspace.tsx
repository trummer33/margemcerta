'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Building2, ChartNoAxesCombined, ChevronRight, LockKeyhole, SlidersHorizontal } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useApp } from '@/context/AppContext';
import { formatBRL, formatPercent } from '@/lib/pricing';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { PremiumArea, summarizeScenario } from '@/lib/premium';

type Unit = ReturnType<typeof summarizeScenario> & { id:string; name:string; includesFixedCost:boolean };
type Scenario = {price:number;cost:number;fee:number};
const base={price:0,cost:0,fee:0};
const fieldClass='w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const signed=(value:number)=>`${value>0?'+':''}${formatBRL(value)}`;
export function PremiumWorkspace({area}:{area:PremiumArea}){
  const {organization,user,isLoading,isAuthenticated,isDemoMode,activePlanTier}=useApp();
  const [draft,setDraft]=useState<Scenario>(base);
  const [applied,setApplied]=useState<Scenario>(base);
  const [requestCount,setRequestCount]=useState(0);
  const [response,setResponse]=useState<{key:string;units:Unit[];error:string|null;denied:boolean}|null>(null);
  const multi=area==='multi';
  const orgId=organization?.id;
  const userId=user?.id;
  const possible=!isDemoMode&&(multi?activePlanTier==='multi_loja':['pro','multi_loja'].includes(activePlanTier));
  const key=JSON.stringify([area,orgId,userId,applied,requestCount]);
  useEffect(()=>{
    if(isLoading||!isAuthenticated||!orgId||!userId||!possible)return;
    const signal=new AbortController();
    const run=async()=>{
      try{
        const client=createSupabaseBrowserClient();
        const session=await client?.auth.getSession();
        const token=session?.data.session?.access_token;
        const query=new URLSearchParams({organizationId:orgId,area,price:String(applied.price),cost:String(applied.cost),fee:String(applied.fee)});
        const res=await fetch(`/api/premium?${query}`,{cache:'no-store',headers:token?{Authorization:`Bearer ${token}`}:{},signal:signal.signal});
        const data=await res.json();
        if(!signal.signal.aborted) setResponse({key,units:res.ok?data.units:[],error:res.ok?null:data.error||'Consulta indisponível.',denied:res.status===401||res.status===403});
      }catch{if(!signal.signal.aborted)setResponse({key,units:[],error:'Não foi possível consultar. Tente novamente.',denied:false});}
    };void run();return()=>signal.abort();
  },[area,orgId,userId,possible,isLoading,isAuthenticated,applied,key]);
  const current=response?.key===key?response:null;
  const units=current?.units??[];
  const combined=units.reduce((acc,u)=>({revenue:acc.revenue+u.revenue,profit:acc.profit+u.profit,change:acc.change+u.projectedChange,count:acc.count+u.count,losses:acc.losses+u.losses}),{revenue:0,profit:0,change:0,count:0,losses:0});
  const title=multi?'Central de comando da rede':'Laboratório de rentabilidade';
  return <AppShell>
    <div className="mx-auto max-w-6xl space-y-6">
      <header className={`relative overflow-hidden rounded-3xl px-6 py-8 sm:px-9 sm:py-10 text-white ${multi?'bg-[#111b31]':'bg-[#10291f]'}`}>
        <div className={`mb-5 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold tracking-widest ${multi?'border-blue-300/40 text-blue-200':'border-emerald-300/40 text-emerald-200'}`}>{multi?<Building2 className="h-4 w-4"/>:<ChartNoAxesCombined className="h-4 w-4"/>}{multi?'MULTI-LOJA':'PRO'}</div>
        <h1 className="max-w-2xl text-3xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/80 sm:text-lg">{multi?'Veja as empresas sob sua propriedade lado a lado e entenda o efeito de novas estratégias de preço.':'Teste mudanças de preço, custos e comissões antes de alterar o seu catálogo.'}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/30 px-4 py-2.5 text-sm font-semibold hover:bg-white/10">Voltar ao painel principal <ChevronRight className="h-4 w-4"/></Link>
          <Link href={multi?'/configuracoes':'/produtos'} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/30 px-4 py-2.5 text-sm font-semibold hover:bg-white/10">{multi?'Gerenciar empresas':'Meu catálogo'} <ArrowUpRight className="h-4 w-4"/></Link>
        </div>
      </header>
      {possible && current && !current.error && <nav aria-label={multi?'Recursos Multi-Loja':'Recursos Pro'} className="glass-panel flex flex-wrap items-center gap-2 p-3">
        <span className="px-2 text-sm font-bold">{multi?'Recursos da rede':'Recursos do Pro'}</span>
        {(multi?[{href:'#cenarios',label:'Simular na rede'},{href:'#resultado',label:'Resultado da rede'},{href:'#empresas',label:'Comparar empresas'},{href:'#revisar',label:'Produtos a revisar'}]:[{href:'#cenarios',label:'Simular cenário'},{href:'#resultado',label:'Impacto no lucro'},{href:'#revisar',label:'Produtos a revisar'}]).map(item=><a key={item.href} href={item.href} className="btn-apple-secondary inline-flex min-h-10 items-center px-3 py-2 text-sm">{item.label}</a>)}
      </nav>}
      {!isLoading&&(!possible||current?.denied) ? <section className="glass-card-ios p-6 sm:p-8"><LockKeyhole className="h-7 w-7 text-zinc-500"/><h2 className="mt-4 text-xl font-bold">Acesso exclusivo {multi?'Multi-Loja':'Pro'}</h2><p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">{current?.error||'A área fica disponível após a confirmação de uma assinatura ativa compatível.'}</p><Link href="/precos" className="btn-apple-primary mt-5 inline-flex px-5 py-3 text-sm">Consultar planos</Link></section>:<>
      <section id="cenarios" className="glass-card-ios scroll-mt-24 p-5 sm:p-7" aria-labelledby="scenario-heading">
        <div className="flex flex-wrap justify-between gap-3 items-start"><div><div className="flex gap-2 items-center"><SlidersHorizontal className="h-5 w-5"/><h2 id="scenario-heading" className="text-xl font-bold">Monte um cenário</h2></div><p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Valor negativo reduz; positivo aumenta. Nenhum preço será salvo.</p></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">Simulação segura</span></div>
        <form onSubmit={e=>{e.preventDefault();setApplied({...draft});setRequestCount(v=>v+1)}} className="mt-5 grid gap-4 sm:grid-cols-3">
          {([{key:'price',label:'Alteração do preço (%)',min:-90,max:100},{key:'cost',label:'Alteração do custo de compra (%)',min:-90,max:100},{key:'fee',label:'Comissão (pontos percentuais)',min:-20,max:20}] as const).map(f=><label key={f.key} className="space-y-2 text-sm font-semibold"><span className="block">{f.label}</span><input type="number" min={f.min} max={f.max} step="0.1" required value={draft[f.key]} onChange={e=>setDraft(v=>({...v,[f.key]:Number(e.target.value)}))} className={fieldClass}/></label>)}
          <div className="flex flex-wrap gap-3 sm:col-span-3"><button type="submit" className="btn-apple-primary rounded-xl px-5 py-3 text-sm">Calcular impacto</button><button type="button" onClick={()=>{setDraft(base);setApplied(base);setRequestCount(v=>v+1)}} className="btn-apple-secondary rounded-xl px-5 py-3 text-sm">Restaurar cenário atual</button></div>
        </form>
      </section>
      {!current?<div role="status" className="glass-card-ios p-6 text-sm">Calculando dados cadastrados...</div>:current.error?<div role="alert" className="glass-card-ios p-6"><p>{current.error}</p><button className="btn-apple-secondary mt-4 px-4 py-2" onClick={()=>setRequestCount(v=>v+1)}>Tentar novamente</button></div>:<>
        <div id="resultado" className="scroll-mt-24"><h2 className="text-xl font-bold">{multi?'Resultado da rede':'Impacto no lucro'}</h2><p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">Cenário calculado: preço {applied.price}%, custo {applied.cost}%, comissão {applied.fee} p.p. O volume mensal é mantido constante. São projeções com os custos informados, não vendas reais nem previsão de demanda. {units.some(u=>!u.includesFixedCost)&&'Há unidades sem rateio de despesas fixas habilitado.'}</p></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[{label:'Receita estimada',value:formatBRL(combined.revenue)},{label:'Resultado estimado',value:formatBRL(combined.profit)},{label:'Mudança no resultado',value:signed(combined.change)},{label:'Produtos no prejuízo',value:String(combined.losses)}].map((card,i)=><article className="glass-card-ios p-5" key={card.label}><p className="text-sm text-zinc-600 dark:text-zinc-400">{card.label}</p><strong className={`mt-3 block text-2xl font-bold tabular-nums ${i===2?(combined.change>=0?'text-emerald-700 dark:text-emerald-300':'text-red-700 dark:text-red-300'):''}`}>{card.value}</strong></article>)}</div>
        {multi&&<section id="empresas" className="glass-card-ios scroll-mt-24 p-5 sm:p-7"><h2 className="text-xl font-bold">Empresas que você administra</h2><p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Somente empresas em que você é proprietário. {units.length===1?'Uma empresa disponível; outras aparecerão quando estiverem cadastradas sob sua propriedade.':''}</p><div className="mt-4 space-y-3">{[...units].sort((a,b)=>b.profit-a.profit).map(u=><article key={u.id} className="rounded-xl border border-zinc-300/60 p-4 dark:border-zinc-700"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-bold">{u.name}</h3><span className="text-sm text-zinc-600 dark:text-zinc-300">{u.count} produtos</span></div><div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4"><div><span className="block text-zinc-500">Resultado</span><strong>{formatBRL(u.profit)}</strong></div><div><span className="block text-zinc-500">Margem</span><strong>{u.margin==null?'Sem volume':formatPercent(u.margin)}</strong></div><div><span className="block text-zinc-500">Impacto do cenário</span><strong>{signed(u.projectedChange)}</strong></div><div><span className="block text-zinc-500">No prejuízo</span><strong>{u.losses}</strong></div></div></article>)}</div></section>}
        {!combined.count?<div id="revisar" className="glass-card-ios scroll-mt-24 p-6"><h2 className="font-bold">Seu painel começa com o primeiro produto.</h2><p className="mt-2 text-sm">Cadastre seus custos e preços para calcular cenários.</p><Link className="btn-apple-primary mt-4 inline-flex px-4 py-2" href="/produtos">Cadastrar produto <ArrowUpRight className="h-4 w-4"/></Link></div>:<section id="revisar" className="glass-card-ios scroll-mt-24 p-5 sm:p-7"><h2 className="text-xl font-bold">Produtos para revisar primeiro</h2><p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Menores margens calculadas em cada empresa, até 12 por empresa.</p>{units.filter(u=>u.risks.length).map(u=><div key={u.id} className="mt-5"><h3 className="mb-2 font-semibold">{u.name}</h3><div className="divide-y divide-zinc-300/50 dark:divide-zinc-700">{u.risks.map(r=><article key={r.id} className="grid grid-cols-2 gap-3 py-3 sm:grid-cols-[2fr_1fr_1fr_1fr]"><div className="col-span-2 sm:col-span-1"><strong className="block break-words">{r.name}</strong><span className="text-xs text-zinc-500 break-words">{r.sku||'Sem SKU'} · {r.channel}</span></div><div className="text-sm"><span className="block text-xs text-zinc-500">Preço simulado</span>{formatBRL(r.price)}</div><div className="text-sm"><span className="block text-xs text-zinc-500">Margem</span><strong className={r.unitProfit<0?'text-red-700 dark:text-red-300':''}>{formatPercent(r.margin)}</strong></div><div className="text-sm"><span className="block text-xs text-zinc-500">Resultado por unidade</span>{formatBRL(r.unitProfit)}</div></article>)}</div></div>)}</section>}
      </>}
      </>}
    </div>
  </AppShell>;
}
