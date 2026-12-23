'use client';

import { useEffect, useState } from 'react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export function AdminMfa() {
  const [factorId,setFactorId] = useState('');
  const [code,setCode] = useState('');
  const [message,setMessage] = useState('Carregando verificação...');
  const [busy,setBusy] = useState(false);
  const [canEnroll,setCanEnroll] = useState(false);
  const [qr,setQr] = useState('');
  useEffect(() => {
    const client=createSupabaseBrowserClient();
    if (!client) {setMessage('Autenticação indisponível.');return;}
    client.auth.mfa.listFactors().then(({data,error})=>{
      const factor=data?.totp.find(f=>f.status==='verified');
      if(error){setMessage('Não foi possível consultar o autenticador.');return;}
      if(!factor){setCanEnroll(true);setMessage('Configure o autenticador para continuar.');return;}
      setFactorId(factor.id);setMessage('Digite o código do aplicativo autenticador.');
    });
  },[]);
  async function enroll() {
    const client=createSupabaseBrowserClient();
    if (!client || busy || !canEnroll) return;
    setBusy(true);
    try {
      const {data,error}=await client.auth.mfa.enroll({factorType:'totp',friendlyName:'MargemCerta Admin'});
      if(error||!data){setMessage('Não foi possível configurar o autenticador.');return;}
      setFactorId(data.id);setQr(data.totp.qr_code);setCanEnroll(false);
      setMessage('Escaneie o QR no seu aplicativo autenticador e digite o código de seis dígitos. Não compartilhe esse QR.');
    } catch {setMessage('Falha temporária na configuração do autenticador.');}
    finally {setBusy(false);}
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    const client=createSupabaseBrowserClient();
    if (!client || busy || !factorId || !/^\d{6}$/.test(code)) return;
    setBusy(true);
    try {
      const {error}=await client.auth.mfa.challengeAndVerify({factorId,code});
      if(error){setMessage('Código inválido ou expirado. Tente novamente.');setCode('');return;}
      window.location.replace('/admin');
    } catch { setMessage('Não foi possível verificar. Tente novamente.'); }
    finally {setBusy(false);}
  }
  return <section className="rounded-2xl border border-slate-300/30 bg-slate-900 p-6 text-white">
    <h1 className="text-2xl font-bold">Verificação administrativa</h1>
    <p className="mt-3 text-sm text-slate-300" role="status">{message}</p>
    {canEnroll && <button type="button" disabled={busy} onClick={enroll} className="mt-5 rounded-lg bg-emerald-500 px-4 py-3 text-slate-950 font-semibold disabled:opacity-50">Configurar autenticador</button>}
    {qr && <img className="mt-5 w-52 h-52 rounded-lg bg-white p-2" src={qr} alt="QR de configuração do seu autenticador. Não compartilhe." />}
    {factorId && <form className="mt-6 flex flex-wrap gap-3" onSubmit={verify}>
      <label className="sr-only" htmlFor="mfa-code">Código de seis dígitos</label>
      <input id="mfa-code" className="rounded-lg border border-slate-600 bg-slate-950 p-3" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))} />
      <button type="submit" disabled={busy||code.length!==6} className="rounded-lg bg-emerald-500 px-5 text-slate-950 font-semibold disabled:opacity-50">{busy?'Verificando...':'Verificar'}</button>
    </form>}
  </section>;
}
