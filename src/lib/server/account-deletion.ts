/** Fail closed for administrative accounts and any linked organization. */
export function canDeleteUnlinkedAccount(userId:string,platformAdminId:string|undefined,memberships:unknown[]|null,membershipError:unknown):boolean {
  return Boolean(userId && userId!==platformAdminId && !membershipError && Array.isArray(memberships) && memberships.length===0);
}
