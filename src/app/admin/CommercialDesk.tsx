'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { commercialEmail, brazilianWhatsApp, COMMERCIAL_TEMPLATES, renderCommercialTemplate, updateCommercialBrand, type CommercialAction, type CommercialSender } from '@/lib/commercial-admin';

type Lead = {
  id: string; name: string; email: string; whatsapp: string; company_name: string;
  plan: string; received: string; response_status: string; responded: string; archived: string;
};
const LEGACY_TEMPLATE_KEY = 'margemcerta_commercial_template_v1';
const templateKey = (sender: CommercialSender) => `margemcerta_commercial_template_v2_${sender}`;
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold hover:bg-slate-800 disabled:opacity-50';
const input = 'w-full min-h-28 rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm leading-relaxed text-slate-100';

export function CommercialDesk({ leads, defaultSender = 'joao' }: { leads: Lead[]; defaultSender?: CommercialSender }) {
  const router = useRouter();
  const [sender, setSender] = useState<CommercialSender>(defaultSender);
  const [templates, setTemplates] = useState(COMMERCIAL_TEMPLATES);
  const template = templates[sender];
  const setTemplate = (value: string) => setTemplates(previous => ({...previous, [sender]: value}));
  const [drafts, setDrafts] = useState<Record<string,string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  useEffect(() => {
    try {
      const joao = localStorage.getItem(templateKey('joao')) ?? localStorage.getItem(LEGACY_TEMPLATE_KEY);
      const pedro = localStorage.getItem(templateKey('pedro'));
      setTemplates({joao: joao === null ? COMMERCIAL_TEMPLATES.joao : updateCommercialBrand(joao.slice(0, 2000)), pedro: pedro === null ? COMMERCIAL_TEMPLATES.pedro : updateCommercialBrand(pedro.slice(0, 2000))});
    } catch { /* Browser storage unavailable. */ }
  }, []);
  function saveTemplate() {
    try { localStorage.setItem(templateKey(sender), template); setFeedback('Modelo salvo neste navegador, separado por atendente.'); }
    catch { setFeedback('Não foi possível salvar neste navegador. Você pode usar o modelo nesta página.'); }
  }
  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); setFeedback('Texto copiado.'); }
    catch { setFeedback('Não foi possível copiar automaticamente. Selecione e copie o texto manualmente.'); }
  }
  async function update(id: string, action: CommercialAction) {
    if (busy) return;
    setBusy(id); setFeedback('');
    try {
      const response = await fetch('/api/admin/commercial-state', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action }),
      });
      if (!response.ok) throw Error();
      setFeedback({ pending: 'Marcado como pendente.', responded: 'Marcado manualmente como respondido.', archive: 'Solicitação arquivada, sem apagar dados.', restore: 'Solicitação restaurada.' }[action]);
      router.refresh();
    } catch { setFeedback('Não foi possível atualizar. Confira sua sessão administrativa e tente novamente.'); }
    finally { setBusy(null); }
  }
  return <>
    <div className="border-b border-slate-800 p-5">
      <details>
        <summary className="min-h-11 cursor-pointer font-semibold text-emerald-300">Modelo de resposta</summary>
        <label className="mb-3 block space-y-2 text-sm text-slate-300"><span>Assinatura do atendimento</span><select aria-label="Atendente do modelo comercial" value={sender} onChange={event => {setSender(event.target.value === 'pedro' ? 'pedro' : 'joao');setFeedback('');}} className="w-full max-w-xs rounded-xl border border-slate-700 bg-slate-950 p-3 text-slate-100"><option value="joao">João Vitor</option><option value="pedro">Pedro</option></select></label>
        <label className="block space-y-2 text-sm text-slate-300">
          <span>Edite o texto padrão. Use {'{nome}'}, {'{empresa}'} e {'{plano}'} para personalizar.</span>
          <textarea className={input} value={template} maxLength={2000} onChange={event => setTemplate(event.target.value)} />
        </label>
        <div className="mt-3 flex flex-wrap gap-2"><button type="button" className={button} onClick={saveTemplate}>Salvar neste navegador</button><button type="button" className={button} onClick={() => setTemplate(COMMERCIAL_TEMPLATES[sender])}>Restaurar modelo padrão</button></div>
      </details>
      <p className="mt-2 text-xs text-slate-400">Abrir um rascunho não envia mensagem nem altera a situação. Marque como respondido somente depois que você realmente responder.</p>
      <p className="mt-2 min-h-5 text-sm text-emerald-200" role="status">{feedback}</p>
    </div>
    {leads.length ? <div className="divide-y divide-slate-800">{leads.map(lead => {
      const draftKey = `${sender}:${lead.id}`;
      const text = drafts[draftKey] ?? renderCommercialTemplate(template, lead.name, lead.company_name, lead.plan);
      const phone = brazilianWhatsApp(lead.whatsapp);
      const email = commercialEmail(lead.email);
      const archived = !!lead.archived;
      const responded = lead.response_status === 'responded';
      return <article key={lead.id} className="space-y-4 p-5">
        <div className="flex flex-wrap justify-between gap-3">
          <div className="min-w-0"><h3 className="break-words font-bold">{lead.company_name || 'Empresa não informada'}</h3>
            <div className="mt-2 space-y-1 text-sm text-slate-300"><p className="break-words">{lead.name}</p><p className="break-all">{lead.email}</p>{lead.whatsapp && <p className="break-words">{lead.whatsapp}</p>}</div>
            <p className="mt-3 text-xs text-slate-400">Recebido em {lead.received}{responded && lead.responded ? ' · Respondido em ' + lead.responded : ''}{archived ? ' · Arquivado em ' + lead.archived : ''}</p>
          </div>
          <div className="flex flex-wrap items-start gap-2"><span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">Interesse: {lead.plan}</span><span className={'rounded-full px-3 py-1 text-xs ' + (responded ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300')}>{responded ? 'Respondido' : 'Pendente'}</span>{archived && <span className="rounded-full bg-slate-700 px-3 py-1 text-xs">Arquivado</span>}</div>
        </div>
        {!archived && <details>
          <summary className="min-h-11 cursor-pointer font-semibold text-emerald-300">Preparar resposta</summary>
          <label className="block space-y-2 text-sm text-slate-300"><span>Rascunho de {sender === 'pedro' ? 'Pedro' : 'João Vitor'} (edite antes de abrir ou copiar)</span><textarea className={input} value={text} maxLength={4000} onChange={event => setDrafts(previous => ({...previous, [draftKey]: event.target.value}))}/></label>
          <div className="mt-3 flex flex-wrap gap-2">
            {email && text.trim() && <a className={button} href={'mailto:' + encodeURIComponent(email) + '?subject=' + encodeURIComponent('Demonstração Margenvo') + '&body=' + encodeURIComponent(text)}>Abrir e-mail</a>}
            {phone && text.trim() && <a className={button} href={'https://wa.me/' + phone + '?text=' + encodeURIComponent(text)} target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>}
            <button type="button" className={button} disabled={!text.trim()} onClick={() => copy(text)}>Copiar texto</button>
          </div>
          {!phone && <p className="mt-2 text-xs text-slate-400">WhatsApp indisponível: número brasileiro com DDD válido não informado.</p>}
        </details>}
        <div className="flex flex-wrap gap-2">
          {!archived && <button type="button" className={button} disabled={busy !== null} onClick={() => update(lead.id, responded ? 'pending' : 'responded')}>{responded ? 'Marcar pendente' : 'Marcar respondido'}</button>}
          <button type="button" className={button} disabled={busy !== null} onClick={() => update(lead.id, archived ? 'restore' : 'archive')}>{archived ? 'Restaurar' : 'Arquivar sem apagar'}</button>
        </div>
      </article>;
    })}</div> : <p className="px-5 py-12 text-center text-sm text-slate-400">Nenhuma solicitação encontrada.</p>}
  </>;
}
