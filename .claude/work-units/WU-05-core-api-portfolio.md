# WU-05 — core-api: portfolio

| Estado | Depende de | Commit sugerido |
|---|---|---|
| todo | WU-04 | `feat(core-api): add portfolio valuation` |

## Objetivo
Pattern `portfolio.get` que devuelve valor total, cash disponible/reservado y posiciones con rendimiento.

## Criterios de aceptación
- [ ] `GetPortfolioUseCase` reutiliza `Ledger` + `MarketPriceReader`
- [ ] Respuesta según RFC §6.1 (montos string, 2 decimales)
- [ ] Posiciones con cantidad ≤ 0 excluidas + warning (A-03, si se confirma Q-01)
- [ ] Instrumento sin precio: posición con `lastPrice: null`, `marketValue: null`, excluida del total (documentar)
- [ ] Usuario sin órdenes → cash 0, posiciones `[]`
- [ ] Tests funcionales reproduciendo el ejemplo del usuario 1 de `03-business-rules.md` (904 784.00 / 627 500.00)

## Archivos afectados
- `libs/contracts/src/portfolio/*`
- `apps/core-api/src/modules/portfolio/**`

## Fuera de alcance
- Cache de marketdata.

## Checklist de verificación
- [ ] `npm run build` / `lint` / `test`

## Notas / resultado
