# 03 — Reglas de negocio (con ejemplos numéricos)

Todos los ejemplos usan la semilla de `database.sql`, **usuario 1 (`emiliano@test.com`, cuenta 10001)**, con último precio = `marketdata` del 2023-07-14. **Recalculados contra Neon en WU-02 (2026-11-30)** con `npm run db:inspect` (solo lectura): las 11 órdenes del usuario 1 y los `close`/`previousclose` del 2023-07-14 de PAMP, METR, BMA y LOMA son idénticos a la semilla, así que **ningún número cambia**. Se verificaron BR-01 (cash neto 753 000), BR-02 (reservado 125 500), BR-03 (PAMP 40, METR 500, BMA −10), BR-05 (closes 925.85 / 229.50, prevCloses 921.80 / 232.00) y BR-08/BR-09 (PAMP 925.85, METR 229.50). WU-05 los vuelve a chequear de punta a punta con el endpoint.

## BR-01 — Cash neto

```
cashNeto = Σ CASH_IN.size − Σ CASH_OUT.size − Σ BUY(size·price) + Σ SELL(size·price)      [solo FILLED]
```

| Orden | Efecto | Acumulado |
|---|---|---|
| CASH_IN 1 000 000 | +1 000 000 | 1 000 000 |
| BUY PAMP 50 @ 930 | −46 500 | 953 500 |
| SELL PAMP 10 @ 940 | +9 400 | 962 900 |
| CASH_OUT 100 000 | −100 000 | 862 900 |
| BUY BMA 20 @ 1540 (LIMIT FILLED) | −30 800 | 832 100 |
| BUY METR 500 @ 250 | −125 000 | 707 100 |
| SELL BMA 30 @ 1530 | +45 900 | **753 000** |

(La LIMIT CANCELLED, la SELL REJECTED y las dos LIMIT NEW no suman.)

## BR-02 — Cash reservado y disponible (Q-02)

```
reservado  = Σ (size·price) de BUY LIMIT en NEW
disponible = cashNeto − reservado
```

- BUY LOMA 50 @ 710 NEW → 35 500
- BUY BMA 60 @ 1500 NEW → 90 000
- reservado = **125 500** → disponible = 753 000 − 125 500 = **627 500**

## BR-03 — Cantidad de una posición

```
cantidad(i)             = Σ BUY.size − Σ SELL.size        [FILLED, instrumento i]
accionesDisponibles(i)  = cantidad(i) − Σ SELL LIMIT NEW.size
```

- PAMP (47): 50 − 10 = **40**
- METR (54): **500**
- BMA (31): 20 − 30 = **−10** ⚠ (Q-01: se excluye del listado)

## BR-04 — Costo promedio ponderado

Se procesan las órdenes FILLED del instrumento en orden cronológico:

```
BUY:  avg = (avg·qty + size·price) / (qty + size);  qty += size
SELL: qty −= size   (avg no cambia; si qty == 0 → avg = 0)
```

- PAMP: BUY 50 @ 930 → avg 930; SELL 10 → avg sigue en **930**
- METR: avg **250**

## BR-05 — Valor de mercado y rendimiento

```
valorMercado     = cantidad · close
rendimientoTotal = (close − avg) / avg · 100
rendimientoDiario = (close − previousClose) / previousClose · 100
```

| Ticker | Cant. | close | prevClose | avg | Valor | Rend. total | Rend. diario |
|---|---|---|---|---|---|---|---|
| PAMP | 40 | 925.85 | 921.80 | 930.00 | 37 034.00 | (925.85−930)/930 = **−0.45 %** | (925.85−921.80)/921.80 = **+0.44 %** |
| METR | 500 | 229.50 | 232.00 | 250.00 | 114 750.00 | (229.5−250)/250 = **−8.20 %** | (229.5−232)/232 = **−1.08 %** |

## BR-06 — Valor total de la cuenta

```
valorTotal = cashNeto + Σ valorMercado (posiciones con cantidad > 0)
           = 753 000 + 37 034 + 114 750 = 904 784.00
```

Se usa el cash **neto** (no el disponible): lo reservado sigue siendo del usuario. Si se incluyera BMA −10 · 1502.80 = −15 028 → 889 756 (por eso Q-01).

## BR-07 — Precio de ejecución

| Tipo | Precio guardado |
|---|---|
| MARKET BUY/SELL | `close` del último `date` del instrumento |
| LIMIT BUY/SELL | precio límite del request |
| CASH_IN / CASH_OUT | `1` (convención de la semilla), `type = MARKET`, `size` = pesos |

## BR-08 — Cantidad por monto

```
size = floor(amount / price)       price = close (MARKET) | límite (LIMIT)
size == 0 → REJECTED (AMOUNT_TOO_LOW), se persiste con size = 0
```

Ejemplo: `amount = 10 000`, MARKET PAMP (close 925.85) → 10 000 / 925.85 = 10.80 → **10** acciones, costo 9 258.50.
Ejemplo: `amount = 500`, MARKET PAMP → 0.54 → **REJECTED**.

## BR-09 — Validación de saldo

| Side | Condición para aceptar | Si no |
|---|---|---|
| BUY | `size·price ≤ cashDisponible` | REJECTED `INSUFFICIENT_FUNDS` |
| SELL | `size ≤ accionesDisponibles(i)` | REJECTED `INSUFFICIENT_SHARES` |
| CASH_OUT | `size ≤ cashDisponible` | REJECTED `INSUFFICIENT_FUNDS` |
| CASH_IN | siempre | — |

Ejemplo: usuario 1 quiere MARKET BUY 700 METR @ 229.50 = 160 650 ≤ 627 500 → **FILLED**.
Ejemplo: MARKET BUY 3 000 METR = 688 500 > 627 500 → **REJECTED**.
Ejemplo: SELL 41 PAMP → 41 > 40 → **REJECTED**.

## BR-10 — Validaciones de input (400, no se persiste)

- Instrumento inexistente → 404.
- BUY/SELL sobre `MONEDA` → 400. CASH_* resuelve siempre al instrumento `MONEDA`.
- LIMIT sin `price`; MARKET con `price` → 400.
- `size` y `amount` juntos, o ninguno → 400.
- `size`, `amount`, `price` ≤ 0; `size` no entero; `price` con > 2 decimales o > 99 999 999.99 → 400.
- CASH_* con monto no entero → 400.

## BR-11 — Cancelación

- Solo `NEW` → `CANCELLED`. Otra orden propia en otro estado → 409. Orden inexistente o ajena → 404.
- Al cancelar se libera la reserva automáticamente (la reserva se calcula, no se guarda).

## BR-12 — Búsqueda

- `q`: `ticker ILIKE %q% OR name ILIKE %q%`; `ticker`/`name`: filtros específicos combinados con AND.
- Se escapan `%` y `_` del input. Excluye `MONEDA`. Orden: ticker exacto primero, luego alfabético por ticker.
- Cada item incluye `lastPrice` y `dailyReturnPct` si hay marketdata.
