# WU-06 — BFF: auth JWT

| Estado | Depende de | Commit sugerido |
|---|---|---|
| done | WU-01 (+ `users.findByIdentifier` en core-api) | `feat(bff): add jwt auth with demo token endpoint` |

## Objetivo
Toda request al BFF autenticada por JWT; `userId` disponible solo desde `sub`.

## Criterios de aceptación
- [x] `JwtStrategy` (passport-jwt) + `JwtAuthGuard` global + decorador `@Public()`
- [x] Decorador `@CurrentUser()` que devuelve `{ userId, accountNumber }` del token
- [x] `POST /auth/token { email? | accountNumber? }` (exactamente uno) → `{ accessToken, tokenType, expiresIn }`; usuario inexistente → 401
- [x] core-api: pattern `users.findByIdentifier`
- [x] Token inválido/expirado/ausente → 401 con formato de error estándar
- [x] Swagger marca endpoints con `bearer`
- [x] Documentado como atajo de demo (ADR-007)
- [x] `JWT_SECRET` (`requiredString().min(32)`) y `JWT_EXPIRES_IN` agregados a `bffEnvSchema` (Zod)

## Archivos afectados
- `apps/bff/src/auth/**`
- `apps/core-api/src/modules/users/**`
- `libs/contracts/src/users/*`

## Fuera de alcance
- Passwords, refresh tokens, roles.

## Checklist de verificación
- [x] `npm run build` / `lint` / `test`
- [x] Ningún DTO de request contiene `userId`

## Notas / resultado

### Plan (2026-11-30)

1. **Dependencias** (todas CommonJS, línea 11 de Nest; las 12 son ESM-only como `@nestjs/typeorm`): `@nestjs/jwt@11.0.2`, `@nestjs/passport@11.0.5`, `passport@0.7.0`, `passport-jwt@4.0.1`, `@nestjs/swagger@11.4.8`, dev `@types/passport-jwt@4.0.2`.
2. **Env BFF** (Zod): `JWT_SECRET` `requiredString().min(32)`; `JWT_EXPIRES_IN` con formato `<n>[s|m|h|d]` transformado a segundos (se firma y se responde `expiresIn` en segundos).
3. **Contratos** `libs/contracts/src/users/`: `IssueTokenRequest` (`email` | `accountNumber`, **exactamente uno**, decorador `@ExactlyOneOf` junto a `@AtLeastOneOf`), `FindUserByIdentifierRpc = RpcMeta & {...}`, `UserIdentityResponse { userId, accountNumber }`, `IssueTokenResponse { accessToken, tokenType: 'Bearer', expiresIn }`.
4. **core-api users**: `UserRepository.findByEmail` (trim + case-insensitive) y `findByAccountNumber`; `FindUserByIdentifierUseCase` (`USER_NOT_FOUND` si no existe, `VALIDATION_ERROR` si no hay exactamente uno); `UsersController` `@MessagePattern(users.findByIdentifier)`.
5. **BFF auth** `apps/bff/src/auth/`: `AuthModule` (`JwtModule` HS256 con `algorithms: ['HS256']` fijo al verificar), `JwtStrategy` (valida `sub` entero positivo + `acc`), `JwtAuthGuard` global con `@Public()`, `@CurrentUser()` → `{ userId, accountNumber }`, `AuthService.issueToken`, `AuthController` `POST /auth/token` (`@Public`). Claims mínimos: `sub` = userId, `acc` = accountNumber (sin email en el token). Usuario inexistente → 401 genérico ("Invalid credentials").
6. **Formato de error estándar** (ver pregunta 1): `traceId` por request + filtro HTTP `{ statusCode, code, message, details?, traceId }` + `ValidationPipe` global.
7. **Swagger mínimo** (ver pregunta 2): `/docs` con `addBearerAuth()`, `@ApiBearerAuth()` en endpoints protegidos, `/auth/token` y `/health` públicos.
8. **Tests**: use case de core-api (fakes); spec del DTO (exactamente uno, rechaza `userId`); BFF con `Test.createTestingModule` + app escuchando en puerto efímero + `fetch` nativo y un fake de core-api: token OK, 401 usuario inexistente, 401 sin token / expirado / firma inválida / `alg: none`, `@Public` sin token, `@CurrentUser` devuelve `sub`. Env spec actualizado. Documentar atajo demo (ADR-007) y supuestos nuevos.

**Archivos**
- `package.json` / `package-lock.json`
- `libs/contracts/src/{users/*, validation/exactly-one-of.ts, index.ts}`
- `apps/core-api/src/modules/users/**`
- `apps/bff/src/{auth/**, http/**, config/env.validation*.ts, app.module.ts, main.ts, health/health.controller.ts (@Public)}`
- `.claude/discovery/{04,05}`

### Resultado de la implementación (2026-11-30)

- **Dependencias**: `@nestjs/jwt@11.0.2`, `@nestjs/passport@11.0.5`, `passport@0.7.0`, `passport-jwt@4.0.1`, `@nestjs/swagger@11.4.8`; dev `@types/passport-jwt@4.0.2`, `@types/express@5.0.6` (antes solo transitivo). npm bloqueó los install scripts de `@scarf/scarf` (telemetría de swagger-ui) y `@parcel/watcher`: no se aprobaron.
- **Contratos**: `IssueTokenRequest` (`@ExactlyOneOf`, recorta espacios), `IssueTokenResponse`, `FindUserByIdentifierRpc`, `UserIdentityResponse`; código `NOT_FOUND` (ruta HTTP inexistente).
- **core-api**: `FindUserByIdentifierUseCase` + `UsersController` (`users.findByIdentifier`); el email no sale de core-api ni aparece en mensajes de error.
- **BFF**: `AuthModule` (JwtModule HS256, `JwtStrategy`, `JwtAuthGuard` como `APP_GUARD`), `@Public()`, `@CurrentUser()`, `POST /auth/token` (200), `GET /auth/me`; `http/` con `traceId`, `HttpExceptionFilter`, `ValidationPipe` y Swagger (`/docs`, `/docs-json`). `/health` es `@Public` y su 503 usa el formato estándar.
- **Docs**: ADR-007 actualizado; A-27, A-28 y A-29; `NOT_FOUND` en `coding-standards.md`.

**Verificación**
- `npm run build` ✅ · `npm run lint` ✅ · `npm test` ✅ 24 suites / 205 tests (nuevos: use case de users, DTO del token, env del BFF y `auth.http.spec.ts` sobre HTTP real con core-api fake).
- Smoke real (core-api + BFF + Neon, solo lectura):
  - `/health` → 200; `POST /auth/token` con `" Juan@Test.com "` → 200 (`sub: "4"`, `acc: "10004"`); con `accountNumber: "10001"` → 200.
  - `/auth/me` con token → `{ userId: 4, accountNumber: "10004" }`; sin token o token alterado → 401 estándar con `traceId`.
  - Usuario inexistente → 401 `Invalid credentials`; ambos identificadores → 400 `field: identifier`.
  - `/docs` 200; `/docs-json`: `/auth/me` con `bearer`, `/auth/token` y `/health` públicos.
  - Ningún token ni header `Authorization` en los logs.
- El smoke encontró que un email con espacios daba 400 (`@IsEmail` corría antes de recortar): se agregó `@Transform(trim)` y un test.

### Cierre (2026-11-30)

- `npm run build` ✅ (core-api + bff) · `npm run lint` ✅ 0 problemas · `npm test` ✅ 24 suites / 205 tests.
- Golden rules sobre 39 archivos: sin DDL ni escrituras (`users.findByIdentifier` es lectura), sin secretos en código (el único secreto literal es el de `apps/bff/test/test-env.ts`, solo para tests), BFF sin `typeorm`/`pg` (lint), ningún request DTO con `userId` (`IssueTokenRequest` lo rechaza, con test), sin logs de tokens ni headers `Authorization`.

**Follow-ups**
- WU-07: reemplazar el mapeo de errores RPC de `AuthService` (`TODO(WU-07)`) por `CoreApiClient` + `RpcToHttpExceptionFilter`; agregar ejemplos de Swagger a los DTOs.
- Producción (README/DEFENSA): IdP OIDC o credenciales con hash, rate limit en `/auth/token`, refresh tokens, `aud`/`iss`, rotación de `JWT_SECRET`.
