-- =============================================================================
--  NO EJECUTAR — PROPUESTA
-- =============================================================================
--  La base de Neon es de Cocos (golden rule 9, ADR-008). Este archivo documenta
--  qué índices/constraints agregaríamos si fuera nuestra; nadie lo ejecuta y
--  ningún proceso del repo lo lee.
--
--  Estado real verificado en WU-02 (2026-11-30, consulta de solo lectura):
--    - Solo existen las PK: users_pkey, instruments_pkey, orders_pkey, marketdata_pkey.
--    - FK sin índice: orders.userid, orders.instrumentid, marketdata.instrumentid
--      (Postgres no indexa FKs automáticamente).
--    - Sin UNIQUE ni CHECK. Volumen: 4 users, 66 instruments, 11 orders, 126 marketdata.
--  Con este volumen todo es seq scan barato; los índices importan cuando crecen
--  `orders` (por usuario) y `marketdata` (una fila por instrumento por día).
-- =============================================================================

-- 1) Portfolio y validación de órdenes: todas las órdenes de un usuario,
--    filtradas por estado (FILLED para saldos, NEW para reservas).
--    También cubre el lock + lectura de orders.create (ADR-006).
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_userid_status
  ON orders (userid, status);

-- 2) Posición de un instrumento puntual (SELL: acciones disponibles).
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_userid_instrumentid
  ON orders (userid, instrumentid);

-- 3) Último precio por instrumento (A-04: fila con `date` máxima).
--    Sirve a `DISTINCT ON (instrumentid) ... ORDER BY instrumentid, date DESC`.
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_marketdata_instrumentid_date
  ON marketdata (instrumentid, date DESC);

-- 4) Búsqueda `ILIKE '%q%'` sobre ticker y nombre (BR-12): un btree no sirve
--    para comodín inicial; trigramas sí.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_instruments_ticker_trgm
  ON instruments USING gin (ticker gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_instruments_name_trgm
  ON instruments USING gin (name gin_trgm_ops);

-- -----------------------------------------------------------------------------
--  Opcional: integridad que hoy se garantiza solo en la aplicación.
--  (Validar primero que los datos existentes cumplen; usar NOT VALID + VALIDATE.)
-- -----------------------------------------------------------------------------

-- Un solo precio por instrumento y día (hoy no hay duplicados, verificado en WU-02).
-- ALTER TABLE marketdata ADD CONSTRAINT uq_marketdata_instrument_date UNIQUE (instrumentid, date);

-- Enums con los valores exactos que ya existen en la base.
-- ALTER TABLE orders ADD CONSTRAINT ck_orders_side
--   CHECK (side IN ('BUY', 'SELL', 'CASH_IN', 'CASH_OUT')) NOT VALID;
-- ALTER TABLE orders ADD CONSTRAINT ck_orders_type
--   CHECK (type IN ('MARKET', 'LIMIT')) NOT VALID;
-- ALTER TABLE orders ADD CONSTRAINT ck_orders_status
--   CHECK (status IN ('NEW', 'FILLED', 'REJECTED', 'CANCELLED')) NOT VALID;
-- ALTER TABLE instruments ADD CONSTRAINT ck_instruments_type
--   CHECK (type IN ('ACCIONES', 'MONEDA')) NOT VALID;

-- Motivo de rechazo persistido (hoy solo viaja en la respuesta, A-08).
-- ALTER TABLE orders ADD COLUMN rejection_reason VARCHAR(40);

-- `datetime` con zona horaria explícita (hoy UTC por convención, ADR-014).
-- ALTER TABLE orders ALTER COLUMN datetime TYPE timestamptz USING datetime AT TIME ZONE 'UTC';
