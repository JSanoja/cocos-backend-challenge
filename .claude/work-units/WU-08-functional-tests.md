# WU-08 — Tests funcionales (cierre de cobertura)

| Estado | Depende de | Commit sugerido |
|---|---|---|
| todo | WU-03, WU-04, WU-05 | `test(core-api): complete functional coverage for orders, portfolio and search` |

## Objetivo
Verificar que la lista mínima exigida está cubierta y que cada regla BR-xx tiene al menos un test. Los tests se escriben en cada WU; acá se cierran huecos.

## Criterios de aceptación — `CreateOrderUseCase` / `CancelOrderUseCase`
- [ ] should fill a MARKET BUY at the last close when available cash is enough
- [ ] should reject a BUY when available cash is insufficient
- [ ] should reject a SELL when the user does not hold enough shares
- [ ] should compute the maximum whole number of shares when the order is sent by amount
- [ ] should reject an order by amount that is not enough for a single share
- [ ] should create a LIMIT order as NEW at the requested price
- [ ] should count NEW LIMIT BUY orders as reserved cash
- [ ] should count NEW LIMIT SELL orders as reserved shares
- [ ] should cancel a NEW order
- [ ] should not cancel a FILLED order
- [ ] should not cancel an order that belongs to another user
- [ ] should fill a CASH_IN and increase available cash
- [ ] should fill a CASH_OUT when cash is enough and reject it otherwise
- [ ] should reject BUY/SELL on the MONEDA instrument (validation)
- [ ] should reject a MARKET order on an instrument without market data
- [ ] should never use floating point (e.g. 0.1 + 0.2 style prices compute exactly)

## Criterios de aceptación — portfolio y búsqueda
- [ ] should compute available cash, total value and returns for the seed user (ejemplo de BR-06)
- [ ] should use weighted average cost for total return
- [ ] should exclude positions with zero or negative quantity
- [ ] should search by ticker, by name and by both

## Archivos afectados
- `apps/core-api/src/**/*.spec.ts`, `apps/core-api/test/fakes/**`

## Fuera de alcance
- Integración/e2e contra base real.

## Checklist de verificación
- [ ] `npm test -- --coverage` y reportar cobertura de `domain/` y `application/`

## Notas / resultado
