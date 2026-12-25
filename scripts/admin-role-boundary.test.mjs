import { test, expect, mock, afterAll } from 'bun:test';

const owner='10000000-0000-4000-8000-000000000001';
const trainee='10000000-0000-4000-8000-000000000002';
const outsider='10000000-0000-4000-8000-000000000003';
const vars=['MARGEM_ADMIN_USER_ID','MARGEM_ADMIN_TRAINEE_USER_ID','MARGEM_ADMIN_TRAINEE_FULL_ACCESS','SUPABASE_SERVICE_ROLE_KEY'];
const prior=Object.fromEntries(vars.map(name=>[name,process.env[name]]));
process.env.MARGEM_ADMIN_USER_ID=owner;
process.env.MARGEM_ADMIN_TRAINEE_USER_ID=trainee;
delete process.env.MARGEM_ADMIN_TRAINEE_FULL_ACCESS;
process.env.SUPABASE_SERVICE_ROLE_KEY='local-mock-only';
afterAll(()=>{for(const name of vars){if(prior[name]===undefined)delete process.env[name];else process.env[name]=prior[name];}});
const capturedFilters = [];
let identity=trainee, aal='aal2', reads=0, writes=0, allowRead=false, allowCommercialWrite=false, allowTestArchiveWrite=false, lastRpc=null;
mock.module('../src/lib/supabase/server',()=>({createSupabaseServerClient:async()=>({auth:{
 getClaims:async()=>({data:{claims:{sub:identity,aal}},error:null}),
 getUser:async()=>({data:{user:{id:identity}},error:null}),
}})}));
mock.module('../src/lib/server/supabase-admin',()=>({createSupabaseAdminClient:()=>({
 from(table){
   reads++;
   if(!allowRead)throw Error('Sensitive database query must not run');
   const data=table==='commercial_leads_admin'?[{id:'x',name:'Contact',email:'contact@example.test',whatsapp:'67999991234',company_name:'Example',plan_interest:'pro',created_at:'2026-12-23T00:00:00Z',response_status:'pending'}]:[];
   const builder={then(resolve){return Promise.resolve({data,count:data.length,error:null}).then(resolve);}};
   for(const method of ['select','eq','neq','or','not','is','gt','lte','ilike','order','range','limit'])builder[method]=(...args)=>{if(method==='eq')capturedFilters.push([table,...args]);return builder;};
   return builder;
 },
 rpc(name,args){writes++;lastRpc={name,args};if(allowCommercialWrite&&name==='set_commercial_lead_admin_state')return Promise.resolve({data:true,error:null});if(allowTestArchiveWrite&&name==='set_admin_test_organization_archive')return Promise.resolve({data:true,error:null});throw Error('Mutation must not run');},
})}));
const { GET: accessRoute }=await import('../src/app/api/admin/access/route');
const { GET: unreadRoute }=await import('../src/app/api/admin/commercial-unread/route');
const { POST: stateRoute }=await import('../src/app/api/admin/commercial-state/route');
const { POST: testArchiveRoute }=await import('../src/app/api/admin/test-organizations/route');
const { default: AdminPage }=await import('../src/app/admin/page');

const unreadRequest=()=>new Request('https://example.test/api/admin/commercial-unread');
const stateRequest=(action='responded',origin='https://example.test',id='00000000-0000-4000-8000-000000000001')=>new Request('https://example.test/api/admin/commercial-state',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({id,action,plan:'multi_loja',amount:0})});
test('trainee commercial actions require AAL2; unread remains owner-only',async()=>{
 identity=trainee;aal='aal1';
 expect(await (await accessRoute()).json()).toEqual({adminUserId:trainee,role:'trainee',identity:'secondary'});
 expect((await unreadRoute(unreadRequest())).status).toBe(404);
 expect((await stateRoute(stateRequest())).status).toBe(404);
 expect(reads).toBe(0);expect(writes).toBe(0);
 aal='aal2';allowCommercialWrite=true;
 try {
   expect((await unreadRoute(unreadRequest())).status).toBe(404);
   for(const action of ['responded','pending','archive','restore']){
     expect((await stateRoute(stateRequest(action))).status).toBe(200);
     expect(lastRpc).toEqual({name:'set_commercial_lead_admin_state',args:{p_lead:'00000000-0000-4000-8000-000000000001',p_action:action}});
   }
   for(const action of ['delete','send','update_payment','change_plan','impersonate']) expect((await stateRoute(stateRequest(action))).status).toBe(400);
   expect((await stateRoute(stateRequest('responded','https://other.test'))).status).toBe(403);
   expect((await stateRoute(stateRequest('archive','https://example.test','not-a-uuid'))).status).toBe(400);
   expect(reads).toBe(0);expect(writes).toBe(4);
 } finally {allowCommercialWrite=false;writes=0;}
});
test('outsider gets no navigation or privileged endpoints',async()=>{
 identity=outsider;aal='aal2';
 expect(await (await accessRoute()).json()).toEqual({adminUserId:null,role:null,identity:null});
 expect((await unreadRoute(unreadRequest())).status).toBe(404);
 expect((await stateRoute(stateRequest())).status).toBe(404);
 expect(reads).toBe(0);expect(writes).toBe(0);
 await expect(AdminPage({searchParams:Promise.resolve({})})).rejects.toThrow();
});
function walk(node,result=[]){
 if(Array.isArray(node)){for(const child of node)walk(child,result);return result;}
 if(!node || typeof node!=='object')return result;
 if(node.type)result.push(node);
 walk(node.props?.children,result);
 return result;
}
test('commercial operator sees action UI only in Comercial and never the owner unread indicator',async()=>{
 identity=trainee;aal='aal2';allowRead=true;
 try {
   for(const section of ['visao-geral','empresas','pagamentos','comercial']){
     const view=await AdminPage({searchParams:Promise.resolve({section})});
     const nodes=walk(view);
     expect(nodes.some(n=>n.type?.name==='CommercialUnread')).toBe(false);
     expect(nodes.some(n=>n.type?.name==='CommercialDesk')).toBe(section==='comercial');
     if(section==='comercial'){
       const read=nodes.find(n=>n.type?.name==='CommercialDesk');
       expect(read.props.leads[0].email).toBe('contact@example.test');
       expect(read.props.defaultSender).toBe('pedro');
       expect(nodes.some(n=>n.type?.name==='CommercialReadOnly')).toBe(false);
     }
   }
   expect(writes).toBe(0);
   expect(reads).toBeGreaterThan(0);
 }finally{allowRead=false;reads=0;}
});
test('owner view retains commercial mutation component and unread indicator',async()=>{
 identity=owner;aal='aal2';allowRead=true;
 try {
   const view=await AdminPage({searchParams:Promise.resolve({section:'comercial'})});
   const nodes=walk(view);
   expect(nodes.some(n=>n.type?.name==='CommercialDesk')).toBe(true);
   expect(nodes.find(n=>n.type?.name==='CommercialDesk').props.defaultSender).toBe('joao');
   expect(nodes.some(n=>n.type?.name==='CommercialUnread')).toBe(true);
 }finally{allowRead=false;reads=0;}
});
test('apprentice AAL1 receives MFA guard before any owner query',async()=>{
 identity=trainee;aal='aal1';
 for(const section of ['visao-geral','empresas','pagamentos','comercial']){
   const result=await AdminPage({searchParams:Promise.resolve({section})});
   expect(result.type).toBe('main');
 }
 expect(reads).toBe(0);expect(writes).toBe(0);
});
test('owner API guards preserve AAL2 privilege and reject owner AAL1',async()=>{
 identity=owner;aal='aal1';
 expect(await (await accessRoute()).json()).toEqual({adminUserId:owner,role:'owner',identity:'primary'});
 expect((await unreadRoute(unreadRequest())).status).toBe(404);
 expect((await stateRoute(stateRequest())).status).toBe(404);
 expect(reads).toBe(0);expect(writes).toBe(0);
 aal='aal2';
 // Mocks throw only after the gate allows access: verify owner still reaches DB.
 expect((await unreadRoute(unreadRequest())).status).toBe(503);
 expect((await stateRoute(stateRequest())).status).toBe(503);
 expect(reads).toBe(1);expect(writes).toBe(1);
});

test('reader cannot open owner support catalog directly; owner must complete MFA',async()=>{
 identity=trainee;aal='aal2';reads=0;writes=0;
 await expect(AdminPage({searchParams:Promise.resolve({section:'suporte',org:'00000000-0000-4000-8000-000000000001'})})).rejects.toThrow();
 expect(reads).toBe(0);expect(writes).toBe(0);
 identity=owner;aal='aal1';
 expect((await AdminPage({searchParams:Promise.resolve({section:'suporte'})})).type).toBe('main');
 expect(reads).toBe(0);expect(writes).toBe(0);
 identity=owner;aal='aal2';
 const view=await AdminPage({searchParams:Promise.resolve({section:'suporte'})});
 const node=walk(view).find(n=>n.type?.name==='SupportProductCatalog');
 expect(node.props.adminId).toBe(owner);
 expect(reads).toBe(0);expect(writes).toBe(0);
 const refused=await node.type({...node.props,params:{org:'00000000-0000-4000-8000-000000000001'},db:{rpc:async()=>({data:null,error:{code:'42501'}})}});
 expect(walk(refused).some(n=>n.props?.role==='alert')).toBe(true);
 const approved=await node.type({...node.props,params:{org:'00000000-0000-4000-8000-000000000001'},db:{rpc:async(name,args)=>{
   expect(name).toBe('read_support_product_catalog');expect(args.p_admin).toBe(owner);expect(args.p_org).toBe('00000000-0000-4000-8000-000000000001');
   return {error:null,data:{company:'Example',expires_at:'2026-12-24T00:00:00Z',total:1,items:[{name:'Product',category:'Category',selling_price:12.34,cmv:98765,margin:54321}]}};
 }}});
 const words=node=>Array.isArray(node)?node.map(words).join(' '):typeof node==='string'||typeof node==='number'?String(node):node?.props?words(node.props.children):'';
 const strings=words(approved);
 expect(strings).toContain('Product');expect(strings).toContain('Category');expect(strings).not.toContain('98765');expect(strings).not.toContain('54321');
});

test('explicit promotion preserves MFA, João, outsiders and support identity',async()=>{
 const previous=process.env.MARGEM_ADMIN_TRAINEE_FULL_ACCESS;
 process.env.MARGEM_ADMIN_TRAINEE_FULL_ACCESS='true';
 reads=0;writes=0;
 try {
   identity=trainee;aal='aal1';
   expect(await (await accessRoute()).json()).toEqual({adminUserId:trainee,role:'owner',identity:'secondary'});
   expect((await unreadRoute(unreadRequest())).status).toBe(404);
   expect((await stateRoute(stateRequest())).status).toBe(404);
   expect((await AdminPage({searchParams:Promise.resolve({section:'suporte'})})).type).toBe('main');
   expect(reads).toBe(0);expect(writes).toBe(0);
   aal='aal2';
   const view=await AdminPage({searchParams:Promise.resolve({section:'suporte'})});
   const node=walk(view).find(n=>n.type?.name==='SupportProductCatalog');
   expect(node.props.adminId).toBe(trainee);
   const denied=await node.type({...node.props,params:{org:'00000000-0000-4000-8000-000000000001'},db:{rpc:async(name,args)=>{
    expect(name).toBe('read_support_product_catalog');expect(args.p_admin).toBe(trainee);return {data:null,error:{code:'42501'}};
   }}});
   expect(walk(denied).some(n=>n.props?.role==='alert')).toBe(true);
   allowRead=true;expect((await unreadRoute(unreadRequest())).status).toBe(200);allowRead=false;
   identity=owner;expect(await (await accessRoute()).json()).toEqual({adminUserId:owner,role:'owner',identity:'primary'});
   identity=outsider;expect(await (await accessRoute()).json()).toEqual({adminUserId:null,role:null,identity:null});
   expect((await unreadRoute(unreadRequest())).status).toBe(404);
 } finally {if(previous===undefined)delete process.env.MARGEM_ADMIN_TRAINEE_FULL_ACCESS;else process.env.MARGEM_ADMIN_TRAINEE_FULL_ACCESS=previous;allowRead=false;reads=0;writes=0;}
});


test('commercial listing hides internal and identified test data; filters are reversible',async()=>{
 identity=owner;aal='aal2';allowRead=true;
 try {
   capturedFilters.length=0;
   await AdminPage({searchParams:Promise.resolve({section:'empresas'})});
   expect(capturedFilters).toContainEqual(['organizations','internal_license',false]);
   expect(capturedFilters).toContainEqual(['organizations','admin_test_record',false]);
   capturedFilters.length=0;
   await AdminPage({searchParams:Promise.resolve({section:'empresas',license:'internal',records:'all'})});
   expect(capturedFilters).toContainEqual(['organizations','internal_license',true]);
   expect(capturedFilters.some(f=>f[1]==='admin_test_record')).toBe(false);
   capturedFilters.length=0;
   await AdminPage({searchParams:Promise.resolve({section:'pagamentos',records:'test'})});
   expect(capturedFilters).toContainEqual(['billing_orders','test_mode',false]);
   expect(capturedFilters).toContainEqual(['billing_orders','admin_test_record',true]);
   expect(writes).toBe(0);
 } finally {allowRead=false;reads=0;capturedFilters.length=0;}
});


test('test organization archive requires primary admin AAL2, same origin and exact confirmation',async()=>{
  const org='00000000-0000-4000-8000-000000000009';
  const req=(action='archive',confirm='ARQUIVAR',origin='https://example.test',id=org)=>new Request('https://example.test/api/admin/test-organizations',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({id,action,confirm,adminId:outsider})});
  writes=0;reads=0;allowTestArchiveWrite=true;
  try{
    for(const [who,level] of [[outsider,'aal2'],[trainee,'aal2'],[owner,'aal1']]){identity=who;aal=level;expect((await testArchiveRoute(req())).status).toBe(404);}
    identity=owner;aal='aal2';
    expect((await testArchiveRoute(req('archive','wrong'))).status).toBe(400);
    expect((await testArchiveRoute(req('delete','EXCLUIR'))).status).toBe(400);
    expect((await testArchiveRoute(req('archive','ARQUIVAR','https://other.test'))).status).toBe(403);
    expect((await testArchiveRoute(req('archive','ARQUIVAR','https://example.test','not-uuid'))).status).toBe(400);
    expect(writes).toBe(0);
    expect((await testArchiveRoute(req())).status).toBe(200);
    expect(lastRpc).toEqual({name:'set_admin_test_organization_archive',args:{p_org:org,p_admin:owner,p_action:'archive'}});
    expect((await testArchiveRoute(req('restore','RESTAURAR'))).status).toBe(200);
    expect(lastRpc.args.p_action).toBe('restore');
    expect(writes).toBe(2);
  }finally{allowTestArchiveWrite=false;writes=0;reads=0;}
});
