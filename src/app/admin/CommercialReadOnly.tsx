export type CommercialLeadView = {
  id: string; name: string; email: string; whatsapp: string; company_name: string;
  plan: string; received: string; response_status: string; responded: string; archived: string;
};

/** Server-rendered view: no action links, local draft storage or mutation client. */
export function CommercialReadOnly({ leads }: { leads: CommercialLeadView[] }) {
  return leads.length ? <div className="divide-y divide-[#303034]">{leads.map(lead=>{
    const responded=lead.response_status==='responded';
    return <article key={lead.id} className="flex flex-wrap justify-between gap-3 p-5">
      <div className="min-w-0"><h3 className="break-words font-bold">{lead.company_name || 'Empresa não informada'}</h3>
        <div className="mt-2 space-y-1 text-sm text-zinc-300"><p className="break-words">{lead.name}</p><p className="break-all">{lead.email}</p>{lead.whatsapp&&<p className="break-words">{lead.whatsapp}</p>}</div>
        <p className="mt-3 text-xs text-zinc-400">Recebido em {lead.received}{responded && lead.responded ? ' · Respondido em '+lead.responded : ''}{lead.archived ? ' · Arquivado em '+lead.archived : ''}</p>
      </div>
      <div className="flex flex-wrap items-start gap-2"><span className="rounded-full bg-teal-500/10 px-3 py-1 text-xs text-[#5EEAD4]">Interesse: {lead.plan}</span><span className={'rounded-full px-3 py-1 text-xs '+(responded?'bg-emerald-500/15 text-emerald-300':'bg-amber-500/15 text-amber-300')}>{responded?'Respondido':'Pendente de resposta'}</span>{lead.archived&&<span className="rounded-full bg-zinc-700 px-3 py-1 text-xs">Arquivado</span>}</div>
    </article>;
  })}</div> : <p className="px-5 py-12 text-center text-sm text-zinc-400">Nenhuma solicitação encontrada.</p>;
}
