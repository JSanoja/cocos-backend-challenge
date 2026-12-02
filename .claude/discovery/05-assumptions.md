# 05 — Supuestos

Estado: `propuesto` (pendiente de tu OK) · `confirmado` · `descartado`.

| ID | Supuesto | Estado | Ref |
|---|---|---|---|
| A-01 | Las órdenes LIMIT `NEW` reservan fondos (BUY) y acciones (SELL); disponible = neto − reservas | confirmado | Q-02, BR-02 |
| A-02 | Rendimiento total por costo promedio ponderado; las ventas no alteran el costo promedio | confirmado | Q-03, BR-04 |
| A-03 | Posiciones con cantidad ≤ 0 (inconsistencias de semilla) se excluyen del listado y del valor total; se loguea warning solo si es < 0 (una posición en 0 está cerrada, no es anomalía) | confirmado | Q-01, H-06, WU-05 |
| A-04 | "Último precio" = `close` de la fila de `marketdata` con `date` máxima del instrumento | confirmado | H-03 |
| A-05 | MARKET sobre instrumento sin marketdata → `REJECTED` (`NO_MARKET_PRICE`), se persiste con `price = NULL` | confirmado | Q-04, H-04 |
| A-06 | CASH_IN / CASH_OUT: `size` = monto entero en pesos, `price = 1`, `type = MARKET`, `status = FILLED` (o `REJECTED` si CASH_OUT sin fondos) | confirmado | H-09, BR-07 |
| A-07 | `price` admite hasta 2 decimales y ≤ 99 999 999.99 (`NUMERIC(10,2)`) | confirmado | H-10 |
| A-08 | El motivo de rechazo se devuelve en la respuesta pero no se persiste (no hay columna, no hacemos DDL) | confirmado | H-11 |
| A-09 | Orden por monto: `size = floor(amount / price)`; `size = 0` → REJECTED con `size = 0` persistido | confirmado | Q-09, BR-08 |
| A-10 | `orders.datetime` lo asigna el servidor en UTC (core-api corre con `TZ=UTC`) | confirmado | H-13, H-15, ADR-014 |
| A-11 | La búsqueda excluye instrumentos `MONEDA` y exige al menos un criterio | confirmado | Q-05, Q-06 |
| A-12 | Montos y porcentajes se devuelven como string con 2 decimales | confirmado | Q-07 |
| A-13 | Cancelar una orden ajena responde 404; cancelar una propia no‑NEW responde 409 | confirmado | Q-10 |
| A-14 | No hay motor de matching: una LIMIT `NEW` nunca pasa a `FILLED` por nuestra API | confirmado | RFC §3 |
| A-15 | Las LIMIT `FILLED` existentes en la base (semilla) se tratan como cualquier FILLED | confirmado | H-07 |
| A-16 | Los nombres de columna reales son los de `database.sql` en minúscula — **verificado contra Neon en WU-02** | confirmado | H-01, 01 § Esquema real |
| A-17 | `/auth/token` sin password es solo para demo | confirmado | ADR-007 |
| A-18 | El costo de una LIMIT BUY a validar es `size · precioLímite` (no el `close`) | confirmado | BR-09 |
| A-19 | El último precio ignora filas de `marketdata` con `close` NULL (hoy no hay ninguna); un instrumento sin filas válidas devuelve `lastPrice: null` | confirmado | A-04, WU-03 |
| A-20 | `instruments.search` no recibe `userId`: el catálogo es el mismo para todos (el BFF igual exige JWT) | confirmado | WU-03 |
| A-21 | Una MARKET sin precio de mercado se persiste `REJECTED` (`NO_MARKET_PRICE`) con `price = NULL`; si vino por monto, con `size = 0`; si vino por cantidad, con esa cantidad | confirmado | A-05, WU-04 |
| A-22 | `size` y `amount` ≤ 2 147 483 647 (`orders.size INT`); si una orden por monto da una cantidad mayor → 400 (no se puede persistir) | confirmado | H-09, WU-04 |
| A-23 | Cancelar no toma el lock del usuario: el `UPDATE` condicional es atómico y cancelar solo libera reservas | confirmado | ADR-016 |
| A-24 | CASH_IN / CASH_OUT: solo `amount` entero (con `size` → 400), `type` ausente o MARKET, `instrumentId` se ignora (RFC §5.1) | confirmado | A-06, WU-04 |
| A-25 | Posición sobre un instrumento sin `marketdata` (ej. PGR): se lista con `lastPrice`, `marketValue`, `totalReturnPct` y `dailyReturnPct` en `null` y **no suma** al `totalAccountValue` (no hay precio para valuarla) | confirmado | A-04, A-19, WU-05 |
| A-26 | Las posiciones del portfolio se ordenan por ticker ascendente (determinista); el portfolio no expone `availableQuantity` (RFC §6.1) | confirmado | WU-05 |
| A-27 | `/auth/token`: el email se compara sin mayúsculas y sin espacios alrededor; `accountNumber` exacto (recortado). Sin UNIQUE en `users`, ante duplicados gana el id menor | confirmado | ADR-007, WU-06 |
| A-28 | `JWT_EXPIRES_IN` acepta `<n>` segundos o `<n>s/m/h/d`, entre 60 s y 7 días; `expiresIn` de la respuesta va en segundos | confirmado | WU-06 |
| A-29 | `POST /auth/token` responde **200** (emite un token, no crea un recurso); usuario inexistente → 401 genérico `Invalid credentials`. Claims: `sub` (userId como string) y `acc` (accountNumber); sin email en el token. Se agrega `GET /auth/me` (protegido) para verificar el token | confirmado | ADR-007, WU-06 |
| A-30 | `GET /health` responde 503 (formato estándar, estado en `details`) si core-api **o** la base están caídos; si core-api no responde, `db` se informa `down` | confirmado | RFC §5, WU-07 |
| A-31 | `:id` de `PATCH /orders/:id/cancel` debe ser entero positivo ≤ 2 147 483 647; si no → 400 sin llamar a core-api | confirmado | WU-07 |
| A-32 | Quien evalúa tiene Docker con Compose v2 (`docker compose`) y su propio `.env`; la imagen base es `node:26-alpine` (misma major que `.nvmrc`) | supuesto | ADR-019, WU-11 |
