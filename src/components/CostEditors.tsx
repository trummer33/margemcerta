'use client';

import { useState } from 'react';
import { calculatePaidTrafficCost, calculateSemijewelryCosts, nonnegative, type SemijewelryCost } from '@/lib/semijewelry';
import { formatBRL, formatPercent } from '@/lib/pricing';

function NumericField({label,value,onChange,step='0.01',max}: {label:string;value:number;onChange:(n:number)=>void;step?:string;max?:number}) {
  return <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">{label}
    <input aria-label={label} type="number" min={0} max={max} step={step} value={value}
      onChange={e=>onChange(max===undefined?nonnegative(e.target.value):Math.min(max,nonnegative(e.target.value)))}
      className="glass-input mt-1 w-full px-3 py-2 font-mono text-sm tabular-nums"/>
  </label>;
}

export function SemijewelryEditor({value,onChange,packaging,assembly,onExample}: {value:SemijewelryCost;onChange:(v:SemijewelryCost)=>void;packaging:number;assembly:number;onExample?:()=>void}) {
  const costs=calculateSemijewelryCosts(value,packaging,assembly);
  const edit=(key: keyof SemijewelryCost,n:number)=>onChange({...value,[key]:n});
  return <div className="glass-subpanel space-y-4 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold">Ficha de semijoias</h3><p className="text-xs text-zinc-500 dark:text-zinc-400">Custos por peça, sem duplicar embalagem ou montagem.</p></div>
      {onExample && <button type="button" onClick={onExample} className="btn-apple-secondary px-3 py-2 text-xs">Carregar exemplo fictício</button>}</div>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <NumericField label="Peça bruta (R$)" value={value.rawPiece} onChange={n=>edit('rawPiece',n)}/>
      <NumericField label="Pedras e insumos (R$)" value={value.stonesCost} onChange={n=>edit('stonesCost',n)}/>
    </div>
    <label className="block text-xs font-medium">Como o banho é cobrado?
      <select aria-label="Método de custo do banho" value={value.platingMode} onChange={e=>onChange({...value,platingMode:e.target.value as SemijewelryCost['platingMode']})} className="glass-input mt-1 w-full px-3 py-2 text-sm">
        <option value="quoted">Valor pronto por peça (terceirizado)</option><option value="formula">Estimativa por peso e milésimos</option></select>
    </label>
    {value.platingMode==='quoted'?<NumericField label="Banho cobrado (R$ por peça)" value={value.quotedPlatingCost} onChange={n=>edit('quotedPlatingCost',n)}/>:<>
      <label className="block text-xs font-medium">Metal do banho
        <select aria-label="Metal do banho" value={value.metal??'ouro'} onChange={e=>onChange({...value,metal:e.target.value as SemijewelryCost['metal']})} className="glass-input mt-1 w-full px-3 py-2 text-sm"><option value="ouro">Ouro</option><option value="prata">Prata</option><option value="rodio">Ródio</option><option value="outro">Outro</option></select>
      </label>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <NumericField label="Peso da peça (g)" value={value.weightGrams} step="0.001" onChange={n=>edit('weightGrams',n)}/>
        <NumericField label="Milésimos (fator informado)" value={value.thousandths} step="0.001" onChange={n=>edit('thousandths',n)}/>
        <NumericField label="Preço do metal (R$/g)" value={value.metalPricePerGram} onChange={n=>edit('metalPricePerGram',n)}/>
        <NumericField label="Mão de obra do banho (R$)" value={value.platingLabor} onChange={n=>edit('platingLabor',n)}/>
      </div>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">Estimativa: peso × milésimos ÷ 1.000 × cotação do metal + serviço de banho. Confirme o critério com seu fornecedor; espessura em micra não é equivalente a milésimos de peso. Cotação inserida manualmente.</p>
    </>}
    <NumericField label="Acréscimo para perdas (%)" max={100} value={value.lossRate} step="0.1" onChange={n=>edit('lossRate',n)}/>
    <p className="text-xs text-zinc-500 dark:text-zinc-400">A perda é um acréscimo sobre bruto, banho, pedras, montagem e embalagem. Não se trata de percentual de rendimento.</p>
    <div className="grid grid-cols-2 gap-3 rounded-xl border border-black/10 p-3 text-xs dark:border-white/10">
      <div>Banho<strong className="block text-sm">{formatBRL(costs.plating)}</strong></div><div>Perdas<strong className="block text-sm">{formatBRL(costs.loss)}</strong></div>
      <div>Custo de materiais + perdas (CMV)<strong className="block text-sm">{formatBRL(costs.cmv)}</strong></div><div>Custo direto por peça<strong className="block text-lg text-emerald-600 dark:text-emerald-400">{formatBRL(costs.total)}</strong></div>
    </div>
  </div>;
}

export function PaidTrafficEditor({value,onChange,sellingPrice,netProfit,monthlyUnits}: {value:number;onChange:(n:number)=>void;sellingPrice:number;netProfit?:number;monthlyUnits?:number}) {
  const [spend,setSpend]=useState(0);const [units,setUnits]=useState(0);const [error,setError]=useState('');
  const [allocation,setAllocation]=useState<'campaign'|'all'>('campaign');
  const [totalUnits,setTotalUnits]=useState(0);
  const estimated=allocation==='all' && totalUnits<units?null:calculatePaidTrafficCost(spend,allocation==='all'?totalUnits:units);
  const roas=spend>0&&units>0?sellingPrice*units/spend:null;
  const apply=()=>{if(estimated===null){setError('Informe um investimento e uma quantidade inteira positiva de vendas. No rateio geral, o total não pode ser menor que as vendas atribuídas.');return;}onChange(estimated);setError('');};
  return <div className="glass-subpanel space-y-3 p-4"><h3 className="text-sm font-semibold">Tráfego pago · aquisição</h3>
    <p className="text-xs text-zinc-500 dark:text-zinc-400">Informe o custo de anúncios por unidade. Se misturar vendas orgânicas e pagas, rateie pelo total de unidades do mesmo período. Não duplique o gasto nos custos fixos.</p>
    <NumericField label="Tráfego pago por unidade (R$)" value={value} onChange={onChange} step="0.0001"/>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><NumericField label="Investimento no período (R$)" value={spend} onChange={setSpend}/><NumericField label="Unidades vendidas atribuídas à campanha" value={units} onChange={setUnits} step="1"/></div>
    <label className="block text-xs font-medium">Forma de alocação do custo<select aria-label="Forma de alocação do custo" value={allocation} onChange={e=>setAllocation(e.target.value as 'campaign'|'all')} className="glass-input mt-1 w-full px-3 py-2 text-sm"><option value="campaign">Somente unidades atribuídas à campanha</option><option value="all">Ratear entre vendas pagas e orgânicas</option></select></label>
    {allocation==='all'&&<NumericField label="Total de unidades vendidas no mesmo período" value={totalUnits} onChange={setTotalUnits} step="1"/>}
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs"><span>Estimativa por unidade: <strong>{estimated===null?'—':formatBRL(estimated)}</strong>{roas!==null&&<> · ROAS estimado: <strong>{roas.toFixed(2)}×</strong></>}</span>
      <button type="button" onClick={apply} className="btn-apple-secondary px-3 py-2 text-xs">Aplicar custo calculado</button></div>
    {error&&<p role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    {netProfit!==undefined&&<p className="text-xs">Margem após anúncios: <strong>{sellingPrice>0?formatPercent(netProfit/sellingPrice*100):'—'}</strong>{monthlyUnits!==undefined&&<> · Projeção de custo de anúncios no volume informado: <strong>{formatBRL(value*monthlyUnits)}</strong></>}</p>}
    <p className="text-xs text-zinc-500 dark:text-zinc-400">ROAS é receita estimada dividida pelo gasto, não lucro. Use a mesma janela de atribuição; não há conexão automática com Meta/Google Ads.</p>
  </div>;
}
