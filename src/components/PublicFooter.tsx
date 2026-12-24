'use client';

import React from 'react';
import Link from 'next/link';
import {BrandLogo} from '@/components/BrandLogo';
import {Mail} from 'lucide-react';

const contact=process.env.NEXT_PUBLIC_CONTACT_EMAIL||'contato@margenvo.com.br';
export function PublicFooter(){
 return <footer className="mx-auto mt-12 max-w-6xl px-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6">
 <div className="glass-panel p-5 sm:p-6">
  <div className="grid gap-5 md:grid-cols-[1fr_1fr_1fr]">
   <div><Link href="/" className="flex w-fit items-center gap-2 font-bold"><BrandLogo size="sm"/>Margenvo</Link><p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">Precificação, custos e controle de margem.</p></div>
   <nav aria-label="Links do rodapé" className="grid grid-cols-2 gap-x-3 gap-y-3 text-xs text-zinc-600 dark:text-zinc-300">
    {[['/como-funciona','Como funciona'],['/canais','Canais'],['/precos','Preços'],['/entrar','Entrar'],['/termos','Termos de Uso'],['/privacidade','Privacidade']].map(([href,label])=><Link key={href} href={href} className="hover:underline">{label}</Link>)}
   </nav>
   <div><h2 className="text-xs font-bold uppercase tracking-wide">Atendimento</h2><p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Dúvidas, suporte e privacidade.</p><a href={`mailto:${contact}`} className="mt-2 flex w-fit items-center gap-2 break-all text-sm font-semibold text-[#087E73] hover:underline dark:text-[#5EEAD4]"><Mail className="h-4 w-4 shrink-0"/>{contact}</a></div>
  </div>
  <div className="mt-5 border-t border-zinc-200 pt-4 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400 sm:text-left">© {new Date().getFullYear()} Margenvo. Todos os direitos reservados.</div>
 </div>
 </footer>
}
