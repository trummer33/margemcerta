import { test, expect } from 'bun:test';
import { isProtectedPage, safeAuthDestination } from '../src/lib/auth/routes';

test('all workspace routes, including nested screens, require login', () => {
  for (const p of ['/dashboard','/produtos','/simulador','/simulador/canais','/auditoria','/configuracoes','/pro','/multiloja','/admin']) expect(isProtectedPage(p)).toBe(true);
});
test('marketing, login, recovery, OAuth and shared audits stay public', () => {
  for (const p of ['/','/entrar','/login','/redefinir-senha','/auth/callback','/precos','/canais','/como-funciona','/termos','/privacidade','/auditoria/publica/token','/api/billing/webhook']) expect(isProtectedPage(p)).toBe(false);
});
test('safe return destination is constrained to known private routes', () => {
  expect(safeAuthDestination('/produtos?sort=price')).toBe('/produtos?sort=price');
  expect(safeAuthDestination('/admin?section=comercial')).toBe('/admin?section=comercial');
  expect(safeAuthDestination('/redefinir-senha', true)).toBe('/redefinir-senha');
  for (const p of ['https://evil.example','//evil.example','/\\evil.example','/dashboard/../entrar','/entrar','/api/account','/auditoria/publica/token','/redefinir-senha','/dashboard-evil']) expect(safeAuthDestination(p)).toBeNull();
});
