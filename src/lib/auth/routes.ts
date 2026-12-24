// The tokenized public audit route is intentionally not protected by login.
const protectedRoots = ['/dashboard','/produtos','/simulador','/auditoria','/configuracoes','/pro','/multiloja','/admin'] as const;
const within = (path: string, root: string) => path === root || path.startsWith(root + '/');
export function isProtectedPage(path: string): boolean {
  return !within(path, '/auditoria/publica') && protectedRoots.some(root => within(path,root));
}
export function safeAuthDestination(value: string | null | undefined, allowRecovery = false): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\\\x00-\x20\x7f]/.test(value)) return null;
  try {
    const url = new URL(value, 'https://margemcerta.invalid');
    if (url.origin !== 'https://margemcerta.invalid' || (!isProtectedPage(url.pathname) && !(allowRecovery && url.pathname === '/redefinir-senha'))) return null;
    return url.pathname + url.search + url.hash;
  } catch { return null; }
}
