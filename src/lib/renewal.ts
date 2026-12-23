import type { PlanTier } from './plans';
export const MONTHLY_GRACE_MS = 5 * 86400000;
export function subscriptionAccess(status:string|null|undefined,end:string|null|undefined,cycle:string|null|undefined,now=Date.now()){
  if(status!=='active')return false;
  if(end==null)return true;
  const expiry=Date.parse(end);
  return Number.isFinite(expiry)&&now<expiry+(cycle==='monthly'?MONTHLY_GRACE_MS:0);
}
export function renewalState(plan:PlanTier|undefined,status:string|undefined,end:string|null|undefined,cycle:string|null|undefined,now=Date.now()){
  if(!plan||plan==='demo'||!end)return null;
  const expiry=Date.parse(end);
  if(!Number.isFinite(expiry))return null;
  if(expiry<=now){
    if(status==='active'&&cycle==='monthly'&&now<expiry+MONTHLY_GRACE_MS)return {kind:'grace' as const,expiry,graceEnd:expiry+MONTHLY_GRACE_MS,days:Math.ceil((expiry+MONTHLY_GRACE_MS-now)/86400000)};
    return {kind:'expired' as const,expiry,graceEnd:null,days:0};
  }
  if(status!=='active')return null;
  const days=Math.ceil((expiry-now)/86400000);
  return days<=7?{kind:'soon' as const,expiry,graceEnd:null,days}:null;
}
export function isLowerPlan(previous:PlanTier|undefined,next:PlanTier){const order:PlanTier[]=['demo','essencial','pro','multi_loja'];return !!previous&&order.indexOf(next)<order.indexOf(previous);}
