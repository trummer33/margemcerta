/**
 * Pagamento simulado (Pix falso / checkout instantâneo) só fica ligado no
 * ambiente de desenvolvimento, ou se BILLING_SANDBOX=true for definido de
 * propósito. Em produção sem chave de pagamento, o site recusa a cobrança em
 * vez de "ativar" plano sem receber.
 */
export function isBillingSandboxEnabled(): boolean {
  return (
    process.env.BILLING_SANDBOX === 'true' ||
    process.env.NODE_ENV !== 'production'
  );
}

export const BILLING_UNAVAILABLE_MESSAGE =
  'Pagamento online ainda não está disponível. Fale com a gente para assinar.';
