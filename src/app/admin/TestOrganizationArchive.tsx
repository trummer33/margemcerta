'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function TestOrganizationArchive({id,name,archived,test}:{id:string;name:string;archived:boolean;test:boolean}) {
  const router=useRouter(); const [open,setOpen]=useState(false); const [busy,setBusy]=useState(false); const [confirmed,setConfirmed]=useState(false); const [error,setError]=useState('');
  const [unmark,setUnmark]=useState(false);
  const action=!test?'mark':archived?'restore':unmark?'unmark':'archive';
  const label=action==='mark'?'Marcar como teste':action==='restore'?'Restaurar':action==='unmark'?'Desmarcar teste':'Remover da lista';
  const confirmations={mark:'MARCAR',restore:'RESTAURAR',unmark:'DESMARCAR',archive:'ARQUIVAR'};
  async function send(){
    if(!confirmed||busy)return;
    setBusy(true);setError('');
    try{
      const r=await fetch('/api/admin/test-organizations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,action,confirm:confirmations[action]})});
      if(!r.ok)throw new Error(r.status===409?'A empresa não atende aos critérios de teste ou possui vínculo com cobrança/assinatura. Nenhum registro foi alterado.':'Não foi possível confirmar a ação. Atualize a lista antes de tentar novamente.');
      setOpen(false);setConfirmed(false);router.refresh();
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível concluir.');}finally{setBusy(false);}
  }
  return <div className="min-w-0 space-y-2">
    {!open?<div className="flex flex-wrap gap-2"><button type="button" className="admin-action admin-action-secondary" onClick={()=>{setUnmark(false);setOpen(true);setConfirmed(false);setError('');}}>{!test?'Marcar como teste':archived?'Restaurar':'Remover da lista'}</button>{test&&!archived&&<button type="button" className="admin-action admin-action-secondary" onClick={()=>{setUnmark(true);setOpen(true);setConfirmed(false);setError('');}}>Desmarcar teste</button>}</div>:<div className="min-w-[12rem] max-w-xs space-y-2 rounded-xl border border-zinc-600 p-3 text-left text-sm" role="group" aria-label={`${label} ${name}`}>
      <p className="font-semibold">{label}?</p>
      <p className="break-words font-medium">{name}</p>
      <p className="text-zinc-300">{action==='mark'?'Confirme somente se esta empresa foi criada exclusivamente para testes. Ela ficará fora dos indicadores comerciais.':action==='unmark'?'A empresa volta aos indicadores comerciais.':'A ação é reversível e afeta apenas a lista administrativa.'} Produtos, contas e pagamentos são preservados.</p>
      <label className="flex items-start gap-2"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} className="mt-1 h-4 w-4 shrink-0"/>Confirmo esta ação para a empresa indicada.</label>
      <div className="flex flex-wrap gap-2"><button className="admin-action admin-action-secondary" disabled={busy} type="button" onClick={()=>setOpen(false)}>Cancelar</button><button className="admin-action admin-action-primary disabled:opacity-50" type="button" disabled={!confirmed||busy} onClick={send}>{busy?'Processando…':label}</button></div>
      {error&&<p role="alert" className="text-red-300">{error}</p>}
    </div>}
  </div>;
}
