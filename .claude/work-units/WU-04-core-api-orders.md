# WU-04 — core-api: orders (crear, cancelar, listar)

| Estado | Depende de | Commit sugerido |
|---|---|---|
| done | WU-02, WU-03 | `feat(core-api): add order placement, cancellation and ledger` |

## Objetivo
El corazón del challenge: crear órdenes con todas las reglas, de forma atómica por usuario, y cancelarlas.

## Criterios de aceptación
- [x] `Ledger` de dominio puro (`shared/domain/ledger`): cash neto, reservado, disponible, cantidades, reservas de acciones, costo promedio (BR-01..04)
- [x] `OrderPolicy` de dominio: resolución de precio (BR-07), cálculo por monto (BR-08), validación de saldo (BR-09) → `FILLED | NEW | REJECTED + reason`
- [x] `CreateOrderUseCase`: valida input (BR-10), resuelve instrumento, abre transacción vía puerto `UnitOfWork`, lock de usuario, lee órdenes, aplica política, inserta
- [x] `CancelOrderUseCase`: update condicional atómico; 404 ajena/inexistente, 409 no‑NEW (BR-11)
- [x] `ListOrdersUseCase` (opcional, Q-11)
- [x] Repositorio TypeORM con `SELECT ... FOR UPDATE` sobre `users` (ADR-006)
- [x] Errores de dominio con `DomainError` (código propio mapeado a `libs/contracts` por `DomainErrorRpcFilter`, ADR-015)
- [x] Tests funcionales del caso de uso con fakes (lista mínima de WU-08 para orders)

## Archivos afectados
- `libs/contracts/src/orders/*`
- `apps/core-api/src/shared/domain/{ledger,money}/**`
- `apps/core-api/src/modules/orders/{domain,application,infrastructure,interface}/**`
- `apps/core-api/test/fakes/in-memory-order.repository.ts`, `fake-unit-of-work.ts`

## Fuera de alcance
- Motor de matching. Idempotency keys (documentado como futuro).

## Checklist de verificación
- [x] `npm run build` / `lint` / `test`
- [x] Ningún `number` usado para dinero en `domain/` (revisión manual + grep de `parseFloat`)

## Notas / resultado

### Plan (2026-11-30)
1. **Vocabulario y Ledger** (`shared/domain`, puro):
   - `shared/domain/order-vocabulary.ts`: `OrderSide`, `OrderType`, `OrderStatus` con los valores exactos de la base.
   - `shared/domain/ledger/`: `Ledger.from(orders)` con `LedgerOrder { instrumentId, side, type, status, size, price, datetime, id }` → `netCash`, `reservedCash`, `availableCash`, y por instrumento `quantity`, `reservedShares`, `availableShares`, `averageCost` (BR-01..04; orden cronológico `datetime, id` para el costo promedio; reset del promedio si la cantidad llega a ≤ 0).
   - Spec con los números reales del usuario 1: cash neto 753 000, reservado 125 500, disponible 627 500, PAMP 40 @ 930, METR 500 @ 250, BMA −10.
2. **Dominio de orders** (`modules/orders/domain`):
   - `OrderRequest.create(input)` (BR-10 → `VALIDATION_ERROR`): side/type válidos; BUY/SELL exigen `instrumentId` y exactamente uno de `size`/`amount`; LIMIT exige `price` y MARKET lo prohíbe; `size` entero > 0; `amount`/`price` decimales > 0 con ≤ 2 decimales; `price` ≤ 99 999 999.99; `size`/`amount` ≤ 2 147 483 647 (`INT`). CASH_*: solo `amount` entero, `type` ausente o MARKET, `instrumentId` se ignora (RFC §5.1).
   - `OrderPolicy.decide(request, instrument, marketPrice, ledger)` → `{ status, size, price, rejectionReason? }`: precio (BR-07) → cantidad por monto (BR-08) → saldo (BR-09). `RejectionReason`: `NO_MARKET_PRICE`, `AMOUNT_TOO_LOW`, `INSUFFICIENT_FUNDS`, `INSUFFICIENT_SHARES`.
   - `Order` (entidad) + `CANCELLABLE_STATUSES = ['NEW']`.
3. **Aplicación**:
   - Puertos: `OrderRepository` (`findByUser`, `insert`, `cancelIfNew(orderId, userId)`, `findByIdForUser`, `listByUser(status?)`), `UnitOfWork.run(work)` que entrega `{ orders, users: UserLock }` ligados a la transacción, `Clock` (`shared/application`).
   - `CreateOrderUseCase`: valida → resuelve instrumento (`findCashInstrument` para CASH_*, `findById` → `INSTRUMENT_NOT_FOUND`; BUY/SELL sobre MONEDA → `VALIDATION_ERROR`) → precio (`MarketPriceReader`, solo MARKET) → **dentro de la transacción**: lock del usuario (`USER_NOT_FOUND` si no existe) → lee órdenes → `Ledger` → `OrderPolicy` → insert. Devuelve la orden + `rejectionReason`.
   - `CancelOrderUseCase` (BR-11): `cancelIfNew` atómico; si no actualizó, `findByIdForUser`: no existe o es ajena → `ORDER_NOT_FOUND`; existe → `ORDER_NOT_CANCELLABLE` con el estado actual.
   - `ListOrdersUseCase` (Q-11): órdenes del usuario, más nuevas primero, filtro `status` opcional.
4. **Infraestructura**:
   - `TypeOrmUnitOfWork`: `dataSource.transaction('READ COMMITTED', …)`; el lock es `SELECT id FROM users WHERE id = $1 FOR UPDATE` con `manager.query` (SQL parametrizado). Así no se importa `UserOrmEntity` de otro módulo (architecture.md) y el lock vive dentro de la transacción, como pide el endpoint pooled (ADR-005).
   - `TypeOrmOrderRepository`: `cancelIfNew` = `UPDATE … SET status = 'CANCELLED' WHERE id AND userid AND status = 'NEW' RETURNING *`; `list` con join a `instruments` para el ticker. Mapper ORM ↔ dominio que restringe los enums.
   - `SystemClock`.
5. **Interfaz y contratos**:
   - `libs/contracts/src/orders/`: `CreateOrderRequest` (montos como `string | number`, normalizados a string), `CancelOrderRpc { userId, traceId, orderId }`, `ListOrdersRequest { status? }`, `OrderDto` (`price` string|null, `datetime` ISO, `ticker`, `rejectionReason?`).
   - `OrdersController` (`orders.create` / `orders.cancel` / `orders.list`) + presenter. Log por orden: `pattern userId orderId status` (sin montos de request).
   - `OrdersModule` importa `InstrumentsModule` (solo sus puertos).
6. **Tests funcionales** (`create-order` / `cancel-order` / `list-orders` `.use-case.spec.ts` + fakes):
   - Toda la lista de WU-08 para orders.
   - Más: concurrencia con un fake de lock que serializa por usuario (dos BUY simultáneos que juntos superan el cash → uno `FILLED` y uno `REJECTED`; falla si el caso de uso lee las órdenes antes de tomar el lock), usuario inexistente, instrumento inexistente, órdenes por monto con decimales exactos.
   - Specs de `Ledger`, `OrderPolicy` y `OrderRequest` con los ejemplos de `03-business-rules.md`.
   - `jest.config.ts` con `TZ=UTC` (follow-up de ADR-014).
7. **Verificar**: `build` / `lint` / `test` + grep de `parseFloat`/`Number(` en `domain/` + prueba contra Neon (ver pregunta 1).

### Archivos a tocar
- `libs/contracts/src/orders/{create-order.request.ts, cancel-order.rpc.ts, list-orders.request.ts, order.response.ts, index.ts}` (+ spec), `libs/contracts/src/index.ts`
- `apps/core-api/src/shared/domain/{order-vocabulary.ts, ledger/ledger.ts (+ spec)}`
- `apps/core-api/src/shared/application/clock.ts`, `apps/core-api/src/shared/infrastructure/system-clock.ts`
- `apps/core-api/src/modules/orders/domain/{order.ts, order-request.ts, order-policy.ts, rejection-reason.ts}` (+ specs)
- `apps/core-api/src/modules/orders/application/{order.repository.ts, unit-of-work.ts, create-order.use-case.ts, cancel-order.use-case.ts, list-orders.use-case.ts}` (+ specs)
- `apps/core-api/src/modules/orders/infrastructure/{typeorm-order.repository.ts, typeorm-unit-of-work.ts, order.mapper.ts}`
- `apps/core-api/src/modules/orders/interface/{orders.controller.ts, order.presenter.ts}` (+ spec), `orders.module.ts`, `apps/core-api/src/app.module.ts`
- `apps/core-api/test/fakes/{in-memory-order.repository.ts, fake-unit-of-work.ts, fixed-clock.ts}`, `apps/core-api/test/builders/order.builder.ts`, `apps/core-api/test/fixtures/orders.ts` (11 órdenes reales del usuario 1)
- `jest.config.ts` (TZ)
- `.claude/discovery/{04-architecture-decisions.md, 05-assumptions.md}`

### Resultado de la implementación (2026-11-30)

**Decisiones humanas**:
1. Prueba con escrituras en Neon **siempre con juan@test.com (id 4)**.
2. Sin `Money` (ADR-016).
3. CASH_* según RFC (A-24).
4. A-21..A-23 confirmados.

**Desvíos respecto del plan**
- `instruments/application/index.ts` como API pública del módulo; orders importa solo de ahí (regla agregada a `architecture.md`). Se agregó `InstrumentRepository.findByIds` (para el ticker en `orders.list`).
- `cancelIfNew` hace `UPDATE` condicional + relectura por `affected` en lugar de `RETURNING *` (el resultado crudo de `RETURNING` no pasa por los transformers de TypeORM). Sigue siendo atómico: la relectura solo arma la respuesta.
- `orders.cancel` responde `ticker: null` (no hace falta para confirmar; `orders.list` lo trae).
- `jest.config.ts` fija `TZ=UTC` (follow-up de ADR-014).
- Cantidades (`size`) y el monto de CASH_* (entero, va a `orders.size INT`) son `number`; todo lo que es precio o saldo es `Decimal`.

**Verificación**
| Check | Resultado |
|---|---|
| `npm run build` | ✅ core-api y bff |
| `npm run lint` | ✅ 0 problemas |
| `npm test` | ✅ 20 suites, **151 tests** (antes 75). Orders: `create` 21 funcionales, `cancel` 6, `list` 4, `Ledger` 11, `OrderRequest` 21, presenter 2, contrato 9 |
| Lista mínima de WU-08 (orders) | ✅ los 16 casos con el nombre exacto, más concurrencia, usuario/instrumento inexistente y LIMIT por monto |
| Mutación: leer órdenes antes del lock | ✅ falla `should not let two simultaneous orders of the same user spend the same cash (ADR-006)`; archivo restaurado (`cmp` idéntico) |
| `grep parseFloat/Number(` en `domain/` | ✅ sin dinero en `number` (solo `size` entero y CASH entero → `INT`) |
| Prueba en Neon, usuario 4 (escritura autorizada) | ✅ ver abajo |

Prueba `orders.*` en Neon (core-api real, TCP):
```
1 CASH_IN 10000                     #12 FILLED price=1.00
2 LIMIT BUY PAMP 5 @ 900            #13 NEW
3 cancel #13                        #13 CANCELLED
4 cancel #13 again                  ORDER_NOT_CANCELLABLE {status: CANCELLED}
5 MARKET BUY METR 10                #14 FILLED price=229.50
6 MARKET BUY PAMP 100               #15 REJECTED INSUFFICIENT_FUNDS
7 MARKET BUY PGR 1                  #16 REJECTED NO_MARKET_PRICE price=null
8 2× BUY METR 18 en paralelo        #17 FILLED · #18 REJECTED INSUFFICIENT_FUNDS   (lock serializó)
sin escritura: orden ajena → ORDER_NOT_FOUND · BUY ARS → VALIDATION_ERROR · instrumento 9999 → INSTRUMENT_NOT_FOUND ·
               usuario 999 → USER_NOT_FOUND · size+amount → VALIDATION_ERROR
orders.list usuario 4 → #18..#12, más nuevas primero, datetime UTC igual al de creación
```
**Filas que quedaron en Neon** (permanentes, solo usuario 4): órdenes **#12 a #18** (7 inserts) y #13 actualizada a `CANCELLED`. Saldo del usuario 4: cash neto 3 574 (10 000 − 2 295 − 4 131), METR 28.

**Follow-ups**
- Interceptor de logging por RPC con duración (WU-07); hoy se loguean resultado de órdenes y errores.
- `POST /orders`, `PATCH /orders/:id/cancel`, `GET /orders` en el BFF (WU-07).
- `Ledger` listo para portfolio (WU-05): exponer un puerto de lectura de órdenes por usuario desde `orders/application/index.ts`.
- Idempotency keys para reintentos del cliente (fuera de alcance, documentar en README).

### Cierre (2026-11-30)
- Re-verificación: `build` ✅ · `lint` ✅ 0 problemas · `test` ✅ 20 suites / 151 tests.
- Golden rules sobre los 43 archivos nuevos/modificados de `apps`, `libs`, `scripts`:
  - Sin DDL: los hits de `CREATE` son `PATTERNS.ORDERS.CREATE`.
  - Escrituras: solo las que generan los endpoints, `insert` de la orden y `UPDATE … SET status='CANCELLED'` (regla 9).
  - Sin `synchronize: true` ni `parseFloat`; sin connection string.
  - `userId` solo llega por `AuthenticatedRpcMeta`: ningún DTO de request lo declara y los specs verifican que se rechaza en el body/query.
  - `apps/bff` sin cambios.
- Estado → `done`.
