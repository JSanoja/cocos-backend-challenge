# WU-07 — BFF: endpoints

| Estado | Depende de | Commit sugerido |
|---|---|---|
| done | WU-03, WU-04, WU-05, WU-06 | `feat(bff): expose portfolio, instruments, orders and health endpoints` |

## Objetivo
Exponer por HTTP todos los casos de uso, con validación, mapeo de errores y Swagger.

## Criterios de aceptación
- [x] Endpoints de RFC §5 implementados
- [x] `ValidationPipe` global (`whitelist`, `forbidNonWhitelisted`, `transform`) + validadores custom: `size` XOR `amount`, `price` según `type`, CASH_* sin decimales
- [x] `CoreApiClient` que envuelve `ClientProxy.send` con `timeout(5000)` y propaga `traceId`
- [x] `RpcToHttpExceptionFilter` según tabla de `coding-standards.md` (timeout → 504, conexión → 503) — implementado en `CoreApiClient` + `HttpExceptionFilter` existente, sin filtro aparte (ADR-017)
- [x] `POST /orders` → 201 también para `REJECTED`
- [x] `/health` público: estado BFF + `health.ping` a core-api (que hace `SELECT 1`)
- [x] Swagger en `/docs` con ejemplos de request/response
- [x] Lint confirma que el BFF no importa `typeorm`/`pg`

## Archivos afectados
- `apps/bff/src/{portfolio,instruments,orders,health}/**`
- `apps/bff/src/core-api-client/**`
- `libs/common/src/{filters,rpc-error}/**`

## Fuera de alcance
- Rate limiting, CORS productivo.

## Checklist de verificación
- [x] `npm run build` / `lint` / `test`
- [x] Smoke manual: levantar ambas apps y llamar `/health` y `/portfolio`

## Notas / resultado

### Plan (2026-12-01)

1. **Mapeo de errores** `libs/common/src/rpc-error/`: `httpStatusForCode(code)` (tabla de `coding-standards.md`) + `isRpcErrorPayload` + `toCoreApiError(error)` que clasifica: payload RPC con `code` → ese código; `TimeoutError` → `CORE_TIMEOUT` (504); `ECONNREFUSED/ECONNRESET/EPIPE/…` → `CORE_UNAVAILABLE` (503); cualquier otra cosa → `INTERNAL_ERROR` (500, sin mensaje interno). Puro, testeado.
2. **`CoreApiClient`** `apps/bff/src/core-api-client/`: `send(pattern, payload, { traceId })` → `timeout(5000)`, agrega `traceId`, traduce errores con el punto 1 a `ApiException` (el `HttpExceptionFilter` de WU-06 ya los renderiza) y loguea `pattern traceId userId durationMs outcome` (el interceptor de duración pendiente desde WU-04). `AuthService` pasa a usarlo (sale el `TODO(WU-07)`; conserva su 401 para `USER_NOT_FOUND`).
3. **Validadores de órdenes en el BFF** (`libs/contracts/src/orders/`): reglas de clase sobre `CreateOrderRequest` — exactamente uno de `size`/`amount`; `LIMIT` exige `price`, `MARKET` lo prohíbe; `BUY/SELL` exigen `instrumentId` y `type`; `CASH_*` solo `amount` entero. Una **tabla de casos compartida** se corre contra el DTO y contra `parseOrderRequest` de core-api para garantizar el mismo veredicto en los dos lados.
4. **Endpoints** (RFC §5), cada uno en su módulo del BFF, con `@CurrentUser()` → `{ traceId, userId, ...dto }`:
   - `GET /portfolio`, `GET /instruments`, `POST /orders` (201 también para `REJECTED`), `PATCH /orders/:id/cancel` (`:id` entero positivo, si no 400), `GET /orders?status=`.
5. **Health**: core-api `health.ping` agrega `db: up|down` (`SELECT 1` con timeout); BFF `/health` → `{ bff, coreApi, db }`, 503 si algo está `down` (formato estándar con el estado en `details`).
6. **Swagger**: ejemplos de request/response con datos reales del seed (inline en los controllers: los DTOs de `libs/contracts` no pueden importar `@nestjs/swagger`), `@ApiBearerAuth` en todo lo protegido, respuestas de error documentadas.
7. **Tests**: `httpStatusForCode`/`toCoreApiError`; `CoreApiClient` (traceId, timeout → 504, conexión → 503, código → status); tabla compartida de validación de órdenes; tests HTTP con core fake para cada endpoint (userId del token y nunca del body/query, 201 `REJECTED`, 404/409 mapeados, 400 de forma sin llamar a core).
8. **Verificación**: build/lint/test + lint de límites BFF + smoke real: `/health`, `/portfolio` (usuario 1, lectura), `/instruments`; escrituras **solo con juan@test.com** (un BUY, un LIMIT y su cancelación, un REJECTED).

**Archivos**
- `libs/common/src/rpc-error/*`, `libs/common/src/index.ts`
- `libs/contracts/src/{orders/create-order.request.ts, orders/order-request-rules.ts, health.ts}`
- `apps/bff/src/{core-api-client/**, portfolio/**, instruments/**, orders/**, health/**, auth/auth.service.ts, app.module.ts}`
- `apps/core-api/src/health/*` (+ test)
- `apps/core-api/src/modules/orders/domain/order-request.spec.ts` (tabla compartida)
- `.claude/discovery/{04,05}`

### Resultado de la implementación (2026-12-01)

- **`libs/common/src/rpc-error`**: `HTTP_STATUS_BY_CODE` (total sobre `ErrorCode`), `isRpcErrorPayload`, `toCoreApiError`. Importa solo `@app/contracts/errors`.
- **`CoreApiClient`** (`apps/bff/src/core-api-client/core-api.client.ts`): timeout 5 s (configurable por llamada), log `pattern traceId userId outcome durationMs`, errores → `ApiException`. `AuthService` lo usa (sale el `TODO(WU-07)`).
- **Contratos**: `@ValidOrderShape` + `orderShapeViolations` sobre `CreateOrderRequest`; `HealthPingResponse.db`.
- **Endpoints**: `GET /portfolio`, `GET /instruments`, `POST /orders`, `PATCH /orders/:id/cancel` (`ParseIdPipe`), `GET /orders`; `userId` siempre del token y asignado después del DTO.
- **Health**: core-api `SELECT 1` con timeout 2 s; BFF `{ bff, coreApi, db }`, 503 si algo está caído.
- **Swagger**: ejemplos reales (seed / smoke) en `*.examples.ts`, `@ApiErrorResponses` para el formato de error, bearer en todo menos `/auth/token` y `/health`.
- **Docs**: ADR-017; A-30, A-31.

**Verificación**
- `npm run build` ✅ · `npm run lint` ✅ (incluye límites BFF ↛ `typeorm`/`pg`) · `npm test` ✅ 32 suites / 338 tests.
- Nota: `create-order.request.spec.ts` se reescribió sin leerlo antes; se recuperaron de git los casos que nombran el campo inválido (`side`, `type`, `size`, `amount`, `price`).
  - Nuevos: tabla compartida de órdenes (36 casos × 2 jueces), `toCoreApiError`, `CoreApiClient` (timeout/503/mapeo), HTTP de portfolio, instruments, orders, health y Swagger, health de core-api.
- Smoke real (core-api + BFF + Neon):
  - `/health` → `{ bff: up, coreApi: up, db: up }`; con core-api detenido → 503 con `details`; `/auth/token` → 503 `CORE_UNAVAILABLE`.
  - `/portfolio` usuario 1 → `904784.00` / `627500.00` (lectura). `/instruments?q=pampa` → PAMP; sin criterio → 400.
  - **Escrituras (solo juan@test.com, id 4)**: #19 MARKET BUY 1 PAMP @ 925.85 `FILLED`; #20 LIMIT BUY 1 PAMP @ 100 `NEW` → cancelada (200); #21 MARKET BUY 1000 METR → 201 `REJECTED` `INSUFFICIENT_FUNDS`. Disponible de juan: 3 574.00 → 2 648.15.
  - Cancelar #20 otra vez → 409; cancelar la #5 (de usuario 1) como juan → 404; LIMIT sin precio → 400 `field: order`; instrumento 99999 → 404; sin token → 401.
  - Sin tokens, `Authorization` ni connection string en los logs.

### Cierre (2026-12-01)

- `npm run build`: OK (core-api y bff).
- `npm run lint`: OK, sin errores (incluye `no-restricted-imports`: el BFF no importa `typeorm`/`pg`).
- `npm test`: 32 suites / 338 tests en verde.
- Golden rules contra `git diff`: sin `typeorm`/`pg`/entidades en el BFF; core-api solo `@MessagePattern`; sin `parseFloat` ni secretos; `userId` solo de `@CurrentUser()` y escrito después de los campos del DTO; sin DDL. Escrituras en Neon solo con juan (órdenes #19, #20 cancelada, #21 REJECTED).
