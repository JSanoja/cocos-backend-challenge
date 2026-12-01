/** Claims the BFF signs. `sub` is the userId as a string (RFC 7519); no email (PII). */
export interface JwtClaims {
  sub: string;
  /** accountNumber */
  acc: string | null;
}

/** What `@CurrentUser()` returns: the only source of `userId` (golden rule 4). */
export interface AuthenticatedUser {
  userId: number;
  accountNumber: string | null;
}

/** Narrows verified claims; anything unexpected is treated as an invalid token. */
export function toAuthenticatedUser(claims: unknown): AuthenticatedUser | null {
  if (typeof claims !== 'object' || claims === null) return null;
  const { sub, acc } = claims as Record<string, unknown>;
  if (typeof sub !== 'string' || !/^[1-9]\d{0,9}$/.test(sub)) return null;
  const userId = Number(sub);
  if (!Number.isSafeInteger(userId) || userId > 2_147_483_647) return null;
  if (acc !== null && acc !== undefined && typeof acc !== 'string') return null;
  return { userId, accountNumber: acc ?? null };
}
