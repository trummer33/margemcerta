import { createHash } from 'node:crypto';

/**
 * Pagamento simulado (Pix falso / checkout instantâneo) só fica ligado no
 * ambiente de desenvolvimento, ou se BILLING_SANDBOX=true for definido de
 * propósito. Em produção sem chave de pagamento, o site recusa a cobrança em
 * vez de "ativar" plano sem receber.
 */
export function isBillingSandboxEnabled(): boolean {
  return process.env.NODE_ENV !== 'production' && process.env.BILLING_SANDBOX === 'true';

}

export const BILLING_UNAVAILABLE_MESSAGE =
  'Pagamento online ainda não está disponível. Fale com a gente para assinar.';

export function isLivePixEnabled(email?: string): boolean {
  if (process.env.BILLING_ENABLE_LIVE === 'true') return true;
  return isPilotPixEnabled(email);
}

export function isPilotPixEnabled(email?: string): boolean {
  if (process.env.BILLING_ENABLE_LIVE !== 'pilot' || !email) return false;
  const hash = createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
  return hash === process.env.BILLING_PILOT_USER_SHA256;
}

export function canConfirmLivePix(): boolean {
  return ['true','pilot'].includes(process.env.BILLING_ENABLE_LIVE || '');
}
