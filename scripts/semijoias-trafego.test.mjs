import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

// Compile only the real pure TypeScript modules to CommonJS in memory;
// no database, credentials, production traffic or external dependencies.
const cache = new Map();
function load(name) {
  const file=path.resolve('src/lib',name+'.ts');
  if(cache.has(file))return cache.get(file);
  const module={exports:{}};cache.set(file,module.exports);
  const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInThisContext('(function(require,module,exports){'+js+'\n})')(n=>load(n),module,module.exports);
  cache.set(file,module.exports);
  return module.exports;
}
const {calculateSemijewelryCosts,calculatePaidTrafficCost,EXAMPLE_SEMIJEWELRY,EMPTY_SEMIJEWELRY,normalizeSemijewelry,JEWELRY_CHANNEL_PRESETS}=load('semijewelry');
const {calculatePricing,calculateProductMetrics}=load('pricing');
const {calculateAuditData}=load('audit-calculations');
const approx=(n,expected)=>assert.ok(Math.abs(n-expected)<1e-7,`expected ${expected}, got ${n}`);
const cost=calculateSemijewelryCosts(EXAMPLE_SEMIJEWELRY,2,3);
const input={cmv:cost.cmv,packagingCost:2,laborCost:3,commissionRate:30,paymentFeeRate:4,anticipationFeeRate:0,fixedFee:0,taxRate:6,sellingPrice:65,desiredMargin:20};
const product={id:'p1',organization_id:'o',name:'Peça',sku:'x',category:'Semijoias',cmv:cost.cmv,packaging_cost:2,labor_cost:3,channel_id:null,channel_name:'Revendedora / consignado',commission_rate:30,payment_fee_rate:4,anticipation_fee_rate:0,fixed_fee:0,tax_rate:6,selling_price:65,desired_margin:20,monthly_units_sold:50,semijewelry_cost:EXAMPLE_SEMIJEWELRY};
test('ficha da imagem: banho R$16, perda R$1, custo R$26',()=>{
  assert.equal(cost.plating,16);assert.equal(cost.loss,1);assert.equal(cost.cmv,21);assert.equal(cost.total,26);
});
test('exemplo: 30% comissão, 6% imposto, 4% cartão, R$65, lucro R$13',()=>{
  const r=calculatePricing(input);approx(r.idealPrice,65);approx(r.netProfit,13);approx(r.netMarginPct,20);approx(r.taxAmount,3.9);approx(r.feeAmount,22.1);
});
test('cotação +10%, margem cai para aproximadamente 17,75% mantendo preço',()=>{
  const raised=calculateSemijewelryCosts({...EXAMPLE_SEMIJEWELRY,metalPricePerGram:770},2,3);
  const r=calculatePricing({...input,cmv:raised.cmv});assert.equal(raised.total,27.46);approx(r.netProfit,11.54);approx(r.netMarginPct,11.54/65*100);approx(r.idealPrice,68.65);
});
test('banho pronto não depende de cotação, sem duplicar mão de obra',()=>{
  const r=calculateSemijewelryCosts({...EMPTY_SEMIJEWELRY,rawPiece:4,quotedPlatingCost:16,stonesCost:0,lossRate:4,metalPricePerGram:1000,weightGrams:4,thousandths:5},2,3);assert.deepEqual(r,cost);
});
test('tráfego de R$500 para 50 vendas atribuídas custa R$10/un',()=>{
  const cac=calculatePaidTrafficCost(500,50);assert.equal(cac,10);
  const r=calculatePricing({...input,paidTrafficCost:cac});approx(r.totalUnitCost,36);approx(r.netProfit,3);approx(r.idealPrice,90);
});
test('zero vendas, fracionamento de unidades, negativos e infinitos não viram CAC zero',()=>{
  assert.equal(calculatePaidTrafficCost(50,0),null);assert.equal(calculatePaidTrafficCost(500,1.5),null);assert.equal(calculatePaidTrafficCost(-1,5),null);assert.equal(calculatePaidTrafficCost(Infinity,5),null);assert.equal(calculatePaidTrafficCost(0,5),0);
});
test('CAC fracionário conserva precisão de quatro casas',()=>assert.equal(calculatePaidTrafficCost(1,3),0.3333));
test('produto antigo sem novos campos mantém cálculo',()=>{const r=calculateProductMetrics({...product,semijewelry_cost:undefined});approx(r.netProfit,13);assert.equal(r.paidTrafficCost,0)});
test('catálogo, auditoria e comparação de canal incluem aquisição',()=>{
  const p={...product,paid_traffic_cost:10};const r=calculateProductMetrics(p);approx(r.netProfit,3);
  const data=calculateAuditData([p],[{id:'c',name:'Direto',commission_rate:0,payment_fee_rate:4,anticipation_fee_rate:0,fixed_fee:0}],0,0);
  approx(data.items[0].monthlyProfit,150);approx(data.items[0].bestProfit,22.5);
});
test('taxas inviáveis permanecem bloqueadas',()=>{const r=calculatePricing({...input,commissionRate:95});assert.equal(r.idealPrice,null);assert.equal(r.isRateImpossible,true)});
test('normalização ignora dados inválidos, limita perdas e usa preço citado por padrão',()=>{
  assert.equal(normalizeSemijewelry(null),null);const n=normalizeSemijewelry({rawPiece:-1,lossRate:200,platingMode:'bad'});assert.equal(n.rawPiece,0);assert.equal(n.lossRate,100);assert.equal(n.platingMode,'quoted');
});
test('preset de revendedora utiliza comissão editável e parâmetros ilustrativos',()=>{const p=JEWELRY_CHANNEL_PRESETS.find(p=>p.id==='preset:revendedora');assert.equal(p.commission_rate,30);assert.equal(p.payment_fee_rate,4)});
