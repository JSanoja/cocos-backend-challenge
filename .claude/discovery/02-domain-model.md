# 02 — Modelo de dominio

## Tablas existentes (según `database.sql`; columnas reales a confirmar en WU-02)

```mermaid
erDiagram
  users ||--o{ orders : places
  instruments ||--o{ orders : "traded in"
  instruments ||--o{ marketdata : "priced by"
  users {
    serial id PK
    varchar255 email
    varchar20 accountnumber
  }
  instruments {
    serial id PK
    varchar10 ticker
    varchar255 name
    varchar10 type "ACCIONES | MONEDA"
  }
  orders {
    serial id PK
    int instrumentid FK
    int userid FK
    int size
    numeric10_2 price
    varchar10 type "MARKET | LIMIT"
    varchar10 side "BUY | SELL | CASH_IN | CASH_OUT"
    varchar20 status "NEW | FILLED | REJECTED | CANCELLED"
    timestamp datetime
  }
  marketdata {
    serial id PK
    int instrumentid FK
    numeric10_2 high
    numeric10_2 low
    numeric10_2 open
    numeric10_2 close
    numeric10_2 previousclose
    date date
  }
```

## Conceptos de dominio

| Concepto | Tipo | Descripción |
|---|---|---|
| `Order` | Entidad | Agregado principal. Inmutable salvo transición `NEW → CANCELLED`. |
| `OrderSide` | Enum | `BUY`, `SELL`, `CASH_IN`, `CASH_OUT` |
| `OrderType` | Enum | `MARKET`, `LIMIT` |
| `OrderStatus` | Enum | `NEW`, `FILLED`, `REJECTED`, `CANCELLED` |
| `Instrument` | Entidad (lectura) | `type` `ACCIONES` (operable) o `MONEDA` (cash) |
| `MarketPrice` | Value object | `{ instrumentId, close, previousClose, date }` — último día disponible |
| ~~`Money`~~ | — | **No se implementó** (decisión humana, WU-04, ADR-016): se usa `Decimal` directo; el redondeo vive en `toFixed2` al presentar |
| `Ledger` | Servicio de dominio puro | Recibe las órdenes relevantes de un usuario y devuelve `cash`, `reservedCash`, `holdings`, `reservedShares`, `averageCost` |
| `OrderRequest` | Value object | Input validado: `size` **o** `amount`, `price` opcional |
| `RejectionReason` | Enum | `INSUFFICIENT_FUNDS`, `INSUFFICIENT_SHARES`, `AMOUNT_TOO_LOW`, `NO_MARKET_PRICE` |

## Máquina de estados de una orden

```mermaid
stateDiagram-v2
  [*] --> FILLED: MARKET válida y con saldo\nCASH_IN\nCASH_OUT con saldo
  [*] --> NEW: LIMIT válida y con saldo
  [*] --> REJECTED: sin fondos / sin acciones /\nmonto < 1 acción / sin precio
  NEW --> CANCELLED: usuario cancela
  NEW --> FILLED: (fuera de alcance:\nmotor de matching)
  FILLED --> [*]
  REJECTED --> [*]
  CANCELLED --> [*]
```

Estados terminales: `FILLED`, `REJECTED`, `CANCELLED`. Cualquier otra transición → `ORDER_NOT_CANCELLABLE` (409).

## Qué órdenes cuentan para qué

| Cálculo | FILLED | NEW | REJECTED | CANCELLED |
|---|---|---|---|---|
| Cash neto | ✅ | — | — | — |
| Cash reservado | — | BUY LIMIT | — | — |
| Cantidad de la posición | ✅ BUY/SELL | — | — | — |
| Acciones reservadas | — | SELL LIMIT | — | — |
| Costo promedio | ✅ BUY (y SELL reduce cantidad) | — | — | — |
