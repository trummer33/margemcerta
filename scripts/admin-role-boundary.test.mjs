import { test, expect, mock, afterAll } from 'bun:test';

const owner='10000000-0000-4000-8000-000000000001';
const trainee='10000000-0000-4000-8000-000000000002';
const outsider='10000000-0000-4000-8000-000000000003';
const vars=['MARGEM_ADMIN_USER_ID','MARGEM_ADMIN_TRAINEE_USER_ID','SUPABASE_SERVICE_ROLE_KEY'];
const prior=Object.fromEntries(vars.map(name=>[name,process.env[name]]));
process.env.MARGEM_ADMIN_USER_ID=owner;
process.env.MARGEM_ADMIN_TRAINEE_USER_ID=trainee;
process.env.SUPABASE_SERVICE_ROLE_KEY='local-mock-only';
afterAll(()=>{for(const name of vars){if(prior[name]===undefined)delete process.env[name];else process.env[name]=prior[name];}});
let identity=trainee, aal='aal2', reads=0, writes=0;
mock.module('../src/lib/supabase/server',()=>({createSupabaseServerClient:async()=>({auth:{
 getClaims:async()=>({data:{claims:{sub:identity,aal}},error:null}),
 getUser:async()=>({data:{user:{id:identity}},error:null}),
}})}));
mock.module('../src/lib/server/supabase-admin',()=>({createSupabaseAdminClient:()=>({
 from(){reads++;throw Error('Sensitive database query must not run');},
 rpc(){writes++;throw Error('Mutation must not run');},
})}));
const { GET: accessRoute }=await import('../src/app/api/admin/access/route');
const { GET: unreadRoute }=await import('../src/app/api/admin/commercial-unread/route');
const { POST: stateRoute }=await import('../src/app/api/admin/commercial-state/route');
const { default: AdminPage }=await import('../src/app/admin/page');

const unreadRequest=()=>new Request('https://example.test/api/admin/commercial-unread');
const stateRequest=()=>new Request('https://example.test/api/admin/commercial-state',{method:'POST',headers:{origin:'https://example.test','content-type':'application/json'},body:JSON.stringify({id:'00000000-0000-4000-8000-000000000001',action:'responded'})});
test('apprentice can discover own admin navigation at AAL1 but owner APIs deny AAL1 and AAL2',async()=>{
 identity=trainee;
 for(const level of ['aal1','aal2']){
   aal=level;
   expect((await (await accessRoute()).json()).adminUserId).toBe(trainee);
   expect((await unreadRoute(unreadRequest())).status).toBe(404);
   expect((await stateRoute(stateRequest())).status).toBe(404);
 }
 expect(reads).toBe(0);expect(writes).toBe(0);
});
test('outsider gets no navigation or privileged endpoints',async()=>{
 identity=outsider;aal='aal2';
 expect((await (await accessRoute()).json()).adminUserId).toBeNull();
 expect((await unreadRoute(unreadRequest())).status).toBe(404);
 expect((await stateRoute(stateRequest())).status).toBe(404);
 expect(reads).toBe(0);expect(writes).toBe(0);
 await expect(AdminPage({searchParams:Promise.resolve({})})).rejects.toThrow();
});
test('apprentice direct sensitive pages redirect without querying any owner records',async()=>{
 identity=trainee;aal='aal2';
 for(const section of ['comercial','empresas','pagamentos']) await expect(AdminPage({searchParams:Promise.resolve({section})})).rejects.toThrow();
 const overview=await AdminPage({searchParams:Promise.resolve({})});
 expect(overview.type.name).toBe('AdminTraineeOverview');
 expect(reads).toBe(0);expect(writes).toBe(0);
});
test('apprentice AAL1 receives MFA guard before any owner query',async()=>{
 identity=trainee;aal='aal1';
 const result=await AdminPage({searchParams:Promise.resolve({section:'comercial'})});
 expect(result.type).toBe('main');
 expect(reads).toBe(0);expect(writes).toBe(0);
});
test('owner API guards preserve AAL2 privilege and reject owner AAL1',async()=>{
 identity=owner;aal='aal1';
 expect((await (await accessRoute()).json()).adminUserId).toBe(owner);
 expect((await unreadRoute(unreadRequest())).status).toBe(404);
 expect((await stateRoute(stateRequest())).status).toBe(404);
 expect(reads).toBe(0);expect(writes).toBe(0);
 aal='aal2';
 // Mocks throw only after the gate allows access: verify owner still reaches DB.
 expect((await unreadRoute(unreadRequest())).status).toBe(503);
 expect((await stateRoute(stateRequest())).status).toBe(503);
 expect(reads).toBe(1);expect(writes).toBe(1);
});
