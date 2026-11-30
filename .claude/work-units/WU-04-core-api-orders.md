# WU-04 — core-api: orders (crear, cancelar, listar)

| Estado | Depende de | Commit sugerido |
|---|---|---|
| todo | WU-02, WU-03 | `feat(core-api): add order placement, cancellation and ledger` |

## Objetivo
El corazón del challenge: crear órdenes con todas las reglas, de forma atómica por usuario, y cancelarlas.

## Criterios de aceptación
- [ ] `Ledger` de dominio puro (`shared/domain/ledger`): cash neto, reservado, disponible, cantidades, reservas de acciones, costo promedio (BR-01..04)
- [ ] `OrderPolicy` de dominio: resolución de precio (BR-07), cálculo por monto (BR-08), validación de saldo (BR-09) → `FILLED | NEW | REJECTED + reason`
- [ ] `CreateOrderUseCase`: valida input (BR-10), resuelve instrumento, abre transacción vía puerto `UnitOfWork`, lock de usuario, lee órdenes, aplica política, inserta
- [ ] `CancelOrderUseCase`: update condicional atómico; 404 ajena/inexistente, 409 no‑NEW (BR-11)
- [ ] `ListOrdersUseCase` (opcional, Q-11)
- [ ] Repositorio TypeORM con `SELECT ... FOR UPDATE` sobre `users` (ADR-006)
- [ ] Errores de dominio con `DomainError` (código propio mapeado a `libs/contracts` por `DomainErrorRpcFilter`, ADR-015)
- [ ] Tests funcionales del caso de uso con fakes (lista mínima de WU-08 para orders)

## Archivos afectados
- `libs/contracts/src/orders/*`
- `apps/core-api/src/shared/domain/{ledger,money}/**`
- `apps/core-api/src/modules/orders/{domain,application,infrastructure,interface}/**`
- `apps/core-api/test/fakes/in-memory-order.repository.ts`, `fake-unit-of-work.ts`

## Fuera de alcance
- Motor de matching. Idempotency keys (documentado como futuro).

## Checklist de verificación
- [ ] `npm run build` / `lint` / `test`
- [ ] Ningún `number` usado para dinero en `domain/` (revisión manual + grep de `parseFloat`)

## Notas / resultado
