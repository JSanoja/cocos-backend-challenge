# WU-05 — core-api: portfolio

| Estado | Depende de | Commit sugerido |
|---|---|---|
| done | WU-04 | `feat(core-api): add portfolio valuation` |

## Objetivo
Pattern `portfolio.get` que devuelve valor total, cash disponible/reservado y posiciones con rendimiento.

## Criterios de aceptación
- [x] `GetPortfolioUseCase` reutiliza `Ledger` + `MarketPriceReader`
- [x] Respuesta según RFC §6.1 (montos string, 2 decimales)
- [x] Posiciones con cantidad ≤ 0 excluidas + warning (A-03, si se confirma Q-01) — warning solo para < 0; 0 es posición cerrada (A-03 actualizado)
- [x] Instrumento sin precio: posición con `lastPrice: null`, `marketValue: null`, excluida del total (documentar)
- [x] Usuario sin órdenes → cash 0, posiciones `[]`
- [x] Tests funcionales reproduciendo el ejemplo del usuario 1 de `03-business-rules.md` (904 784.00 / 627 500.00)

## Archivos afectados
- `libs/contracts/src/portfolio/*`
- `apps/core-api/src/modules/portfolio/**`

## Fuera de alcance
- Cache de marketdata.

## Checklist de verificación
- [x] `npm run build` / `lint` / `test`

## Notas / resultado

### Plan (2026-11-30)

1. **Contrato** `libs/contracts/src/portfolio/`: `GetPortfolioRpc` (`AuthenticatedRpcMeta`, sin campos de request) y `PortfolioResponse` / `PositionDto` según RFC §6.1, con montos como string de 2 decimales.
2. **Puerto de usuarios (mínimo)**: `modules/users/application/{user.repository.ts,index.ts}` con `findById` → `{ id, email, accountNumber }`, `TypeOrmUserRepository` y `users.module.ts`. WU-06 le suma `findByIdentifier`. Toca archivos fuera de *Archivos afectados*: la `accountNumber` del RFC §6.1 lo requiere.
3. **API pública de orders**: `orders/application/index.ts` exporta `ORDER_REPOSITORY` / `OrderRepository` (solo `findByUser`) y `OrdersModule` exporta el provider (follow-up de WU-04).
4. **Dominio puro** `portfolio/domain/portfolio-valuation.ts`: `valuePortfolio(ledger, instruments, prices)` →
   - posiciones con `quantity > 0`: `marketValue = qty·close`, `totalReturnPct = (close−avg)/avg·100`, `dailyReturnPct` reutiliza `MarketPrice.dailyReturnPct()`;
   - `quantity ≤ 0` → afuera del listado y del total, se devuelven como `excluded` para el warning (A-03);
   - sin precio → `lastPrice/marketValue/totalReturnPct/dailyReturnPct = null`, afuera del total (A-25 nuevo);
   - `totalAccountValue = netCash + Σ marketValue` (BR-06), `availableCash = netCash − reservedCash` (BR-02);
   - orden de posiciones: por ticker ascendente.
5. **Caso de uso** `GetPortfolioUseCase`: usuario (`USER_NOT_FOUND` si no existe), `findByUser` → `Ledger.from`, `findByIds` + `getLatest` en **una** lectura cada uno (solo los ids con qty > 0), `Logger.warn` por cada posición excluida.
6. **Interface**: `PortfolioController` `@MessagePattern(portfolio.get)` + `portfolio.presenter.ts` (`toFixed2`) y log `portfolio.get traceId userId positions duración`.
7. **Tests funcionales** `get-portfolio.use-case.spec.ts` con fakes y seed: usuario 1 (904 784.00 / 627 500.00 / 125 500.00, PAMP y METR de BR-05, BMA −10 excluido con warning), usuario sin órdenes (cash 0, `[]`), instrumento sin precio (PGR), usuario inexistente, cancelada/rechazada no cuentan, posición vendida a 0 desaparece. Fake `InMemoryUserRepository`.
8. **Verificación**: build/lint/test + smoke en Neon de **solo lectura** por TCP (usuario 1 → números de BR-06; usuario 4 → coherente con WU-04: cash 3 574, 28 METR).

**Archivos**
- `libs/contracts/src/portfolio/{get-portfolio.rpc.ts,portfolio.response.ts,index.ts}`, `libs/contracts/src/index.ts`
- `apps/core-api/src/modules/portfolio/{portfolio.module.ts,domain/*,application/*,interface/*}`
- `apps/core-api/src/modules/users/{users.module.ts,application/*,infrastructure/typeorm-user.repository.ts}`
- `apps/core-api/src/modules/orders/{application/index.ts,orders.module.ts}`
- `apps/core-api/src/app.module.ts`
- `apps/core-api/test/fakes/in-memory-user.repository.ts`, `test/fixtures/users.ts`
- `.claude/discovery/05-assumptions.md` (A-25 sin precio, A-26 orden por ticker)

### Resultado de la implementación (2026-11-30)

- **Contrato**: `GetPortfolioRpc = AuthenticatedRpcMeta` y `PortfolioResponse`/`PositionDto` (RFC §6.1; `accountNumber` es `string | null` porque la columna es nullable).
- **users**: `UserRepository.findById` + `TypeOrmUserRepository` + `UsersModule` (exporta solo `USER_REPOSITORY`); API pública en `users/application/index.ts`.
- **orders**: `orders/application/index.ts` exporta `ORDER_REPOSITORY` y el tipo estrecho `UserOrdersReader = Pick<OrderRepository, 'findByUser'>`; `OrdersModule` exporta el provider.
- **portfolio**: dominio puro `valuePortfolio` + `openInstrumentIds` (tipos estructurales `PositionInstrument`/`PositionPrice`, sin importar el dominio de instruments); `GetPortfolioUseCase` (usuario → Ledger → `findByIds` + `getLatest` en paralelo, una consulta cada uno); el controller loguea un `warn` por posición excluida (con `traceId`) y `positions` + `durationMs`.
- **Desvío menor de A-03**: cantidad 0 se excluye en silencio (posición cerrada); solo < 0 se reporta en `excluded` y se loguea. A-03 actualizado; A-25 y A-26 nuevos.

**Verificación**
- `npm run build` ✅ · `npm run lint` ✅ (0 problemas) · `npm test` ✅ 21 suites / 161 tests (10 nuevos en `get-portfolio.use-case.spec.ts`).
- Smoke Neon **solo lectura** (TCP, `portfolio.get`):
  - Usuario 1 → `904784.00` / `627500.00` / `125500.00`; METR 500 (114 750.00, −8.20 %, −1.08 %), PAMP 40 (37 034.00, −0.45 %, 0.44 %); warning `instrumentId=31 quantity=-10 excluded=NEGATIVE_QUANTITY`.
  - Usuarios 2 y 3 → todo `0.00`, `positions: []`.
  - Usuario 4 → `10000.00` total, `3574.00` disponible, METR 28 @ 229.50 (coherente con WU-04).
  - Usuario 99 → `USER_NOT_FOUND`.

### Cierre (2026-11-30)

- `npm run build` ✅ (core-api + bff) · `npm run lint` ✅ 0 problemas · `npm test` ✅ 21 suites / 161 tests.
- Golden rules sobre 20 archivos de código: sin DDL ni escrituras (portfolio es solo lectura), sin `synchronize`, sin `parseFloat`/`Number()` sobre dinero, sin secretos, `apps/bff` sin cambios, `GetPortfolioRpc` no declara campos propios (el `userId` llega solo por `AuthenticatedRpcMeta`).
- Smoke Neon solo lectura OK (ver arriba). No se escribió nada en la base.

**Follow-ups**
- WU-06: `users.findByIdentifier` sobre el `UsersModule` / `UserRepository` creados acá.
- WU-07: `GET /portfolio` en el BFF + interceptor de logging con duración (hoy la duración la loguea el controller de portfolio).
- Futuro: exponer `availableQuantity` por posición si el front lo necesita (A-26).
