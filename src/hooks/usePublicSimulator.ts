'use client';
import {useRouter} from 'next/navigation';
import {useApp} from '@/context/AppContext';
import {PENDING_SIM_STORAGE_KEY} from '@/lib/pricing';

/** Demonstration navigation happens on the client; an existing signed-in user keeps their workspace. */
export function usePublicSimulator(){
 const router=useRouter();
 const {isAuthenticated,isLoading,enterDemoMode}=useApp();
 const openSimulator=(scenario?:Record<string,unknown>)=>{
   if(isLoading)return;
   if(scenario&&typeof window!=='undefined'){
     try{localStorage.setItem(PENDING_SIM_STORAGE_KEY,JSON.stringify(scenario));}catch{/* Inputs remain usable in the full simulator. */}
   }
   if(!isAuthenticated)enterDemoMode(false);
   router.push('/simulador');
 };
 return {openSimulator,isLoading};
}
