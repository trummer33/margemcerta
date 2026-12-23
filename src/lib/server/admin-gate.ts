export type AdminGate = 'denied' | 'mfa_required' | 'allowed';
export type AdminRole = 'owner' | 'trainee';
export type AdminAccess = { role: AdminRole | null; gate: AdminGate };
type Claims = { sub?: string; aal?: unknown } | undefined;

/** Only a server-configured, immutable identity and verified AAL2 can see platform data. */
export function evaluateAdminGate(configuredId: string | undefined, verifiedUserId: string | undefined, claims: Claims): AdminGate {
  if (!configuredId || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(configuredId) ||
    !verifiedUserId || verifiedUserId !== configuredId || claims?.sub !== verifiedUserId) return 'denied';
  return claims.aal === 'aal2' ? 'allowed' : 'mfa_required';
}

/** Owner-only APIs continue calling evaluateAdminGate with only the owner UUID. */
export function evaluateAdminAccess(ownerId: string | undefined, traineeId: string | undefined, verifiedUserId: string | undefined, claims: Claims, promoteTrainee=false): AdminAccess {
  const owner = evaluateAdminGate(ownerId, verifiedUserId, claims);
  if (owner !== 'denied') return {role:'owner',gate:owner};
  const trainee = evaluateAdminGate(traineeId, verifiedUserId, claims);
  return trainee === 'denied' ? {role:null,gate:'denied'} : {role:promoteTrainee?'owner':'trainee',gate:trainee};
}

export function canAccessAdminSection(access: AdminAccess, section: string) {
  return access.gate === 'allowed' &&
    (access.role === 'owner' || access.role === 'trainee') &&
    (['visao-geral','empresas','pagamentos','comercial'].includes(section) || (access.role==='owner' && section==='suporte'));
}
/** Commercial workflow only: no platform-wide write capability is implied. */
export function canManageCommercial(access: AdminAccess) {
  return access.gate==='allowed' && (access.role==='owner' || access.role==='trainee');
}

/** Full access for the existing, explicitly configured second identity, never an email or request input. */
export function getConfiguredAdminAccess(verifiedUserId: string | undefined, claims: Claims): AdminAccess {
  return evaluateAdminAccess(process.env.MARGEM_ADMIN_USER_ID,process.env.MARGEM_ADMIN_TRAINEE_USER_ID,verifiedUserId,claims,process.env.MARGEM_ADMIN_TRAINEE_FULL_ACCESS==='true');
}
export function isConfiguredFullAdmin(userId: string | undefined) {
  return Boolean(userId && getConfiguredAdminAccess(userId,{sub:userId,aal:'aal1'}).role==='owner');
}
export function configuredSupportAdmins() {
  const owner=process.env.MARGEM_ADMIN_USER_ID;
  const secondary=process.env.MARGEM_ADMIN_TRAINEE_USER_ID;
  const valid=(id:string|undefined): id is string => Boolean(id && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id));
  const result:{target:'primary'|'secondary',id:string}[]=[];
  if(valid(owner)) result.push({target:'primary',id:owner});
  if(process.env.MARGEM_ADMIN_TRAINEE_FULL_ACCESS==='true'&&valid(secondary)&&secondary!==owner) result.push({target:'secondary',id:secondary});
  return result;
}
