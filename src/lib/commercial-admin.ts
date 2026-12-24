export const commercialActions = ['pending', 'responded', 'archive', 'restore'] as const;
export type CommercialAction = typeof commercialActions[number];
export const DEFAULT_COMMERCIAL_TEMPLATE = 'Olá, {nome}! Tudo bem? Sou João Vitor, do Margenvo. Vi o interesse da {empresa} no plano {plano}. Gostaria de entender sua operação e apresentar como a ferramenta pode ajudar na precificação e na margem de lucro. Podemos combinar uma demonstração?';
export type CommercialSender = 'joao' | 'pedro';
export const COMMERCIAL_TEMPLATES: Record<CommercialSender, string> = {
  joao: DEFAULT_COMMERCIAL_TEMPLATE,
  pedro: 'Olá, {nome}! Tudo bem? Sou o Pedro, do Margenvo. Vi que a {empresa} demonstrou interesse no plano {plano}. Queria entender melhor como vocês calculam os preços e mostrar como podemos ajudar. Podemos combinar uma demonstração rápida?',
};

// The signed-in second administrator has a separate default even when promoted to owner.
export function commercialSender(verifiedId: string | undefined, primaryId: string | undefined, secondaryId: string | undefined): CommercialSender {
  return verifiedId && verifiedId === secondaryId && verifiedId !== primaryId ? 'pedro' : 'joao';
}

// Preserve each saved custom template, updating only the old public brand name.
export function updateCommercialBrand(template: string) {
  return template.replace(/\bMargem[ -]?Certa\b/gi, 'Margenvo');
}

export function renderCommercialTemplate(template: string, name: string, company: string, plan: string) {
  const fields: Record<string,string> = { nome: name, empresa: company || 'sua empresa', plano: plan };
  return updateCommercialBrand(template).replace(/\{(nome|empresa|plano)\}/g, (_, key) => fields[key]);
}

export function brazilianWhatsApp(phone: string): string | null {
  if (!/^\+?[\d() .-]+$/.test(phone)) return null;
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) digits = digits.slice(2);
  else if (phone.startsWith('+')) return null;
  const validDdds = new Set('11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99'.split(' '));
  if (!validDdds.has(digits.slice(0, 2)) || !/^(?:9[1-9]\d{7}|[2-5]\d{7})$/.test(digits.slice(2))) return null;
  return '55' + digits;
}

export function commercialEmail(email: string): string | null {
  return /^[^\s<>@,;?&#%]+@[^\s<>@,;?&#%]+\.[^\s<>@,;?&#%]{2,}$/.test(email) ? email : null;
}

export function isCommercialAction(value: unknown): value is CommercialAction {
  return typeof value === 'string' && commercialActions.includes(value as CommercialAction);
}

export function isCommercialLeadId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function sameOriginMutation(request: Request) {
  try {
    return request.headers.get('origin') === new URL(request.url).origin &&
      (!request.headers.has('sec-fetch-site') || request.headers.get('sec-fetch-site') === 'same-origin') &&
      request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json';
  } catch { return false; }
}
