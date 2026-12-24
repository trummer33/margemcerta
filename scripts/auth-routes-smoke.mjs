// Run against a configured preview, not against production if testing accounts.
import assert from 'node:assert/strict';
const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:8080';
for (const path of ['/dashboard','/produtos','/simulador','/simulador/canais','/auditoria','/configuracoes','/pro','/multiloja','/admin']) {
  const response = await fetch(BASE + path, {redirect:'manual'});
  assert.equal(response.status,307, path);
  const location = new URL(response.headers.get('location'),BASE);
  assert.equal(location.pathname,'/entrar');
  assert.equal(location.searchParams.get('next'),path);
  assert.match(response.headers.get('cache-control') || '', /no-store/);
  console.log('OK protected: ' + path);
}
for(const path of ['/','/entrar','/login','/redefinir-senha','/precos','/canais','/como-funciona','/termos','/privacidade']) {
  const response = await fetch(BASE + path, {redirect:'manual'});
  assert.equal(response.status,200,path);
  console.log('OK public: ' + path);
}
const invalidShare = await fetch(BASE + '/auditoria/publica/invalid-token', {redirect:'manual'});
assert.notEqual(new URL(invalidShare.headers.get('location') || BASE,BASE).pathname,'/entrar');
console.log('OK audit share remains public');
