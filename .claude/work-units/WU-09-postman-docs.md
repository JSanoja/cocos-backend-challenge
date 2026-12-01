# WU-09 — Postman + Swagger

| Estado | Depende de | Commit sugerido |
|---|---|---|
| done | WU-07 | `docs(postman): add collection and local environment` |

## Objetivo
Colección navegable que demuestra cada caso del enunciado sin leer código.

## Criterios de aceptación
- [x] `postman/cocos-challenge.postman_collection.json` con carpetas Auth / Portfolio / Instruments / Orders / Health
- [x] `postman/local.postman_environment.json` con `baseUrl`, `token` (vacío), sin secretos
- [x] `/auth/token` con test script que guarda `token`; el resto con `Authorization: Bearer {{token}}` a nivel colección
- [x] Requests: MARKET BUY por cantidad, por monto, LIMIT BUY, LIMIT SELL, SELL, rechazo por fondos, rechazo por acciones, monto < 1 acción, 400 por input inválido, CASH_IN, CASH_OUT, cancelación (OK y 409), búsqueda por ticker/nombre/ambos
- [x] Cada request con descripción y ejemplo de respuesta guardado
- [x] Swagger `/docs` revisado y consistente con la colección

## Archivos afectados
- `postman/**`, decoradores Swagger en `apps/bff/src/**`

## Fuera de alcance
- Newman en CI.

## Checklist de verificación
- [x] JSON válido (`node -e "JSON.parse(require('fs').readFileSync(...))"`)
- [x] `grep` de `neon.tech` / `postgresql://` en `postman/` → vacío

## Notas / resultado

### Plan (2026-12-01)

1. **Environment** `postman/local.postman_environment.json`: `baseUrl = http://localhost:3000`, `accountNumber = 10004` (juan, cuenta de prueba), `token` vacío, `orderId` vacío. Sin secretos ni connection string.
2. **Colección** `postman/cocos-challenge.postman_collection.json` (formato v2.1):
   - Auth `Bearer {{token}}` a nivel colección; `Health` y `Auth / Issue token` con `noauth`.
   - Carpetas en orden de ejecución, para que *Run collection* funcione de punta a punta: **Health → Auth → Orders → Portfolio → Instruments**.
   - Scripts de test: `Issue token` guarda `token`; `LIMIT BUY` guarda `orderId` para la cancelación; cada request chequea el status esperado (201 también para REJECTED).
3. **Requests de Orders**, en un orden que no depende del estado previo de la cuenta:
   - CASH_IN 100 000 (asegura fondos) → MARKET BUY por cantidad → por monto → LIMIT BUY (NEW, guarda `orderId`) → LIMIT SELL (NEW) → MARKET SELL → CASH_OUT.
   - Rechazos (201 `REJECTED`): BUY de 1 000 000 METR (fondos), SELL de 1 000 000 PAMP (acciones), monto 100 sobre PAMP (menos de una acción).
   - Errores: LIMIT sin `price` (400), instrumento inexistente (404), sin token (401).
   - Cancelación: `{{orderId}}` (200), la misma otra vez (409), la orden #5 del usuario 1 (404, no revela que existe).
   - Listado `GET /orders` y `?status=NEW`.
4. **Portfolio**: el de la cuenta de prueba. **Instruments**: por `q`, por `ticker`, por `name`, por `ticker`+`name`, sin criterio (400).
5. **Descripción y ejemplo guardado** en cada request: qué regla demuestra (BR-xx) y la respuesta real. Para los ejemplos, un script en el scratchpad (no se commitea) corre la colección una vez contra core-api + BFF + Neon e inyecta cada respuesta como ejemplo.
6. **Swagger**: revisar `/docs` contra la colección; agregar el ejemplo de LIMIT BUY que falta en `orders.examples.ts` y lo que aparezca en la revisión.
7. **Verificación**: JSON válido, `grep neon.tech|postgresql://` vacío en `postman/`, `build`, `lint`, `test`.

**Escrituras en Neon**: solo con la cuenta 10004 (juan); generar los ejemplos crea ~13 órdenes. Cada *Run collection* posterior crea las mismas.

**Archivos a tocar**: `postman/cocos-challenge.postman_collection.json`, `postman/local.postman_environment.json`, `apps/bff/src/orders/orders.examples.ts` (+ otros `*.examples.ts` si la revisión de Swagger lo pide).

### Resultado de la implementación (2026-12-01)

**Colección** `postman/cocos-challenge.postman_collection.json` (v2.1), 30 requests en 5 carpetas (Health · Auth · Orders · Portfolio · Instruments), en orden de ejecución para *Run collection*. Bearer `{{token}}` a nivel colección; `Health`, la emisión de tokens y "Sin token" van con `noauth`; el portfolio de la semilla usa `{{tokenSeed}}` (decisión del humano: request de solo lectura con el usuario 10001). Cada request tiene descripción (regla que demuestra), script de test (status + `order.status` / `rejectionReason` / `code` según el caso) y la respuesta real guardada como ejemplo, con el `accessToken` truncado. Variable de colección `baseUrl` por si no se importa el environment.

**Environment** `postman/local.postman_environment.json`: `baseUrl` (`http://localhost:3000`, puerto confirmado por el humano), `accountNumber` 10004, `seedAccountNumber` 10001, `token`/`tokenSeed` vacíos (tipo secret), `orderId` vacío.

**Cómo se generaron los ejemplos**: un script en el scratchpad (no se commitea) corrió las 30 requests contra core-api + BFF (build) + Neon y guardó cada respuesta. Las 30 dieron el status esperado. Escrituras en Neon, todas de la cuenta 10004: órdenes #22–#31 (CASH_IN, 2 BUY, LIMIT BUY #25, LIMIT SELL #26, SELL, CASH_OUT, 3 REJECTED) y #25 → CANCELLED. Cada *Run collection* crea otras 10.

**Swagger revisado contra la colección** (comparación automática de las claves de cada ejemplo con la respuesta real): todas las formas coinciden. Cambios:
- `orders.examples.ts`: bodies iguales a los de la colección (+ LIMIT BUY y MARKET SELL); respuestas reales de la corrida, + ejemplo `NEW` en el 201.
- `api-error-responses.ts`: ejemplos con los mensajes y `details` reales (el 409 tenía un mensaje viejo); acepta un ejemplo propio por endpoint. `POST /orders` documenta su 404 como `INSTRUMENT_NOT_FOUND` (antes `ORDER_NOT_FOUND`).
- `auth.controller.ts`: 400, 401 ("Invalid credentials") y 503 de `/auth/token` y 401 de `/auth/me` con el cuerpo de error estándar (antes sin ejemplo).

**Hallazgo**: `PATCH /orders/:id/cancel` responde `ticker: null`, mientras crear y listar devuelven el ticker. Swagger y la colección lo documentan tal como es; corregirlo toca core-api, fuera del alcance de esta WU.

**Verificación**: JSON válidos · `grep neon.tech|postgres(ql)://` en `postman/` → 0 · sin tokens ni connection string en los logs · `build` OK · `lint` OK · `test` 32 suites / 345 tests.

### Cierre (2026-12-01)

- `npm run build`: OK · `npm run lint`: OK · `npm test`: 32 suites / 345 tests.
- JSON válidos; `neon.tech` / `postgres(ql)://` en `postman/` → 0; ningún JWT completo en `postman/` ni en los ejemplos de Swagger.
- Golden rules contra `git diff`: el BFF solo cambia decoradores/ejemplos de Swagger (sin `typeorm`/`pg`, sin `userId` nuevo); sin secretos; escrituras en Neon solo de la cuenta 10004.
- Hallazgo `ticker: null` al cancelar → follow-up en WU-10 (decisión del humano).
