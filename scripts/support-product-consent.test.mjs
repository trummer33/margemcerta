import {test,expect,mock,afterAll} from 'bun:test';
const company='10000000-0000-4000-8000-000000000001';
const customer='10000000-0000-4000-8000-000000000002';
const admin='10000000-0000-4000-8000-000000000003';
const secondary='10000000-0000-4000-8000-000000000004';
const envs=['MARGEM_ADMIN_USER_ID','MARGEM_ADMIN_TRAINEE_USER_ID','MARGEM_ADMIN_TRAINEE_FULL_ACCESS','SUPABASE_SERVICE_ROLE_KEY'];
const initial=Object.fromEntries(envs.map(k=>[k,process.env[k]]));
process.env.MARGEM_ADMIN_USER_ID=admin;
delete process.env.MARGEM_ADMIN_TRAINEE_USER_ID;delete process.env.MARGEM_ADMIN_TRAINEE_FULL_ACCESS;
process.env.SUPABASE_SERVICE_ROLE_KEY='mock-only';
afterAll(()=>{for(const k of envs){if(initial[k]===undefined)delete process.env[k];else process.env[k]=initial[k];}});
let allowed=false,calls=0,stored=null,expectedAdmin=admin;
const expiry=new Date(Date.now()+86400000).toISOString();
mock.module('../src/lib/server/tenant-auth',()=>({resolveTenant:async(_request,id,ownerOnly)=>{
 expect(ownerOnly).toBe(true);
 if(!allowed||id!==company)return null;
 return {organizationId:company,user:{id:customer},admin:{
   from(){const builder={select:()=>builder,eq:()=>builder,maybeSingle:async()=>({data:stored,error:null})};return builder;},
   rpc:async(name,args)=>{
     expect(name).toBe('set_support_product_consent');expect(args.p_org).toBe(company);expect(args.p_user).toBe(customer);expect(args.p_admin).toBe(expectedAdmin);
     calls++;
     stored=args.p_action==='grant'?{granted_to:args.p_admin,expires_at:expiry,revoked_at:null}:null;
     return {data:args.p_action==='grant'?expiry:null,error:null};
   },
 }};
}}));
const {POST,GET}=await import('../src/app/api/support/product-consent/route');
const endpoint='https://example.test/api/support/product-consent';
const req=(body,origin='https://example.test')=>new Request(endpoint,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)});
test('support consent requires verified company owner, rejecting cross-tenant and cross-origin grants',async()=>{
 allowed=false;
 expect((await POST(req({organizationId:company,action:'grant'}))).status).toBe(403);
 allowed=true;
 expect((await POST(req({organizationId:admin,action:'grant'}))).status).toBe(403);
 expect((await POST(req({organizationId:company,action:'grant'},'https://other.test'))).status).toBe(403);
 expect((await POST(req({organizationId:company,action:'override'}))).status).toBe(400);
 expect(calls).toBe(0);
});
test('owner explicitly grants and revokes temporary support consent without exposing administrator UUID',async()=>{
 allowed=true;
 const granted=await POST(req({organizationId:company,action:'grant',p_admin:'ignored-by-server'}));
 expect(granted.status).toBe(200);expect(await granted.json()).toEqual({enabled:true,active:true,expiresAt:expiry});
 const status=await GET(new Request(endpoint+'?organizationId='+company));
 expect(await status.json()).toEqual({enabled:true,active:true,expiresAt:expiry});
 expect(status.headers.get('cache-control')).toBe('private, no-store');
 const revoked=await POST(req({organizationId:company,action:'revoke'}));
 expect(await revoked.json()).toEqual({enabled:true,active:false,expiresAt:null});expect(calls).toBe(2);
 const after=await GET(new Request(endpoint+'?organizationId='+company));
 expect(await after.json()).toEqual({enabled:true,active:false,expiresAt:null});
});

test('second administrator support requires a new explicit recipient-specific consent',async()=>{
 allowed=true;process.env.MARGEM_ADMIN_TRAINEE_USER_ID=secondary;
 const before=await POST(req({organizationId:company,action:'grant',target:'secondary'}));expect(before.status).toBe(503);
 process.env.MARGEM_ADMIN_TRAINEE_FULL_ACCESS='true';
 try {
   stored={granted_to:admin,expires_at:expiry,revoked_at:null};
   const current=await GET(new Request(endpoint+'?organizationId='+company));
   expect(await current.json()).toEqual({enabled:true,active:true,expiresAt:expiry,targets:['primary','secondary'],activeTarget:'primary'});
   const bad=await POST(req({organizationId:company,action:'grant',target:secondary}));expect(bad.status).toBe(400);
   expectedAdmin=secondary;
   const granted=await POST(req({organizationId:company,action:'grant',target:'secondary'}));expect(granted.status).toBe(200);
   expect(await granted.json()).toEqual({enabled:true,active:true,expiresAt:expiry,targets:['primary','secondary'],activeTarget:'secondary'});
   expect(stored.granted_to).toBe(secondary);
   expectedAdmin=admin;
   const revoked=await POST(req({organizationId:company,action:'revoke',target:'secondary'}));expect(revoked.status).toBe(200);expect(stored).toBe(null);
 } finally {delete process.env.MARGEM_ADMIN_TRAINEE_FULL_ACCESS;delete process.env.MARGEM_ADMIN_TRAINEE_USER_ID;expectedAdmin=admin;}
});
