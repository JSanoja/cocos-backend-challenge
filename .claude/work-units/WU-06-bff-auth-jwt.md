# WU-06 — BFF: auth JWT

| Estado | Depende de | Commit sugerido |
|---|---|---|
| todo | WU-01 (+ `users.findByIdentifier` en core-api) | `feat(bff): add jwt auth with demo token endpoint` |

## Objetivo
Toda request al BFF autenticada por JWT; `userId` disponible solo desde `sub`.

## Criterios de aceptación
- [ ] `JwtStrategy` (passport-jwt) + `JwtAuthGuard` global + decorador `@Public()`
- [ ] Decorador `@CurrentUser()` que devuelve `{ userId, accountNumber }` del token
- [ ] `POST /auth/token { email? | accountNumber? }` (exactamente uno) → `{ accessToken, tokenType, expiresIn }`; usuario inexistente → 401
- [ ] core-api: pattern `users.findByIdentifier`
- [ ] Token inválido/expirado/ausente → 401 con formato de error estándar
- [ ] Swagger marca endpoints con `bearer`
- [ ] Documentado como atajo de demo (ADR-007)
- [ ] `JWT_SECRET` (`requiredString().min(32)`) y `JWT_EXPIRES_IN` agregados a `bffEnvSchema` (Zod)

## Archivos afectados
- `apps/bff/src/auth/**`
- `apps/core-api/src/modules/users/**`
- `libs/contracts/src/users/*`

## Fuera de alcance
- Passwords, refresh tokens, roles.

## Checklist de verificación
- [ ] `npm run build` / `lint` / `test`
- [ ] Ningún DTO de request contiene `userId`

## Notas / resultado
