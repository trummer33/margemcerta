import Link from 'next/link';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isCommercialLeadId } from '@/lib/commercial-admin';

const field='min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100';
const button='inline-flex min-h-11 items-center rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold hover:bg-slate-800';
const date=(value:string)=>new Date(value).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
const money=(value:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(value);
function url(org:string,q:string,page=1){
  const params=new URLSearchParams({section:'suporte'});
  if(org)params.set('org',org);
  if(q)params.set('q',q);
  if(page>1)params.set('page',String(page));
  return '/admin?'+params;
}
type Params=Record<string,string|string[]|undefined>;
export async function SupportProductCatalog({db,adminId,params}:{db:SupabaseClient;adminId:string;params:Params}){
  const org=typeof params.org==='string'?params.org:'';
  const q=typeof params.q==='string'?params.q.trim().slice(0,100):'';
  const raw=typeof params.page==='string'?Number(params.page):1;
  const page=Number.isSafeInteger(raw)&&raw>=1?Math.min(1001,raw):1;
  if(org&&!isCommercialLeadId(org))return <p role="alert">Empresa inválida. <Link href={url('','')} className={button}>Voltar</Link></p>;
  const result=org?await db.rpc('read_support_product_catalog',{p_admin:adminId,p_org:org,p_query:q,p_offset:(page-1)*30})
    :await db.rpc('list_support_product_organizations',{p_admin:adminId,p_query:q,p_offset:(page-1)*30});
  if(result.error || !result.data)return <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5" role="alert"><p>{result.error?.code==='42501'?'Autorização inexistente, revogada ou expirada. Solicite ao proprietário que autorize novamente nas configurações.':'Consulta indisponível. Tente novamente.'}</p><Link href={url('','')} className={button}>Voltar às autorizações</Link></section>;
  const data=result.data as {total:number;company?:string;expires_at?:string;items:unknown[]};
  return <section className="rounded-2xl border border-slate-800 bg-slate-900 space-y-4 p-5">
    <div><h2 className="text-lg font-bold">{org?data.company:'Empresas com autorização ativa'}</h2>
      <p className="mt-2 text-sm text-slate-400">{org?'Consulta registrada. Somente nome, categoria e preço de venda. A autorização termina em '+date(data.expires_at!)+'.':'Apenas empresas cujo proprietário autorizou explicitamente a consulta por 24 horas. Não há acesso aos catálogos das outras empresas.'}</p></div>
    {org&&<Link href={url('','')} className={button}>Voltar às autorizações</Link>}
    <form action="/admin" method="get" className="flex flex-wrap gap-2">
      <input type="hidden" name="section" value="suporte"/>
      {org&&<input type="hidden" name="org" value={org}/>}
      <label className="flex flex-col gap-1 text-sm text-slate-300">{org?'Buscar produto':'Buscar empresa autorizada'}<input name="q" maxLength={100} defaultValue={q} className={field}/></label>
      <button className={button+' self-end'} type="submit">Buscar</button>
    </form>
    {org ? <div className="overflow-x-auto"><table className="table-cards admin-table w-full text-left text-sm"><thead className="text-slate-400"><tr><th className="p-3">Nome</th><th className="p-3">Categoria</th><th className="p-3">Preço de venda</th></tr></thead><tbody>{(data.items as {name:string;category:string;selling_price:number}[]).map((product,i)=><tr key={i} className="border-t border-slate-800"><td data-cell="main" className="p-3 font-medium">{product.name}</td><td data-label="Categoria" className="p-3">{product.category}</td><td data-label="Preço de venda" className="p-3">{money(Number(product.selling_price))}</td></tr>)}</tbody></table></div> :
      <div className="divide-y divide-slate-800">{(data.items as {id:string;name:string;expires_at:string}[]).map(company=><article className="flex flex-wrap items-center justify-between gap-3 py-4" key={company.id}><div><h3 className="font-semibold">{company.name}</h3><p className="text-xs text-slate-400">Até {date(company.expires_at)}</p></div><Link prefetch={false} href={url(company.id,'')} className={button}>Consultar produtos</Link></article>)}</div>}
    {!data.items.length&&<p className="text-center py-6 text-slate-400">{org?'Nenhum produto encontrado.':'Nenhuma empresa autorizou o acesso no momento.'}</p>}
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-sm"><span>{data.total} resultado(s) · Página {page}</span><div className="flex gap-2">{page>1&&<Link prefetch={false} className={button} href={url(org,q,page-1)}>Anterior</Link>}{page*30<data.total&&page<1001&&<Link prefetch={false} className={button} href={url(org,q,page+1)}>Próxima</Link>}</div></div>
  </section>;
}
