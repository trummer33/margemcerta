'use client';
import React,{useState} from 'react';
import {ArrowRight,Calculator,ChevronDown} from 'lucide-react';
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
 const [expanded,setExpanded]=useState(false);
 const [draft,setDraft]=useState(DEFAULTS);
 const {openSimulator,isLoading}=usePublicSimulator();
 const parsed=Object.fromEntries(fields.map(f=>[f.key,Number(draft[f.key].trim().replace(',','.'))])) as Record<Field,number>;
 const valid=fields.every(f=>draft[f.key].trim()!==''&&Number.isFinite(parsed[f.key])&&parsed[f.key]>=0&&parsed[f.key]<=f.max)&&parsed.price>0;
 const result=valid?calculatePricing({cmv:parsed.cost,packagingCost:0,laborCost:0,paidTrafficCost:parsed.ads,commissionRate:parsed.fees,paymentFeeRate:0,anticipationFeeRate:0,fixedFee:0,taxRate:parsed.tax,sellingPrice:parsed.price,desiredMargin:parsed.margin}):null;
 const renderField=(f:typeof fields[number])=><label key={f.key} className="min-w-0 text-xs font-medium text-zinc-600 dark:text-zinc-300"><span className="max-sm:block max-sm:min-h-4">{f.key==='cost'||f.key==='price'?<><span className="sm:hidden">{f.key==='cost'?'Custo unitário':'Preço'} (R$)</span><span className="hidden sm:inline">{f.label} ({f.prefix})</span></>:f.label+' ('+f.prefix+')'}</span><input type="text" inputMode="decimal" aria-label={f.label+' ('+f.prefix+')'} value={draft[f.key]} onChange={e=>setDraft(d=>({...d,[f.key]:e.target.value}))} className="glass-input mt-1 min-h-11 w-full px-2.5 text-base tabular-nums"/></label>;
 const value=(key:Field)=>draft[key].trim() && Number.isFinite(parsed[key]) && parsed[key]>=0 && parsed[key]<=fields.find(f=>f.key===key)!.max ? draft[key].trim().replace('.',',') : '—';
 return <aside tabIndex={-1} id="simulacao-publica" className="glass-panel scroll-mt-20 sm:scroll-mt-24 p-3 min-w-0 sm:p-5 lg:p-6" aria-label="Simulador interativo de preço">
  <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#087E73] dark:text-[#5EEAD4]"><span className="sm:hidden">Simulação sem cadastro</span><span className="hidden sm:inline">Simulação ao vivo · sem cadastro</span></p><h2 className="mt-1 text-base font-bold sm:mt-2 sm:text-lg">Quanto sobra em uma venda?</h2></div><Calculator className="max-[360px]:hidden h-5 w-5 shrink-0 text-[#087E73] dark:text-[#5EEAD4]" aria-hidden="true"/></div>
  <div className="mt-2 grid grid-cols-2 gap-2 sm:mt-4 sm:gap-3">
   {fields.slice(0,2).map(renderField)}
   <button type="button" aria-expanded={expanded} aria-controls="ajustes-simulacao" onClick={()=>setExpanded(open=>!open)}
    className="col-span-2 flex min-h-11 items-center justify-between gap-2 rounded-lg text-left text-xs text-zinc-700 dark:text-zinc-300 sm:hidden">
    <span className="min-w-0 break-words leading-5">
     <span className="block font-semibold text-[#066B62] dark:text-[#5EEAD4]">Custos e ajustes</span>
     Comissões e taxas {value('fees')}% · Impostos {value('tax')}%<br/>
     Tráfego por venda R$ {value('ads')} · Meta {value('margin')}%
    </span>
    <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 ${expanded?'rotate-180':''}`}/>
   </button>
   <div id="ajustes-simulacao" className={expanded?'contents':'hidden sm:contents'}>
    {fields.slice(2).map(renderField)}
   </div>
  </div>
  {(!valid||result?.validationError)&&<p role="alert" className="mt-3 text-xs font-medium text-red-700 dark:text-red-300">{!valid?'Preencha valores válidos, com preço de venda maior que zero.':result?.validationError}</p>}
  {result&&<div aria-live="polite" className="mt-2 grid grid-cols-2 gap-2 sm:mt-4">
    <div className={`rounded-xl p-2 sm:p-3 ${result.netProfit>=0?'bg-[#E8F3F0] text-[#066B62] dark:bg-[#103332] dark:text-[#5EEAD4]':'bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-300'}`}><span className="block text-xs font-semibold">Lucro estimado</span><strong className="mt-1 block break-words text-base sm:text-xl tabular-nums">{formatBRL(result.netProfit)}</strong><span className="text-xs">{formatPercent(result.netMarginPct)} de margem</span></div>
    <div className="glass-subpanel p-2 sm:p-3"><span className="block text-xs font-semibold">Preço sugerido</span><strong className="mt-1 block break-words text-base sm:text-xl tabular-nums">{result.idealPrice===null?'Inviável':formatBRL(result.idealPrice)}</strong><span className="text-xs text-zinc-600 sm:text-zinc-500 dark:text-zinc-400"><span className="sm:hidden">Meta de {value('margin')}%</span><span className="hidden sm:inline">Para a margem desejada</span></span></div>
  </div>}
  <p className="mt-3 text-xs sm:text-[11px] leading-relaxed text-zinc-600 sm:text-zinc-500 dark:text-zinc-400"><span className="sm:hidden">Inclua embalagem e mão de obra no custo. A estimativa não inclui taxa fixa, antecipação nem gastos fixos separados.</span><span className="hidden sm:inline">Cenário estimado; informe embalagem e mão de obra dentro do custo ou use a ficha completa. Não inclui taxa fixa, antecipação ou gastos fixos separados.</span></p>
  <button type="button" disabled={!valid||isLoading} onClick={()=>openSimulator({productName:'Cenário da página inicial',cmv:parsed.cost,packagingCost:0,laborCost:0,paidTrafficCost:parsed.ads,commissionRate:parsed.fees,paymentFeeRate:0,anticipationFeeRate:0,fixedFee:0,taxRate:parsed.tax,sellingPrice:parsed.price,desiredMargin:parsed.margin,customFees:true})} className="btn-apple-primary max-sm:!bg-transparent max-sm:border max-sm:border-current max-sm:text-[#066B62] max-sm:dark:text-[#5EEAD4] max-sm:hover:!bg-[#087E73]/10 mt-4 min-h-11 w-full px-3 py-2 text-sm">Continuar no simulador completo <ArrowRight className="h-4 w-4"/></button>
 </aside>;
}
