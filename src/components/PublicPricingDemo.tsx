'use client';
import React,{useState} from 'react';
import {ArrowRight,Calculator} from 'lucide-react';
import {calculatePricing,formatBRL,formatPercent} from '@/lib/pricing';
import {usePublicSimulator} from '@/hooks/usePublicSimulator';

const fields=[
 {key:'cost',label:'Custo por unidade',prefix:'R$',max:1000000},
 {key:'price',label:'Preço de venda',prefix:'R$',max:1000000},
 {key:'fees',label:'Comissões e taxas',prefix:'%',max:99},
 {key:'tax',label:'Impostos',prefix:'%',max:99},
 {key:'ads',label:'Tráfego pago / venda',prefix:'R$',max:1000000},
 {key:'margin',label:'Margem desejada',prefix:'%',max:99},
] as const;
type Field = typeof fields[number]['key'];
const DEFAULTS:Record<Field,string>={cost:'50',price:'100',fees:'12',tax:'6',ads:'0',margin:'25'};
export function PublicPricingDemo(){
 const [draft,setDraft]=useState(DEFAULTS);
 const {openSimulator,isLoading}=usePublicSimulator();
 const parsed=Object.fromEntries(fields.map(f=>[f.key,Number(draft[f.key].trim().replace(',','.'))])) as Record<Field,number>;
 const valid=fields.every(f=>draft[f.key].trim()!==''&&Number.isFinite(parsed[f.key])&&parsed[f.key]>=0&&parsed[f.key]<=f.max)&&parsed.price>0;
 const result=valid?calculatePricing({cmv:parsed.cost,packagingCost:0,laborCost:0,paidTrafficCost:parsed.ads,commissionRate:parsed.fees,paymentFeeRate:0,anticipationFeeRate:0,fixedFee:0,taxRate:parsed.tax,sellingPrice:parsed.price,desiredMargin:parsed.margin}):null;
 return <aside tabIndex={-1} id="simulacao-publica" className="glass-panel scroll-mt-20 sm:scroll-mt-24 min-w-0 p-3 min-[360px]:p-4 sm:p-5 lg:p-6" aria-label="Simulador interativo de preço">
  <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#087E73] dark:text-[#5EEAD4]">Simulação ao vivo · sem cadastro</p><h2 className="mt-1 text-base sm:mt-2 sm:text-lg font-bold">Quanto sobra em uma venda?</h2></div><Calculator className="h-5 w-5 shrink-0 text-[#087E73] dark:text-[#5EEAD4]" aria-hidden="true"/></div>
  <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:gap-3">
   {fields.map(f=><label key={f.key} className="min-w-0 text-xs font-medium text-zinc-600 dark:text-zinc-300 max-sm:flex max-sm:flex-col">{f.label}<span className="hidden sm:contents"> ({f.prefix})</span><span className="relative mt-auto block sm:contents"><span aria-hidden="true" className="pointer-events-none absolute bottom-3.5 right-3 text-xs text-zinc-600 dark:text-zinc-300 sm:hidden">{f.prefix}</span><input type="text" inputMode="decimal" aria-label={f.label+' ('+f.prefix+')'} value={draft[f.key]} onChange={e=>setDraft(d=>({...d,[f.key]:e.target.value}))} className="glass-input mt-1 min-h-11 w-full pl-2.5 pr-9 sm:pr-2.5 text-base tabular-nums"/></span></label>)}
  </div>
  {(!valid||result?.validationError)&&<p role="alert" className="mt-3 text-xs font-medium text-red-700 dark:text-red-300">{!valid?'Preencha valores válidos, com preço de venda maior que zero.':result?.validationError}</p>}
  {result&&<div aria-live="polite" className="mt-3 sm:mt-4 grid grid-cols-2 gap-2">
    <div className={`rounded-xl p-2 min-[360px]:p-3 ${result.netProfit>=0?'bg-[#E8F3F0] text-[#066B62] dark:bg-[#103332] dark:text-[#5EEAD4]':'bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-300'}`}><span className="block text-xs font-semibold">Lucro estimado</span><strong className="mt-1 block break-words text-base min-[360px]:text-lg sm:text-xl tabular-nums">{formatBRL(result.netProfit)}</strong><span className="text-xs">{formatPercent(result.netMarginPct)} de margem</span></div>
    <div className="glass-subpanel p-2 min-[360px]:p-3"><span className="block text-xs font-semibold">Preço sugerido</span><strong className="mt-1 block break-words text-base min-[360px]:text-lg sm:text-xl tabular-nums">{result.idealPrice===null?'Inviável':formatBRL(result.idealPrice)}</strong><span className="text-xs max-sm:block max-sm:mt-1 text-zinc-600 sm:text-zinc-500 dark:text-zinc-400">Para a margem desejada</span></div>
  </div>}
  <p className="mt-3 text-xs sm:text-[11px] leading-relaxed text-zinc-600 sm:text-zinc-500 dark:text-zinc-400">Cenário estimado. Informe embalagem e mão de obra dentro do custo ou use a ficha completa. Não inclui taxa fixa, antecipação ou gastos fixos separados.</p>
  <button type="button" aria-busy={isLoading} disabled={!valid||isLoading} onClick={()=>openSimulator({productName:'Cenário da página inicial',cmv:parsed.cost,packagingCost:0,laborCost:0,paidTrafficCost:parsed.ads,commissionRate:parsed.fees,paymentFeeRate:0,anticipationFeeRate:0,fixedFee:0,taxRate:parsed.tax,sellingPrice:parsed.price,desiredMargin:parsed.margin,customFees:true})} className="btn-apple-primary mt-4 min-h-11 w-full px-3 py-2 text-sm">{isLoading?'Carregando simulador…':'Continuar no simulador completo'} <ArrowRight className="h-4 w-4"/></button>
 </aside>;
}
