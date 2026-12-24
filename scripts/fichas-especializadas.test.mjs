import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
const cache=new Map();
function load(name){
  const file=path.resolve('src/lib',name+'.ts');
  if(cache.has(file))return cache.get(file);
  const mod={exports:{}};cache.set(file,mod.exports);
  const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInThisContext('(function(require,module,exports){'+js+'\n})')(n=>load(n),mod,mod.exports);
  cache.set(file,mod.exports);return mod.exports;
}
const {calculateNicheCosts,normalizeNicheCost,parseNicheCostCsv,EMPTY_PERFUME,EMPTY_CLOTHING,EXAMPLE_PERFUME,EXAMPLE_CLOTHING}=load('niche-cost');
const {calculatePricing,calculateProductMetrics}=load('pricing');
const {calculateAuditData}=load('audit-calculations');
test('perfumaria: rateia líquido e diluente pelo volume útil, frasco/envase à parte',()=>{
  const r=calculateNicheCosts(EXAMPLE_PERFUME,4,2);
  assert.equal(r.valid,true);assert.equal(r.usableVolume,475);assert.equal(r.cmv,10.53);assert.equal(r.total,16.53);
  assert.equal(calculateNicheCosts({...EXAMPLE_PERFUME,lossRate:0},4,2).total,16);
});
test('perfume pronto comprado permite zero diluição e diluente sem custo',()=>{
 const r=calculateNicheCosts({...EMPTY_PERFUME,sourceVolumeMl:100,sourceCost:120,bottleVolumeMl:10},2,1);
 assert.equal(r.valid,true);assert.equal(r.cmv,12);assert.equal(r.total,15);
});
test('volume insuficiente, vazio, zero saída e custo de diluente sem volume ficam inválidos',()=>{
 assert.equal(calculateNicheCosts(EMPTY_PERFUME).valid,false);
 assert.equal(calculateNicheCosts({...EXAMPLE_PERFUME,bottleVolumeMl:500}).valid,false);
 assert.equal(calculateNicheCosts({...EXAMPLE_PERFUME,bottleVolumeMl:0}).valid,false);
 assert.equal(calculateNicheCosts({...EXAMPLE_PERFUME,dilutionMl:0}).valid,false);
});
test('confecção: custo de tecido acrescido de perda de corte, aviamentos e costura separados',()=>{
 const r=calculateNicheCosts(EXAMPLE_CLOTHING,2,12);
 assert.equal(r.valid,true);assert.equal(r.base,36);assert.equal(r.loss,3.60);assert.equal(r.cmv,44.60);assert.equal(r.total,58.60);
 assert.equal(calculateNicheCosts(EMPTY_CLOTHING).valid,false);
});
test('normalização não muda ficha válida, limita perda e não aceita tipos desconhecidos',()=>{
 assert.deepEqual(normalizeNicheCost(EXAMPLE_PERFUME),EXAMPLE_PERFUME);
 assert.deepEqual(normalizeNicheCost(EXAMPLE_CLOTHING),EXAMPLE_CLOTHING);
 assert.equal(normalizeNicheCost({kind:'confeccao',fabricMeters:-1,cutLossRate:200}).fabricMeters,0);
 assert.equal(normalizeNicheCost({kind:'perfumaria',lossRate:200}).lossRate,99.9);
 assert.equal(normalizeNicheCost({kind:'outro'}),null);
});
test('importação JSON da planilha valida tipos, valores negativos e campos ausentes',()=>{
  assert.deepEqual(parseNicheCostCsv(JSON.stringify(EXAMPLE_PERFUME)),EXAMPLE_PERFUME);
  assert.deepEqual(parseNicheCostCsv(JSON.stringify(EXAMPLE_CLOTHING)),EXAMPLE_CLOTHING);
  assert.equal(parseNicheCostCsv(JSON.stringify({...EXAMPLE_PERFUME,sourceVolumeMl:0})),null);
  assert.equal(parseNicheCostCsv(JSON.stringify({...EXAMPLE_CLOTHING,cutLossRate:-1})),null);
  assert.equal(parseNicheCostCsv(JSON.stringify({...EXAMPLE_PERFUME,sourceCost:'80'})),null);
  assert.equal(parseNicheCostCsv('{"kind":"confeccao","fabricMeters":1}'),null);
  assert.equal(parseNicheCostCsv('badjson'),null);
});
test('produto persistido e auditoria usam CMV calculado sem duplicar custo ou tráfego',()=>{
 const detail=EXAMPLE_CLOTHING, cmv=calculateNicheCosts(detail,2,12).cmv;
 const product={id:'p',organization_id:'o',name:'Camiseta',sku:'s',category:'Confecção',niche_cost:detail,cmv,packaging_cost:2,labor_cost:12,paid_traffic_cost:5,channel_id:null,channel_name:'Direto',commission_rate:0,payment_fee_rate:4,anticipation_fee_rate:0,fixed_fee:0,tax_rate:6,selling_price:95,desired_margin:25,monthly_units_sold:50};
 const r=calculateProductMetrics(product);
 assert.equal(r.totalUnitCost,63.6);assert.ok(Math.abs(r.netProfit-21.9)<1e-9);
 assert.ok(Math.abs(r.idealPrice-63.6/0.65)<1e-9);
 const data=calculateAuditData([product],[],0,0);
 assert.ok(Math.abs(data.items[0].monthlyProfit-1095)<1e-9);
 assert.equal(calculatePricing({cmv:0,packagingCost:0,laborCost:0,commissionRate:0,paymentFeeRate:0,anticipationFeeRate:0,fixedFee:0,taxRate:0,sellingPrice:0,desiredMargin:20}).netProfit,0);
});

test('ficha vazia orienta sem erro; volumes inconsistentes recebem atenção',()=>{
 const {nicheCostGuidance}=load('niche-cost');
 assert.equal(nicheCostGuidance(EMPTY_PERFUME).kind,'guide');
 assert.equal(nicheCostGuidance(EMPTY_CLOTHING).kind,'guide');
 assert.equal(nicheCostGuidance({...EXAMPLE_PERFUME,bottleVolumeMl:0}).kind,'guide');
 assert.equal(nicheCostGuidance({...EXAMPLE_PERFUME,bottleVolumeMl:600}).kind,'warning');
 assert.equal(nicheCostGuidance({...EXAMPLE_PERFUME,dilutionMl:0}).kind,'warning');
 assert.equal(nicheCostGuidance(EXAMPLE_PERFUME),null);
 assert.equal(nicheCostGuidance(EXAMPLE_CLOTHING),null);
});
