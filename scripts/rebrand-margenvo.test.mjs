import { test } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const module = {exports:{}};
vm.runInThisContext('(function(module,exports){'+ts.transpileModule(readFileSync('src/lib/commercial-admin.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText+'\n})')(module,module.exports);
const {COMMERCIAL_TEMPLATES,updateCommercialBrand,renderCommercialTemplate}=module.exports;

test('both commercial templates use the new brand',()=>{
 for(const text of Object.values(COMMERCIAL_TEMPLATES)){
   assert.ok(text.includes('Margenvo'));
   assert.doesNotMatch(text,/Margem\s?Certa/i);
 }
});
test('legacy custom messages keep personalization, only the brand changes',()=>{
 const old='Olá, {nome}! Sou Pedro, do Margem Certa. A empresa {empresa} escolheu {plano}.';
 assert.equal(updateCommercialBrand(old),'Olá, {nome}! Sou Pedro, do Margenvo. A empresa {empresa} escolheu {plano}.');
 assert.equal(renderCommercialTemplate(old,'Ana','Loja','Multi-Loja'),'Olá, Ana! Sou Pedro, do Margenvo. A empresa Loja escolheu Multi-Loja.');
 assert.equal(updateCommercialBrand('Mensagem personalizada'),'Mensagem personalizada');
});
test('branding appears across public, admin, pricing and exports',()=>{
 for(const file of ['src/components/PublicHeader.tsx','src/components/PublicFooter.tsx','src/components/AppShell.tsx','src/app/layout.tsx','src/app/admin/page.tsx','src/app/precos/layout.tsx','src/app/termos/page.tsx','src/app/privacidade/page.tsx','src/app/api/billing/checkout/route.ts','src/lib/server/pix-reservation.ts']){
   const content=readFileSync(file,'utf8');
   assert.ok(content.includes('Margenvo'));
   assert.doesNotMatch(content,/Margem\s?Certa/);
 }
});
test('legacy browser storage remains compatible',()=>{
 assert.ok(readFileSync('src/context/AppContext.tsx','utf8').includes('margemcerta_demo_state_v1'));
 assert.ok(readFileSync('src/app/admin/CommercialDesk.tsx','utf8').includes('margemcerta_commercial_template_v2_'));
});
