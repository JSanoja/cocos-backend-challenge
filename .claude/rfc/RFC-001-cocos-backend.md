# RFC-001 — Backend de trading Cocos (BFF + core-api)

| Campo | Valor |
|---|---|
| Estado | **Aprobado** (2026-11-29 — Q-01..Q-11 aceptadas con la recomendación) |
| Fecha | 2026-11-29 |
| Alcance | Challenge completo (portfolio, búsqueda, órdenes, cancelación, cash in/out) |
| Anexos | [01-challenge-analysis](../discovery/01-challenge-analysis.md) · [02-domain-model](../discovery/02-domain-model.md) · [03-business-rules](../discovery/03-business-rules.md) · [04-ADRs](../discovery/04-architecture-decisions.md) · [05-assumptions](../discovery/05-assumptions.md) |

## 1. Resumen

API REST en NestJS que expone portfolio, búsqueda de activos y envío/cancelación de órdenes sobre la base PostgreSQL de Cocos (Neon). Un **BFF HTTP** autentica y valida; un **microservicio de dominio (`core-api`) sobre TCP** es dueño de la base y de las reglas. Saldos y posiciones se calculan siempre desde `orders` (event-sourcing implícito), sin tocar el esquema.

## 2. Objetivos

- G1. Cumplir el enunciado al 100%, con cada regla cubierta por un test funcional.
- G2. Consistencia: dos órdenes concurrentes del mismo usuario no gastan el mismo saldo.
- G3. Precisión: cero aritmética de punto flotante sobre dinero.
- G4. Separación BFF / dominio defendible, sin el anti‑patrón *shared database*.
- G5. Repo autoexplicativo: decisiones, supuestos y método de trabajo con IA documentados.

## 3. No objetivos

- Motor de matching (las LIMIT nunca pasan a `FILLED` solas).
- Simular mercado ni actualizar `marketdata`.
- Modificar el esquema de Neon (solo propuestas en `docs/proposed-indexes.sql`).
- Tests de integración/e2e contra base real.
- Auth productiva (password, refresh tokens, OAuth).

## 4. Arquitectura

```mermaid
flowchart LR
  P[Postman / cliente] -- HTTP + Bearer JWT --> B[apps/bff<br/>JWT · ValidationPipe · Swagger · RPC→HTTP]
  B -- TCP · @nestjs/microservices<br/>payload {userId, traceId, ...dto} --> C[apps/core-api<br/>casos de uso · Ledger · TypeORM]
  C -- TypeORM · pool chico · SSL --> D[(PostgreSQL Neon<br/>users · instruments · orders · marketdata)]
  B -. importa .-> K[libs/contracts]
  C -. importa .-> K
```

- **Un solo servicio de dominio** con módulos bien delimitados (ADR-002). Partirlo en `orders`/`portfolio`/`instruments` sobre la misma base sería un monolito distribuido: `orders` necesita el mismo cálculo de saldos que `portfolio`, en la misma transacción.
- **TCP** de Nest como transporte (ADR-003): request/response síncrono, cero infraestructura extra. Migrable a gRPC/RabbitMQ cambiando el `Transport` y no los contratos.

## 5. API HTTP (BFF)

| Método | Ruta | Auth | Pattern RPC | Respuesta |
|---|---|---|---|---|
| POST | `/auth/token` | pública | `users.findByIdentifier` | `{ accessToken, expiresIn }` |
| GET | `/portfolio` | JWT | `portfolio.get` | ver §6.1 |
| GET | `/instruments?q=&ticker=&name=&limit=&offset=` | JWT | `instruments.search` | `{ items[], total, limit, offset }` |
| POST | `/orders` | JWT | `orders.create` | 201 `{ order }` (incluye `REJECTED`) |
| PATCH | `/orders/:id/cancel` | JWT | `orders.cancel` | 200 `{ order }` |
| GET | `/orders?status=` | JWT | `orders.list` | `{ items[] }` (opcional) |
| GET | `/health` | pública | `health.ping` | `{ bff: up, coreApi: up/down, db: up/down }` |

### 5.1 Request de orden

```jsonc
// BUY/SELL
{ "instrumentId": 47, "side": "BUY", "type": "MARKET", "size": 10 }
{ "instrumentId": 47, "side": "BUY", "type": "MARKET", "amount": "10000" }
{ "instrumentId": 47, "side": "SELL", "type": "LIMIT", "size": 5, "price": "950.00" }
// Transferencias (instrumentId se ignora: se resuelve al instrumento MONEDA/ARS)
{ "side": "CASH_IN",  "amount": "50000" }
{ "side": "CASH_OUT", "amount": "1000" }
```

Reglas de forma (400): exactamente uno de `size`/`amount`; valores > 0; `size` entero; `LIMIT` exige `price`, `MARKET` lo prohíbe; `CASH_*` acepta solo monto entero en pesos (columna `size INT`).

### 5.2 `REJECTED` ≠ 4xx

| Situación | Resultado |
|---|---|
| Input mal formado / contradictorio | **400**, no se persiste nada |
| Instrumento inexistente | **404**, no se persiste |
| Input válido pero el mercado no lo acepta (fondos, acciones, monto < 1 acción, sin precio) | **201** con `status: REJECTED` + `rejectionReason`, **se persiste** (lo exige el enunciado) |

`rejectionReason` no se persiste: la tabla no tiene columna y no hacemos DDL (A-08).

## 6. Reglas de negocio (detalle y ejemplos en 03-business-rules)

- **Cash neto** = Σ CASH_IN − Σ CASH_OUT − Σ BUY·price + Σ SELL·price, solo `FILLED`.
- **Cash disponible** = cash neto − Σ (size·price) de `BUY LIMIT NEW` (reserva).
- **Acciones disponibles** = Σ BUY − Σ SELL `FILLED` − Σ `SELL LIMIT NEW` (reserva).
- **Rendimiento total %** por costo promedio ponderado: `(close − avgCost) / avgCost`.
- **Rendimiento diario %**: `(close − previousClose) / previousClose`.
- **Por monto**: `size = floor(amount / price)`; `price` = `close` (MARKET) o límite (LIMIT); `size = 0` → `REJECTED`.
- **Valor total de la cuenta** = cash neto + Σ (cantidad · close).

### 6.1 Respuesta de portfolio

```json
{
  "accountNumber": "10001",
  "totalAccountValue": "904784.00",
  "availableCash": "627500.00",
  "reservedCash": "125500.00",
  "positions": [
    { "instrumentId": 47, "ticker": "PAMP", "name": "Pampa Holding S.A.", "quantity": 40,
      "lastPrice": "925.85", "marketValue": "37034.00", "averageCost": "930.00",
      "totalReturnPct": "-0.45", "dailyReturnPct": "0.44" }
  ]
}
```

## 7. Datos y persistencia

- TypeORM con `synchronize: false`, `migrationsRun: false`, `url: DATABASE_URL`, `ssl: { rejectUnauthorized: false }` en el driver + `sslmode=require` en la URL (ADR-005), `extra.max = 5`, `connectionTimeoutMillis`, reintentos en el arranque por cold start de Neon.
- Entidades mapean columnas reales en minúscula (`instrumentid`, `userid`, `accountnumber`, `previousclose`, `date`). **Se verifica contra Neon en WU-02** con una consulta de solo lectura a `information_schema.columns`.
- **Concurrencia**: `orders.create` corre en una transacción `READ COMMITTED` que primero hace `SELECT id FROM users WHERE id = $1 FOR UPDATE`. Las órdenes del mismo usuario se serializan; distintos usuarios no se bloquean (ADR-006).
- **Cancelación** atómica: `UPDATE orders SET status='CANCELLED' WHERE id=$1 AND userid=$2 AND status='NEW' RETURNING *`; 0 filas → distinguir 404 vs 409.

## 8. Seguridad

- JWT HS256 (`JWT_SECRET`, `JWT_EXPIRES_IN`), guard global, `@Public()` en `/auth/token` y `/health`.
- `userId` siempre desde `sub`. `/auth/token` sin password es **atajo de demo** (ADR-007); en producción: IdP (OIDC) o password + hash + rate limit.
- Config validada con Zod al arrancar (ADR-013); `skipProcessEnv: true` → cada app solo ve sus variables declaradas; `DATABASE_URL` solo la declara core-api.

## 9. Testing

Tests funcionales Jest de casos de uso con repositorios en memoria que implementan los mismos puertos. Lista mínima en [WU-08](../work-units/WU-08-functional-tests.md). Sin base real.

## 10. Alternativas descartadas (resumen; detalle en ADRs)

| Alternativa | Por qué no |
|---|---|
| Monolito NestJS único | Requisito explícito de separar BFF/dominio |
| Varios microservicios de dominio | Comparten base y transacción → monolito distribuido |
| RabbitMQ/Kafka | Infra extra sin necesidad async; el flujo es request/response |
| Prisma | Pedido TypeORM; Prisma introspect funcionaría igual |
| Tabla `positions` materializada | Requiere DDL; propuesta a futuro |
| `SERIALIZABLE` sin lock | Reintentos por conflictos; el lock por usuario es más simple de razonar |

## 11. Riesgos

| Riesgo | Mitigación |
|---|---|
| Esquema real ≠ `database.sql` | WU-02 inspecciona antes de mapear entidades |
| Datos semilla inconsistentes (posición negativa en BMA) | Decisión explícita (Q-01); el cálculo no asume consistencia |
| Cold start / límite de conexiones de Neon | Pool chico, timeout, retry en arranque, `/health` |
| Pooler de Neon (PgBouncer modo transacción) | Transacción explícita para el lock; sin prepared statements con nombre |
| `createOrder` no idempotente ante timeout BFF→core | Documentado; futuro: `Idempotency-Key` |
| Recalcular saldos desde todas las órdenes es O(n) | Aceptable para el challenge; índices propuestos y snapshot a futuro |

## 12. Plan de ejecución

| WU | Título | Depende de |
|---|---|---|
| WU-00 | Discovery + RFC (este doc) | — |
| WU-01 | Monorepo setup | WU-00 |
| WU-02 | TypeORM + Neon + inspección de esquema | WU-01 |
| WU-03 | core-api: instruments | WU-02 |
| WU-04 | core-api: orders | WU-02 |
| WU-05 | core-api: portfolio | WU-04 (Ledger) |
| WU-06 | BFF: auth JWT | WU-01 |
| WU-07 | BFF: endpoints | WU-03..06 |
| WU-08 | Tests funcionales (completar cobertura) | WU-03..05 |
| WU-09 | Postman + Swagger | WU-07 |
| WU-10 | README, DEFENSA, revisión crítica | todas |

Los tests de cada caso de uso se escriben **dentro** de su WU (regla 6); WU-08 cierra huecos y verifica la lista mínima.

## 13. Preguntas abiertas

Resueltas: ver [01-challenge-analysis](../discovery/01-challenge-analysis.md#preguntas-para-aprobar) y [05-assumptions](../discovery/05-assumptions.md). Pendiente menor: ADR-012 (referencias Tech Vision).
