import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import vm from 'node:vm';
const read=path=>fs.readFileSync(path,'utf8');
function load(name){const mod={exports:{}};const code=ts.transpileModule(read('src/lib/'+name+'.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;vm.runInThisContext('(function(module,exports){'+code+'\n})')(mod,mod.exports);return mod.exports;}
const {calculatePricing}=load('pricing');
test('public example uses the shared exact pricing engine',()=>{
 const result=calculatePricing({cmv:50,packagingCost:0,laborCost:0,paidTrafficCost:0,commissionRate:12,paymentFeeRate:0,anticipationFeeRate:0,fixedFee:0,taxRate:6,sellingPrice:100,desiredMargin:25});
 assert.equal(result.netProfit,32);assert.equal(result.netMarginPct,32);
 const withAds=calculatePricing({cmv:50,packagingCost:0,laborCost:0,paidTrafficCost:10,commissionRate:12,paymentFeeRate:0,anticipationFeeRate:0,fixedFee:0,taxRate:6,sellingPrice:100,desiredMargin:25});
 assert.equal(withAds.netProfit,22);assert.ok(Math.abs(withAds.idealPrice-60/.57)<1e-9);
});
test('public demo opens without account and never replaces authenticated state',()=>{
 const code=read('src/hooks/usePublicSimulator.ts');
 assert.match(code,/if\(isLoading\)return/);
 assert.match(code,/if\(!isAuthenticated\)enterDemoMode\(false\)/);
 assert.match(code,/router.push\('\/simulador'\)/);
 for(const file of ['src/app/canais/page.tsx','src/app/como-funciona/page.tsx','src/components/MiniSimulatorSheet.tsx'])assert.match(read(file),/usePublicSimulator/);
});
test('demo cannot trigger a live payment or subscription portal',()=>{
 const code=read('src/app/precos/page.tsx');
 assert.match(code,/handleStartCheckout = async[\s\S]*?if\(!isAuthenticated\|\|isDemoMode\)\{router.push\('\/entrar\?mode=signup'\);return;\}/);
 assert.match(code,/handleOpenCustomerPortal = async[\s\S]*?if\(!isAuthenticated\|\|isDemoMode\)/);
});
test('login exits demo session and custom scenario fees are preserved',()=>{
 assert.match(read('src/components/AuthScreen.tsx'),/if \(isDemoMode\) \{void signOut\(\);return;\}/);
 const code=read('src/app/simulador/page.tsx');
 assert.match(code,/parsed.customFees === true[\s\S]*?setCommissionRate\(amount\(parsed.commissionRate,99\)\)/);
 assert.match(read('src/components/PublicPricingDemo.tsx'),/customFees:true/);
});
test('contact, copyright and honest payment availability are present',()=>{
 assert.match(read('src/components/PublicFooter.tsx'),/contato@margenvo.com.br/);
 assert.match(read('src/components/PublicFooter.tsx'),/Todos os direitos reservados/);
 const prices=read('src/app/precos/page.tsx');
 assert.match(prices,/Pix · disponível/);
 assert.doesNotMatch(prices,/Cartão · indisponível|Boleto · indisponível/);
 assert.match(read('src/app/precos/layout.tsx'),/title: 'Planos e Preços'/);
 assert.doesNotMatch(prices,/Solicitar nota fiscal \/ suporte financeiro/);
 assert.match(prices,/Margenvo \| Suporte ao cliente/);
 assert.match(prices,/Margenvo \| Solicitação de nota fiscal/);
});
