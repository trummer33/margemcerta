'use client';
import Link from 'next/link';
import { Clock3 } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { renewalState } from '@/lib/renewal';
import { getPlanEntitlements } from '@/lib/plans';
export function SubscriptionNotice(){
  const {organization,isDemoMode}=useApp();
  if(!organization||isDemoMode)return null;
  const state=renewalState(organization.plan_tier,organization.subscription_status,organization.current_period_end,organization.billing_cycle);
  if(!state)return null;
  const expired=state.kind==='expired';
  const grace=state.kind==='grace';
  const date=new Intl.DateTimeFormat('pt-BR',{dateStyle:'medium',timeZone:'America/Sao_Paulo'}).format(state.expiry);
  const plan=getPlanEntitlements(organization.plan_tier).label;
  return <section role="status" className={`mb-6 flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${expired?'border-red-300 bg-red-50 text-red-950 dark:border-red-800 dark:bg-red-950/60 dark:text-red-100':'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100'}`}>
    <div className="flex gap-3 items-start"><Clock3 className="h-5 w-5 shrink-0 mt-0.5"/><div><strong className="text-sm">{expired?`Seu plano ${plan} venceu em ${date}`:grace?`Renovação pendente • ${state.days} ${state.days===1?'dia':'dias'} de tolerância restantes`:`Seu plano ${plan} vence em ${state.days} ${state.days===1?'dia':'dias'} (${date})`}</strong><p className="mt-1 text-sm leading-relaxed">{expired?'Ainda não há renovação confirmada para este período. Seus dados continuam cadastrados; renove ou escolha um plano diferente para recuperar os recursos disponíveis.':grace?'O pagamento ainda não foi confirmado. Seu plano mensal permanece disponível durante a tolerância de cinco dias. Renove ou escolha outro plano; nenhum dado será apagado.':'Renove pelo Pix para manter o acesso sem interrupção. Nenhuma cobrança automática será feita.'}</p></div></div>
    <Link href={`/precos?renewal=1&cycle=${organization.billing_cycle === 'annual' ? 'annual' : 'monthly'}#planos`} className="btn-apple-primary shrink-0 text-center px-4 py-2.5 text-sm">{expired||grace?'Renovar ou mudar plano':'Ver opções de renovação'}</Link>
  </section>;
}
