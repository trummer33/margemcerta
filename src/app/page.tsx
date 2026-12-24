'use client';

import React,{useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {ArrowRight,Calculator,Check,FileBarChart2,Layers,Gem,Shirt,Droplets,ShoppingBag} from 'lucide-react';
import {PublicHeader} from '@/components/PublicHeader';
import {PublicFooter} from '@/components/PublicFooter';
import {LazyMiniSimulatorSheet} from '@/components/LazyMiniSimulatorSheet';
import {usePublicSimulator} from '@/hooks/usePublicSimulator';
import {PublicPricingDemo} from '@/components/PublicPricingDemo';
import {useApp} from '@/context/AppContext';
import {formatBRL,formatPercent,calculateProductMetrics} from '@/lib/pricing';
import {DEMO_PRODUCTS} from '@/lib/demo-data';

const SHORTCUT_CARDS = [
  {href:'/como-funciona',title:'Precificação inteligente',desc:'Calcule o preço sugerido a partir de custos, taxas e margem.',icon:Calculator},
  {href:'/canais',title:'Canais lado a lado',desc:'Compare venda direta, revenda e marketplaces.',icon:Layers},
  {href:'/como-funciona#auditoria',title:'Auditoria e reconciliação',desc:'Identifique diferenças de taxas em extratos compatíveis.',icon:FileBarChart2},
];
const HOME_PLANS = [
  {
    id: 'essencial',
    name: 'Essencial',
    monthly: 79,
    summary: 'Para sair das planilhas com precisão.',
    bullets: [
      'Até 50 SKUs ativos',
      'Simulador com Markup Divisor',
      'Presets de venda direta e marketplaces',
    ],
    cta: 'Começar Essencial',
    popular: false,
  },
  {
    id: 'pro',
    name: 'Pro',
    monthly: 169,
    summary: 'Para escalar lucro em múltiplos canais.',
    bullets: [
      'SKUs e exportações ilimitadas',
      'Laboratório Pro: simule cenários e impacto no lucro',
      'Reconciliação de taxas e Modo Reverso',
      'Auditoria em PDF e link para WhatsApp',
    ],
    cta: 'Assinar Plano Pro',
    popular: true,
  },
  {
    id: 'multi_loja',
    name: 'Multi-Loja',
    monthly: 349,
    summary: 'Para redes, grupos e múltiplas empresas.',
    bullets: [
      'Painel Multi-Loja: compare margens e resultados das suas empresas',
      'Inclui o Laboratório Pro',
      'Múltiplas lojas e CNPJs isolados',
      'Onboarding assistido da ficha técnica',
      'Suporte prioritário dedicado',
    ],
    cta: 'Escolher Multi-Loja',
    popular: false,
  },
];


const examples = [
  {category:'Semijoias',title:'Semijoia',icon:Gem,desc:'Banho, pedras e perdas.',position:'left center'},
  {category:'Perfumaria',title:'Perfume',icon:Droplets,desc:'Volume, frasco e envase.',position:'center center'},
  {category:'Confecção',title:'Moda e vestuário',icon:Shirt,desc:'Tecido, aviamentos e costura.',position:'right center'},
] as const;

export default function HomePage(){
  const router=useRouter();
  const {isAuthenticated,isDemoMode}=useApp();
  const {openSimulator,isLoading}=usePublicSimulator();
  const [sheetOpen,setSheetOpen]=useState(false);
  const [activeExample,setActiveExample]=useState<(typeof examples)[number]['category']>('Semijoias');
  const [billingCycle,setBillingCycle]=useState<'monthly'|'annual'>('monthly');
  const handleGetStarted=()=>router.push(isAuthenticated&&!isDemoMode?'/dashboard':'/entrar?mode=signup');

  return <div className="min-h-screen w-full text-[#18252E] dark:text-[#F7F8F5]">
    <PublicHeader onOpenSimulator={()=>setSheetOpen(true)} manageOwnSheet={false}/>
    <main className="mx-auto max-w-6xl px-4 sm:px-7">
      <section className="grid items-center gap-6 py-8 sm:py-14 lg:grid-cols-[1.2fr_.8fr] lg:gap-14">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[.13em] sm:text-xs sm:tracking-[.16em] text-[#087E73] dark:text-[#5EEAD4]">Precificação · Custos · Margem de lucro</p>
          <h1 className="mt-3 text-[clamp(1.95rem,8vw,2.5rem)] font-extrabold leading-[1.08] tracking-[-.045em] sm:mt-4 sm:text-5xl lg:text-6xl">Preço certo.<br/>Margem no controle.</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed sm:mt-5 text-slate-600 dark:text-slate-300 sm:text-lg">A Margenvo ajuda você a calcular custos, comissões, impostos e tráfego pago, comparar canais de venda e encontrar o preço ideal para sua margem.</p>
          <div className="mt-5 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:mt-7 sm:flex sm:flex-wrap sm:gap-3">
            <button type="button" onClick={()=>document.getElementById('simulacao-publica')?.scrollIntoView({behavior:'smooth',block:'start'})} className="btn-apple-primary min-h-11 justify-center px-3 py-2.5 text-sm font-semibold sm:min-h-12 sm:px-5 sm:py-3">Simular agora <ArrowRight className="h-4 w-4"/></button>
            <button type="button" onClick={handleGetStarted} className="btn-apple-secondary min-h-11 justify-center px-3 py-2.5 text-sm font-semibold sm:min-h-12 sm:px-5 sm:py-3">{isAuthenticated&&!isDemoMode?'Acessar painel':'Criar conta grátis'}</button>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Sem compromisso. Simule com seus próprios números.</p>
        </div>
        <PublicPricingDemo/>
      </section>

      <section aria-labelledby="nichos-titulo" className="pb-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
          <div><h2 id="nichos-titulo" className="text-xl font-bold tracking-tight sm:text-2xl">Fichas de custo para seu negócio</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Escolha um nicho e veja um exemplo calculado pelo simulador.</p></div>
          <button type="button" disabled={isLoading} onClick={()=>openSimulator()} className="text-sm font-semibold text-[#087E73] dark:text-[#5EEAD4]">Testar grátis sem cadastro →</button>
        </div>
        <div role="group" aria-label="Escolher exemplo de nicho" className="mb-3 grid grid-cols-3 gap-2 sm:hidden">
          {examples.map(({category,title,icon:Icon})=><button type="button" key={category} aria-pressed={activeExample===category} aria-controls={`exemplo-${category}`} onClick={()=>setActiveExample(category)} className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-[11px] font-semibold leading-tight ${activeExample===category?'border-[#087E73] bg-[#E8F3F0] text-[#066B62] dark:border-[#32D5B0] dark:bg-[#103332] dark:text-[#5EEAD4]':'border-zinc-200 text-zinc-600 dark:border-[#303034] dark:text-zinc-300'}`}><Icon className="h-4 w-4" aria-hidden="true"/>{title}</button>)}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {examples.map(({category,title,icon:Icon,desc,position})=>{
            const product=DEMO_PRODUCTS.find(p=>p.category===category)!;
            const metrics=calculateProductMetrics(product);
            return <article key={category} id={`exemplo-${category}`} className={`glass-panel min-w-0 overflow-hidden ${activeExample===category?'block':'hidden sm:block'}`}>
              <div aria-label={`Foto ilustrativa de ${title.toLowerCase()}`} role="img" className="h-36 bg-[#EDEBE5] sm:h-auto sm:aspect-[3/2]" style={{backgroundImage:'url(/images/nichos-margenvo.webp)',backgroundSize:'300% auto',backgroundPosition:position,backgroundRepeat:'no-repeat'}}/>
              <div className="p-3.5 sm:p-4"><h3 className="flex items-center gap-2 text-base font-bold"><Icon className="h-4 w-4 text-[#087E73] dark:text-[#5EEAD4]"/>{title}</h3><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{desc}</p>
              <dl className="mt-3 space-y-2 text-sm"><div className="flex justify-between gap-2"><dt>Custo por unidade</dt><dd className="font-semibold tabular-nums">{formatBRL(metrics.totalUnitCost)}</dd></div><div className="flex justify-between gap-2"><dt>Margem desejada</dt><dd className="font-semibold tabular-nums">{formatPercent(product.desired_margin)}</dd></div></dl>
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[#E8F3F0] px-3 py-2.5 text-[#066B62] dark:bg-[#103332] dark:text-[#5EEAD4]"><span className="text-xs font-semibold">Preço sugerido</span><strong className="text-lg tabular-nums">{metrics.idealPrice===null?'—':formatBRL(metrics.idealPrice)}</strong></div>
              </div>
            </article>;
          })}
        </div>
        <div className="glass-panel mt-4 flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"><div className="flex gap-3"><ShoppingBag className="mt-1 h-6 w-6 shrink-0 text-[#087E73] dark:text-[#5EEAD4]"/><div><h3 className="font-bold">Varejo, comércio e revenda</h3><p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Use a ficha geral para qualquer produto, incluindo alimentação, lojas e serviços. Insira os custos e compare canais.</p></div></div><button type="button" onClick={()=>openSimulator({category:'Varejo',productName:'',cmv:0,packagingCost:0,laborCost:0,paidTrafficCost:0,sellingPrice:0})} disabled={isLoading} className="btn-apple-secondary min-h-11 shrink-0 px-4 text-sm">Testar ficha geral <ArrowRight className="h-4 w-4"/></button></div><p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">Valores ilustrativos, não ofertas comerciais.</p>
      </section>

      <section className="grid gap-3 border-y border-[#DCE3E0] py-7 dark:border-[#303034] md:grid-cols-3">
      {SHORTCUT_CARDS.map(({href,title,desc,icon:Icon})=><Link key={title} href={href} className="group flex items-start gap-3 rounded-xl p-3 transition-colors hover:bg-white dark:hover:bg-[#171719]"><Icon className="mt-1 h-6 w-6 shrink-0 text-[#087E73] dark:text-[#5EEAD4]"/><div><h3 className="font-bold">{title}</h3><p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{desc}</p><span className="mt-2 inline-block text-xs font-semibold text-[#087E73] dark:text-[#5EEAD4]">Explorar →</span></div></Link>)}
      </section>

      <section id="planos" className="py-12 sm:py-16">
        <header className="mb-7 text-center"><h2 className="text-2xl font-extrabold tracking-tight sm:text-4xl">Planos simples para crescer com margem</h2><p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Escolha o ideal para a sua operação.</p>
          <div className="mt-5 inline-flex rounded-xl border border-[#DCE3E0] p-1 dark:border-[#303034]">{(['monthly','annual'] as const).map(cycle=><button key={cycle} aria-pressed={billingCycle===cycle} onClick={()=>setBillingCycle(cycle)} type="button" className={`rounded-lg px-4 py-2 text-sm font-semibold ${billingCycle===cycle?'bg-[#087E73] text-white':'text-slate-600 dark:text-slate-300'}`}>{cycle==='monthly'?'Mensal':'Anual (-20%)'}</button>)}</div>
        </header>
        <div className="grid gap-4 lg:grid-cols-3">{HOME_PLANS.map(plan=>{const price=billingCycle==='annual'?Math.round(plan.monthly*.8):plan.monthly;return <article key={plan.id} className={`glass-panel flex flex-col p-6 ${plan.popular?'ring-1 ring-[#087E73] dark:ring-[#32D5B0]':''}`}>
          <h3 className="flex items-center justify-between gap-2 text-lg font-bold">{plan.name}{plan.popular&&<span className="rounded-full bg-[#E8F3F0] px-2.5 py-1 text-xs text-[#066B62] dark:bg-[#103332] dark:text-[#5EEAD4]">Recomendado</span>}</h3><p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{plan.summary}</p>
          <div className="mt-5 flex items-baseline gap-1"><strong className="text-3xl tracking-tight tabular-nums">{formatBRL(price)}</strong><span className="text-xs text-slate-500">/mês</span></div>
          {billingCycle==='annual'&&<p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{formatBRL(price*12)} cobrados por ano</p>}
          <ul className="my-5 flex-1 space-y-2.5 text-sm">{plan.bullets.map(bullet=><li className="flex gap-2" key={bullet}><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#087E73] dark:text-[#5EEAD4]"/>{bullet}</li>)}</ul>
          <Link href={`/precos?cycle=${billingCycle}`} className={`min-h-11 px-4 py-2.5 text-sm ${plan.popular?'btn-apple-primary':'btn-apple-secondary'}`}>{plan.cta}<ArrowRight className="h-4 w-4"/></Link>
        </article>})}</div>
      </section>
      <section className="glass-panel flex flex-wrap items-center justify-between gap-5 p-6 sm:p-8"><div><h2 className="text-xl font-bold">Pronto para enxergar sua margem?</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Comece com uma simulação e seus próprios números.</p></div><button type="button" onClick={handleGetStarted} className="btn-apple-primary min-h-12 px-5 text-sm">{isAuthenticated&&!isDemoMode?'Acessar painel':'Criar conta agora'}<ArrowRight className="h-4 w-4"/></button></section>
    </main>
    <PublicFooter/>
    <LazyMiniSimulatorSheet open={sheetOpen} onClose={()=>setSheetOpen(false)}/>
  </div>;
}
