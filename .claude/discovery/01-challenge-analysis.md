# 01 — Análisis del enunciado

Fuentes: [challenge.md](../../challenge.md), [docs/reference/database.sql](../../docs/reference/database.sql) (repo público `cocoscap/cocos-challenge`). El esquema real de Neon se inspeccionó en WU-02 (2026-11-30): ver [Esquema real vs database.sql](#esquema-real-vs-databasesql).

## Requisitos explícitos

| # | Requisito | Fuente |
|---|---|---|
| R-01 | Portfolio: valor total, pesos disponibles, activos con cantidad, valor $ y rendimiento total % | Resumen |
| R-02 | Búsqueda de activos por ticker y/o nombre | Resumen |
| R-03 | Enviar orden BUY/SELL, MARKET (sin precio) y LIMIT (con precio), persistida en `orders` | Resumen |
| R-04 | Cantidad exacta o monto en pesos → máximo entero de acciones | Consideraciones |
| R-05 | MARKET → `FILLED` inmediato, al `close` | Consideraciones |
| R-06 | LIMIT → `NEW` | Consideraciones |
| R-07 | Solo `NEW` se puede cancelar → `CANCELLED` | Consideraciones |
| R-08 | Monto > disponible → `REJECTED` y se guarda (BUY: pesos; SELL: acciones) | Consideraciones |
| R-09 | `CASH_IN` / `CASH_OUT` modeladas como órdenes | Consideraciones |
| R-10 | Tenencia y pesos desde `orders` usando `size` | Consideraciones |
| R-11 | ARS = instrumento tipo `MONEDA` | Consideraciones |
| R-12 | Retorno diario con `close` y `previousClose` | Consideraciones |
| R-13 | Valor, rendimiento y cantidad desde órdenes `FILLED` | Consideraciones |
| R-14 | Precios en pesos | Consideraciones |
| R-15 | Node.js; framework libre; test funcional del envío de órdenes | Técnicas |
| R-16 | Documentar supuestos y decisiones | Técnicas |
| R-17 | (Opcional) colección Postman | Nice to have |

## Requisitos implícitos

- I-01: Un usuario no puede operar la cuenta de otro (sin auth no hay forma de garantizarlo → agregamos JWT como extra).
- I-02: Las órdenes `NEW` comprometen saldo (si no, un usuario puede dejar N LIMIT BUY por más de lo que tiene).
- I-03: Concurrencia: el chequeo de saldo y el insert deben ser atómicos por usuario.
- I-04: No operar el instrumento `MONEDA` con BUY/SELL; no hacer CASH_* sobre acciones.
- I-05: El `datetime` de la orden lo pone el servidor.
- I-06: Una orden `CANCELLED`/`REJECTED`/`NEW` no afecta posiciones.

## Hallazgos en `database.sql` (confirmados contra Neon en WU-02)

| # | Hallazgo | Impacto |
|---|---|---|
| H-01 | Identificadores sin comillas → Postgres los guarda en **minúscula**: `instrumentid`, `userid`, `accountnumber`, `previousclose` | `@Column({ name: 'instrumentid' })` etc. |
| H-02 | `marketdata` tiene columna **`date` (DATE)**, el enunciado dice `datetime` | Contradicción menor enunciado vs. SQL; se mapea lo real |
| H-03 | No hay PK compuesta ni unique en `marketdata (instrumentid, date)`; hay 2 días (2023-07-13 y 2023-07-14) | "Último precio" = fila con `date` máxima por instrumento |
| H-04 | Instrumentos **3 (PGR), 10 (IRCP) y 66 (ARS)** no tienen marketdata | MARKET sobre PGR/IRCP → sin precio (Q-04) |
| H-05 | Instrumentos 12 y 53 tienen `open/high/low` NULL pero `close` válido | Solo usamos `close`/`previousclose` |
| H-06 | Usuario 1, BMA (31): BUY 20 FILLED, SELL 30 FILLED → **posición −10** | Datos semilla inconsistentes (Q-01) |
| H-07 | Semilla tiene una `LIMIT` en `FILLED` (BMA 20 @1540) | Existe ejecución de LIMIT fuera de nuestro sistema; la respetamos |
| H-08 | Precios de MARKET en semilla ≠ `close` actual (son históricos) | Correcto: el costo usa `orders.price`, no marketdata |
| H-09 | `orders.size INT` y CASH usa `price = 1` | Cash in/out solo en pesos enteros (A-06) |
| H-10 | `price NUMERIC(10,2)` → máx 99 999 999.99, 2 decimales | Validación de `price` y del producto (A-07) |
| H-11 | `orders` no tiene columna de motivo de rechazo | `rejectionReason` solo en respuesta (A-08) |
| H-12 | Sin índices más allá de PKs | Propuesta en `docs/proposed-indexes.sql` (ADR-008) |
| H-13 | `datetime TIMESTAMP` sin zona | Se guarda en UTC (A-10) |

## Esquema real vs database.sql

Inspección de solo lectura del 2026-11-30 con `npm run db:inspect` ([scripts/inspect-schema.ts](../../scripts/inspect-schema.ts)): transacción `READ ONLY` + `ROLLBACK`, sin URL ni emails en la salida. **Resultado: el esquema y los datos de Neon coinciden con `database.sql`.**

| Aspecto | Neon (real) | ¿Igual a `database.sql`? |
|---|---|---|
| Tablas en `public` | `users`, `instruments`, `orders`, `marketdata` (ninguna más) | ✅ |
| Nombres de columna | en minúscula: `accountnumber`, `instrumentid`, `userid`, `previousclose` (H-01, A-16) | ✅ |
| Tipos | `integer`, `varchar(10/20/255)`, `numeric(10,2)`, `date` (`marketdata.date`), `timestamp without time zone` (`orders.datetime`) | ✅ |
| Nullability | todas las columnas no-PK son nullable, sin defaults salvo los `serial` | ✅ |
| Constraints | 4 PK + FK `orders.userid`, `orders.instrumentid`, `marketdata.instrumentid`; sin `UNIQUE`, sin `CHECK` | ✅ |
| Índices | solo los `*_pkey` (H-12) | ✅ |
| Conteos | users 4 · instruments 66 (65 `ACCIONES`, 1 `MONEDA`) · orders 11 · marketdata 126 | ✅ |
| Valores de enums | `orders.side` BUY/SELL/CASH_IN/CASH_OUT · `type` MARKET/LIMIT · `status` NEW/FILLED/REJECTED/CANCELLED · `instruments.type` ACCIONES/MONEDA | ✅ |
| marketdata | 63 filas el 2023-07-13 y 63 el 2023-07-14, sin duplicados por `(instrumentid, date)` (H-03) | ✅ |
| Sin marketdata | 3 PGR, 10 IRCP, 66 ARS (H-04) | ✅ |
| `open/high/low` NULL | filas 1 (instr. 12) y 61 (instr. 53), con `close` válido (H-05) | ✅ |
| Posición ≤ 0 | solo usuario 1, BMA (31) = −10 (H-06) | ✅ |
| LIMIT FILLED | solo la orden 9 (BMA 20 @ 1540) (H-07); ninguna orden con `price` NULL | ✅ |
| Servidor | Postgres 18.7, `TimeZone = GMT`, endpoint **pooled** (ADR-005) | n/a |

Hallazgos nuevos:

| # | Hallazgo | Impacto |
|---|---|---|
| H-14 | Las 11 órdenes son del **usuario 1**; los usuarios 2, 3 y 4 no tienen órdenes (portfolio vacío, cash 0) | Buenos casos para Postman: un usuario sin fondos ve `REJECTED` en cualquier BUY o CASH_OUT |
| H-15 | `pg` lee/escribe `timestamp without time zone` en la zona del proceso Node (verificado: misma fila 12:11Z con `TZ=UTC` vs 15:11Z con `TZ=America/Argentina/Buenos_Aires`) | core-api fija `TZ=UTC` (ADR-014, A-10) |
| H-16 | La URL usa el endpoint pooled de Neon (PgBouncer, modo transacción) | Lock y todo lo de sesión dentro de la transacción (ADR-005, ADR-006) |

## Contradicciones prompt ↔ enunciado

- El enunciado **permite** modificar la base; el prompt lo **prohíbe** (solo propuestas). No es contradicción: es más restrictivo, y la base es compartida/de Cocos. Se documenta en ADR-008.
- El enunciado dice auth "no es necesaria"; se agrega como extra (ADR-007). Sin conflicto.
- El prompt menciona `marketdata.datetime`; la columna es `date` (H-02).

## Señales de sobreingeniería (opinión directa)

- **Hexagonal por módulo**: OK si es *liviana* (4 carpetas, puertos solo donde hay I/O). No agregar CQRS, buses de eventos ni mappers por capa redundantes.
- **`libs/common`**: justificado solo por el filtro RPC y el mapper de errores; nada más.
- **Slash commands**: opcionales; se dejan 3 cortos porque muestran el método, no por necesidad.
- **docker-compose**: lo dejaría fuera salvo que sobre tiempo.
- **Microservicios para este tamaño**: objetivamente es sobreingeniería, pero es requisito tuyo y se justifica como demostración de límites; se documenta el trade-off en ADR-001.

## Preguntas para aprobar

**Resueltas 2026-11-29: todas aprobadas con la recomendación.** Los supuestos asociados pasaron a `confirmado` en `05-assumptions.md`.

| # | Pregunta | Recomendación |
|---|---|---|
| Q-01 | ¿Qué hacemos con posiciones con cantidad ≤ 0 (BMA −10 del usuario 1)? | Excluir del listado y del valor total las posiciones con `quantity ≤ 0`, loguear warning y documentarlo. El cash sí incluye la venta (el dinero existe en `orders`). |
| Q-02 | ¿Las LIMIT `NEW` reservan fondos/acciones? | **Sí**. Disponible = neto − reservas. Valor total de cuenta usa el cash neto (las reservas siguen siendo del usuario). |
| Q-03 | ¿Rendimiento total %? | Costo promedio ponderado; las ventas no cambian el costo promedio. Si la posición queda en 0, se resetea. |
| Q-04 | MARKET sobre un instrumento sin marketdata (PGR, IRCP) | `REJECTED` con `NO_MARKET_PRICE` ("el mercado no la acepta"), persistida con `price = NULL` (la columna es nullable). Alternativa: 422 sin persistir. |
| Q-05 | ¿La búsqueda incluye ARS (MONEDA)? | No: solo instrumentos operables (`type <> 'MONEDA'`). |
| Q-06 | ¿Búsqueda sin parámetros? | 400: al menos uno de `q`, `ticker`, `name`. `limit` default 20, máx 100. |
| Q-07 | ¿Formato de montos en JSON? | `string` con 2 decimales (`"37034.00"`); porcentajes también string con 2 decimales. |
| Q-08 | ¿CASH_* con decimales (`"100.50"`)? | 400: la columna `size` es `INT` y la semilla usa `price = 1`. |
| Q-09 | ¿Persistir REJECTED por "monto < 1 acción" con `size = 0`? | Sí, `size = 0`, `price` = precio usado. Lo exige R-08. |
| Q-10 | ¿Cancelar orden de otro usuario? | 404 (no revelar existencia). Cancelar no‑NEW propia → 409. |
| Q-11 | ¿Agregar `GET /orders`? | Sí, es barato y hace usable la cancelación desde Postman. |
