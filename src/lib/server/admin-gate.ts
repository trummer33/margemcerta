export type AdminGate = 'denied' | 'mfa_required' | 'allowed';

/** Only a server-configured, immutable identity and verified AAL2 can see platform data. */
export function evaluateAdminGate(configuredId: string | undefined, verifiedUserId: string | undefined, claims: { sub?: string; aal?: unknown } | undefined): AdminGate {
  if (!configuredId || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(configuredId) ||
    !verifiedUserId || verifiedUserId !== configuredId || claims?.sub !== verifiedUserId) return 'denied';
  return claims.aal === 'aal2' ? 'allowed' : 'mfa_required';
}
