import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

// Run the actual pure seed data and calculations without a database or network.
const cache = new Map();
function load(name) {
  const file = path.resolve('src/lib', name + '.ts');
  if (cache.has(file)) return cache.get(file);
  const module = { exports: {} };
  cache.set(file, module.exports);
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInThisContext('(function(require,module,exports){' + js + '\n})')(
    (n) => load(n), module, module.exports
  );
  cache.set(file, module.exports);
  return module.exports;
}
const { DEMO_PRODUCTS, DEMO_ORGANIZATION } = load('demo-data');
const { calculateNicheCosts } = load('niche-cost');
const { calculateSemijewelryCosts } = load('semijewelry');
const { calculateProductMetrics } = load('pricing');

test('catálogo fictício tem exatamente cinco segmentos diversos e identificação explícita', () => {
  assert.equal(DEMO_PRODUCTS.length, 5);
  assert.equal(new Set(DEMO_PRODUCTS.map(p => p.category)).size, 5);
  assert.equal(new Set(DEMO_PRODUCTS.map(p => p.sku)).size, 5);
  assert.match(DEMO_ORGANIZATION.name, /fictícia/i);
  for (const p of DEMO_PRODUCTS) {
    assert.match(p.sku, /^DEMO-/);
    assert.match(p.name, /\(exemplo\)$/);
  }
});

test('fichas especializadas dos produtos exemplo correspondem aos custos gerais armazenados', () => {
  const perfume = DEMO_PRODUCTS.find(p => p.category === 'Perfumaria');
  const clothing = DEMO_PRODUCTS.find(p => p.category === 'Confecção');
  const jewelry = DEMO_PRODUCTS.find(p => p.category === 'Semijoias');
  for (const p of [perfume, clothing]) {
    assert.equal(calculateNicheCosts(p.niche_cost, p.packaging_cost, p.labor_cost).cmv, p.cmv);
  }
  assert.equal(calculateSemijewelryCosts(jewelry.semijewelry_cost, jewelry.packaging_cost, jewelry.labor_cost).cmv, jewelry.cmv);
});

test('cenários de demonstração apresentam margens variadas e finitas, sem resultados garantidos', () => {
  const metrics = DEMO_PRODUCTS.map(p => calculateProductMetrics(p));
  assert.ok(metrics.every(m => Number.isFinite(m.netProfit)));
  assert.ok(metrics.some(m => m.netProfit < 0));
  assert.ok(metrics.some(m => m.status === 'danger'));
  assert.ok(metrics.some(m => m.status === 'healthy'));
});
