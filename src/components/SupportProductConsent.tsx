'use client';
import { useEffect,useState } from 'react';

type Target='primary'|'secondary';
type Consent={enabled:boolean;active:boolean;expiresAt:string|null;targets?:Target[];activeTarget?:Target|null};
const label=(target:Target)=>target==='secondary'?'Administrador adicional (Pedro)':'Administrador principal (João)';
export function SupportProductConsent({organizationId,companyName}:{organizationId:string;companyName:string}) {
  const [status,setStatus]=useState<Consent|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [confirmed,setConfirmed]=useState(false);
  const [target,setTarget]=useState<Target>('primary');
  useEffect(()=>{
    const abort=new AbortController();
    fetch('/api/support/product-consent?organizationId='+encodeURIComponent(organizationId),{cache:'no-store',credentials:'same-origin',signal:abort.signal})
      .then(async response=>{
        if(response.status===403)return;
        if(!response.ok)throw Error();
        const data=await response.json();
        if(!abort.signal.aborted)setStatus(data);
      })
      .catch(()=>{if(!abort.signal.aborted)setError('Não foi possível consultar a autorização de suporte.');});
    return ()=>abort.abort();
  },[organizationId]);
  useEffect(()=>{
    if(!status?.active||!status.expiresAt)return;
    const timer=window.setTimeout(()=>setStatus(current=>current?{...current,active:false,expiresAt:null}:current),Math.max(0,Date.parse(status.expiresAt)-Date.now())+100);
    return ()=>window.clearTimeout(timer);
  },[status?.active,status?.expiresAt]);
  async function change(action:'grant'|'revoke'){
    if(busy || (action==='grant' && !confirmed))return;
    setBusy(true);setError('');
    try{
      const response=await fetch('/api/support/product-consent',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({organizationId,action,target})});
      if(!response.ok)throw Error();
      setStatus(await response.json());setConfirmed(false);
    }catch{setError('Não foi possível atualizar a autorização. Tente novamente.');}
    finally{setBusy(false);}
  }
  if(!status&&!error)return null;
  return <section className="glass-panel w-full max-w-2xl space-y-3 p-4 sm:p-5 text-sm leading-relaxed [overflow-wrap:anywhere]">
    <h2 className="text-base font-semibold">Acesso temporário do suporte</h2>
    <p className="text-sm leading-6 text-zinc-700 dark:text-zinc-300">Por padrão, o suporte não consulta o catálogo de {companyName}. Se você autorizar, apenas o administrador escolhido poderá consultar nome, categoria e preço de venda dos produtos por 24 horas, sem alterar registros, ver custos ou margens. O acesso fica registrado e pode ser revogado a qualquer momento.</p>
    {status?.active ? <><p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Autorização ativa até {new Date(status.expiresAt!).toLocaleString('pt-BR')}. {status.activeTarget&&label(status.activeTarget)}</p><button type="button" disabled={busy} onClick={()=>change('revoke')} className="btn-apple-secondary min-h-11 w-full sm:w-auto px-4 py-2 text-sm">Revogar acesso agora</button></> :
      status?.enabled ? <><p className="text-sm font-semibold">Nenhum acesso autorizado.</p>{status.targets&&<label className="block text-sm">Administrador autorizado<select className="glass-input mt-1 block min-h-11 w-full max-w-sm p-2 text-base" value={target} onChange={event=>{setTarget(event.target.value as Target);setConfirmed(false)}}>{status.targets.map(item=><option key={item} value={item}>{label(item)}</option>)}</select></label>}<label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)}/>Autorizo {status.targets?label(target):'o administrador principal'} exclusivamente para a consulta de nome, categoria e preço de venda desta empresa por 24 horas.</label><button disabled={busy||!confirmed} type="button" onClick={()=>change('grant')} className="btn-apple-primary min-h-11 w-full sm:w-auto px-4 py-2 text-sm disabled:opacity-50">Autorizar por 24 horas</button></> : status ? <p className="text-sm text-zinc-500">Suporte indisponível no momento.</p> : null}
    {error&&<p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
  </section>;
}
