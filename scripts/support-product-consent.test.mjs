import {test,expect,mock,afterAll} from 'bun:test';
const company='10000000-0000-4000-8000-000000000001';
const customer='10000000-0000-4000-8000-000000000002';
const admin='10000000-0000-4000-8000-000000000003';
const envs=['MARGEM_ADMIN_USER_ID','SUPABASE_SERVICE_ROLE_KEY'];
const initial=Object.fromEntries(envs.map(k=>[k,process.env[k]]));
process.env.MARGEM_ADMIN_USER_ID=admin;
process.env.SUPABASE_SERVICE_ROLE_KEY='mock-only';
afterAll(()=>{for(const k of envs){if(initial[k]===undefined)delete process.env[k];else process.env[k]=initial[k];}});
let allowed=false,calls=0,stored=null;
const expiry=new Date(Date.now()+86400000).toISOString();
mock.module('../src/lib/server/tenant-auth',()=>({resolveTenant:async(_request,id,ownerOnly)=>{
 expect(ownerOnly).toBe(true);
 if(!allowed||id!==company)return null;
 return {organizationId:company,user:{id:customer},admin:{
   from(){const builder={select:()=>builder,eq:()=>builder,maybeSingle:async()=>({data:stored,error:null})};return builder;},
   rpc:async(name,args)=>{
     expect(name).toBe('set_support_product_consent');expect(args.p_org).toBe(company);expect(args.p_user).toBe(customer);expect(args.p_admin).toBe(admin);
     calls++;
     stored=args.p_action==='grant'?{granted_to:admin,expires_at:expiry,revoked_at:null}:null;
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
