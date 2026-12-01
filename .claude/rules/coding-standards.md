# Coding standards

## Naming

- Archivos `kebab-case`: `create-order.use-case.ts`, `order.orm-entity.ts`, `orders.controller.ts`.
- Clases `PascalCase` con sufijo de rol: `CreateOrderUseCase`, `OrderOrmEntity`, `TypeOrmOrderRepository`, `InMemoryOrderRepository`.
- Puertos: interfaz `OrderRepository` + token `ORDER_REPOSITORY` (symbol).
- Patterns de mensajes: `<recurso>.<acción>` (`orders.create`), definidos **solo** en `libs/contracts`.
- Enums de negocio con los valores exactos de la base: `BUY | SELL | CASH_IN | CASH_OUT`, `MARKET | LIMIT`, `NEW | FILLED | REJECTED | CANCELLED`, `ACCIONES | MONEDA`.

## Imports (TypeScript 6 + `isolatedModules` + `emitDecoratorMetadata`)

- Un tipo (interface/type) usado en la firma de un método o constructor **decorado** se importa con `import type { X }` (si no, error TS1272).
- Las **clases** que Nest inyecta (`ConfigService`, casos de uso, repos) se importan con `import` normal: `import type` borra la metadata y rompe la DI. Por eso **no** se activa `@typescript-eslint/consistent-type-imports` con autofix.

## DTOs

- Request DTOs en `libs/contracts` con `class-validator`; el BFF aplica `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`.
- Montos y precios en requests: `string` decimal (`"1500.50"`) **o** number; se normalizan a string antes del RPC. En responses: siempre `string`.
- Ninguna DTO de request tiene `userId`. El BFF lo agrega al payload RPC desde el JWT (`{ userId, ...dto }`).

## Decimales

- `decimal.js` en dominio. Prohibido `+`, `*`, `parseFloat` sobre dinero.
- TypeORM: `ColumnNumericTransformer` (`string` ⇄ `Decimal`).
- Redondeo: precios a 2 decimales (`NUMERIC(10,2)`), `ROUND_HALF_UP` solo al presentar; los porcentajes se devuelven con 2 decimales.
- Cantidades (`size`) son enteros (`INT`).

## Errores

| Código (contracts) | Origen | HTTP |
|---|---|---|
| `VALIDATION_ERROR` | DTO / invariante de input | 400 |
| `UNAUTHORIZED` | JWT inválido / usuario inexistente en `/auth/token` | 401 |
| `INSTRUMENT_NOT_FOUND`, `ORDER_NOT_FOUND`, `USER_NOT_FOUND` | core-api | 404 |
| `ORDER_NOT_CANCELLABLE` | core-api | 409 |
| `CORE_TIMEOUT` | BFF (timeout RPC) | 504 |
| `CORE_UNAVAILABLE` | BFF (conexión) | 503 |
| `NOT_FOUND` | BFF (ruta HTTP inexistente) | 404 |
| `INTERNAL_ERROR` | cualquiera | 500 |

- Una orden `REJECTED` **no** es error: 201 con `status: "REJECTED"` y `rejectionReason`.
- Una orden de otro usuario se trata como `ORDER_NOT_FOUND` (no se revela existencia).
- Respuesta de error HTTP: `{ statusCode, code, message, details?, traceId }`.

## Logs

- Logger de Nest con contexto; un `traceId` por request generado en el BFF y propagado en el payload RPC.
- Nunca loguear: `DATABASE_URL`, `JWT_SECRET`, tokens, headers `Authorization`.
- Loguear: pattern, userId, orderId, status resultante, duración.

## Tests

- Jest. Solo funcionales (caso de uso + fakes). Nombres en lenguaje de negocio: `should reject a BUY when available cash is insufficient`.
- Un archivo por caso de uso: `create-order.use-case.spec.ts` junto al caso de uso.
