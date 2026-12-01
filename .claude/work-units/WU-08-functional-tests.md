# WU-08 — Tests funcionales (cierre de cobertura)

| Estado | Depende de | Commit sugerido |
|---|---|---|
| done | WU-03, WU-04, WU-05 | `test(core-api): complete functional coverage for orders, portfolio and search` |

## Objetivo
Verificar que la lista mínima exigida está cubierta y que cada regla BR-xx tiene al menos un test. Los tests se escriben en cada WU; acá se cierran huecos.

## Criterios de aceptación — `CreateOrderUseCase` / `CancelOrderUseCase`
- [x] should fill a MARKET BUY at the last close when available cash is enough
- [x] should reject a BUY when available cash is insufficient
- [x] should reject a SELL when the user does not hold enough shares
- [x] should compute the maximum whole number of shares when the order is sent by amount
- [x] should reject an order by amount that is not enough for a single share
- [x] should create a LIMIT order as NEW at the requested price
- [x] should count NEW LIMIT BUY orders as reserved cash
- [x] should count NEW LIMIT SELL orders as reserved shares
- [x] should cancel a NEW order
- [x] should not cancel a FILLED order
- [x] should not cancel an order that belongs to another user
- [x] should fill a CASH_IN and increase available cash
- [x] should fill a CASH_OUT when cash is enough and reject it otherwise
- [x] should reject BUY/SELL on the MONEDA instrument (validation)
- [x] should reject a MARKET order on an instrument without market data
- [x] should never use floating point (e.g. 0.1 + 0.2 style prices compute exactly)

## Criterios de aceptación — portfolio y búsqueda
- [x] should compute available cash, total value and returns for the seed user (ejemplo de BR-06)
- [x] should use weighted average cost for total return
- [x] should exclude positions with zero or negative quantity
- [x] should search by ticker, by name and by both

## Archivos afectados
- `apps/core-api/src/**/*.spec.ts`, `apps/core-api/test/fakes/**`

## Fuera de alcance
- Integración/e2e contra base real.

## Checklist de verificación
- [x] `npm test -- --coverage` y reportar cobertura de `domain/` y `application/`

## Notas / resultado

### Plan (2026-12-01)

**Diagnóstico.** Los 20 criterios ya tienen test (los 16 de órdenes con el nombre exacto, escritos en WU-03/04/05) y cada BR-01..BR-12 aparece en al menos un spec. Cobertura de partida de `core-api` `domain/` + `application/`: 97.86 % statements, 93.71 % branches, 338 tests. Lo que falta son reglas sin test propio:

1. **BR-11, liberar la reserva al cancelar**: cancelar la LIMIT BUY NEW de LOMA (35 500) y que una BUY que antes daba `INSUFFICIENT_FUNDS` ahora quede FILLED. Mismo repo en memoria para los dos casos de uso.
2. **Costo promedio ponderado en el rendimiento total** (criterio de portfolio): la semilla tiene una sola compra por instrumento, así que se agrega un caso de portfolio con dos BUY a precios distintos y se verifica `averageCost` y `totalReturnPct`.
3. **A-22, monto que da más acciones de las que entran en `INT`** → `VALIDATION_ERROR` sin persistir (`order-policy.ts:64`).
4. **Holding de un instrumento que no está en el catálogo** → excluido con `UNKNOWN_INSTRUMENT` (`portfolio-valuation.ts:105`).
5. **Orden FILLED sin precio** → el `Ledger` falla fuerte en vez de calcular mal (`ledger.ts:38`).
6. **Falta el instrumento MONEDA** → `CASH_IN` falla sin persistir nada (`create-order.use-case.ts:80`).
7. **Listado de órdenes con un instrumento que ya no existe** → `instrument: null` (`list-orders.use-case.ts:47`).
8. Tabla de trazabilidad criterio → `spec:línea` en esta sección, y `npm test -- --coverage` con el reporte de `domain/` y `application/`.

**Archivos a tocar** (solo specs y fakes, según *Archivos afectados*):
- `apps/core-api/src/modules/orders/application/{create-order,cancel-order,list-orders}.use-case.spec.ts`
- `apps/core-api/src/modules/portfolio/application/get-portfolio.use-case.spec.ts`
- `apps/core-api/src/shared/domain/ledger/ledger.spec.ts`
- `apps/core-api/test/fakes/**` solo si algún fake no permite armar el caso.

**No se toca código de producción.** Si un test nuevo revela un bug, se frena y se consulta.

### Resultado de la implementación (2026-12-01)

Solo se tocaron specs; ningún fake ni código de producción. Ningún test nuevo encontró un bug.

**Trazabilidad criterio → test** (`C` = `orders/application/create-order.use-case.spec.ts`, `X` = `cancel-order.use-case.spec.ts`, `P` = `portfolio/application/get-portfolio.use-case.spec.ts`, `S` = `instruments/application/search-instruments.use-case.spec.ts`):

| Criterio | Test |
|---|---|
| fill a MARKET BUY at the last close | C:47 |
| reject a BUY when available cash is insufficient | C:73 |
| reject a SELL when the user does not hold enough shares | C:93 |
| maximum whole number of shares by amount | C:165 |
| amount not enough for a single share | C:184 |
| LIMIT order as NEW at the requested price | C:238 |
| NEW LIMIT BUY as reserved cash | C:259 |
| NEW LIMIT SELL as reserved shares | C:284 |
| cancel a NEW order | X:18 |
| not cancel a FILLED order | X:25 |
| not cancel another user's order | X:44 |
| CASH_IN increases available cash | C:330 |
| CASH_OUT filled or rejected | C:355 |
| BUY/SELL on MONEDA | C:381 |
| MARKET without market data | C:130 |
| never use floating point | C:444 (y `ledger.spec.ts`) |
| available cash, total value and returns for the seed user (BR-06) | P:43, P:52 |
| weighted average cost for total return | **P:214 (nuevo)** |
| exclude zero or negative quantity | P:79 (negativa), P:131 (cero) |
| search by ticker, by name and by both | S:35, S:39, S:48 |

**Tests nuevos (7):**
- C:308 BR-11, cancelar una LIMIT BUY libera la reserva: la misma BUY pasa de `INSUFFICIENT_FUNDS` a `FILLED`.
- C:219 A-22, una orden por monto cuya cantidad no entra en `INT` → `VALIDATION_ERROR`, no se persiste.
- C:426 falta el instrumento MONEDA → `CASH_IN` falla sin persistir.
- P:214 costo promedio ponderado con dos BUY a distinto precio y una SELL: avg 875, rendimiento 5.81 % (un promedio simple daría 8.92 %).
- P:239 holding sobre un instrumento fuera del catálogo → excluido como `UNKNOWN_INSTRUMENT`, el dinero pagado sigue descontado del cash.
- `ledger.spec.ts:164` orden FILLED sin precio → el `Ledger` falla en vez de calcular mal.
- `list-orders.use-case.spec.ts:32` orden cuyo instrumento ya no existe → se lista con `instrument: null`.

**Cobertura** de `apps/core-api/src/**/{domain,application}` (sin `index.ts`):

| | Antes | Después |
|---|---|---|
| Statements | 97.86 % | **99.19 %** |
| Branches | 93.71 % | **96.13 %** |
| Functions | 95.52 % | 95.52 % |
| Lines | 97.97 % | **99.42 %** |

Lo que queda sin cubrir es defensivo o sin lógica: `isInstrumentType` y `isCashSide` (guardas de tipo), `order.ts` (interfaz + constante), `portfolio-valuation.ts:61` (costo promedio 0, imposible porque los precios son > 0), `:113` (desempate de dos posiciones con el mismo ticker) y `ledger.ts:132` (una orden NEW LIMIT que no es BUY ni SELL).

**Verificación:** `npm run build` OK · `npm run lint` OK · `npm test` 32 suites / **345 tests** en verde.

### Cierre (2026-12-01)

- `npm run build`: OK · `npm run lint`: OK · `npm test`: 32 suites / 345 tests en verde.
- Golden rules contra `git diff`: solo cambian specs de core-api y docs de la WU; sin I/O, sin secretos ni connection string, sin `parseFloat`; dinero como string/`Decimal`; sin escrituras en Neon.
