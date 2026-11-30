/**
 * Read-only inspection of the Cocos Neon database (WU-02).
 *
 *   npm run db:inspect        # = node --env-file=.env scripts/inspect-schema.ts
 *
 * Safety (golden rules 9 and 10):
 * - Everything runs inside `BEGIN TRANSACTION READ ONLY` and ends with ROLLBACK:
 *   Postgres itself rejects any write, even if a query here were wrong.
 * - Only SELECTs on catalog views and seed tables. No DDL, no DML.
 * - DATABASE_URL is read from the environment and never printed; error messages
 *   are scrubbed of host, user and password before being shown.
 * - No user emails are printed (only ids).
 */
import pg from 'pg';

const TABLES = ['users', 'instruments', 'orders', 'marketdata'];
/** User used by the numeric examples in .claude/discovery/03-business-rules.md */
const EXAMPLE_USER_ID = 1;
/** Tickers referenced by the examples (BR-08, BR-09). */
const EXAMPLE_TICKERS = ['PAMP', 'METR'];

const rawUrl = process.env.DATABASE_URL;
if (!rawUrl) {
  console.error('DATABASE_URL is not set (run with: npm run db:inspect)');
  process.exit(1);
}
const url = new URL(rawUrl);
const secrets = [url.password, url.username, url.hostname].filter((s) => s.length > 0);
const scrub = (text: string): string =>
  secrets.reduce((acc, secret) => acc.split(secret).join('***'), text);

const client = new pg.Client({
  connectionString: rawUrl,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  statement_timeout: 15_000,
  connectionTimeoutMillis: 15_000,
});

async function rows(sql: string, params: unknown[] = []): Promise<Record<string, unknown>[]> {
  const result = await client.query(sql, params);
  return result.rows as Record<string, unknown>[];
}

function section(title: string, data: Record<string, unknown>[] | Record<string, unknown>): void {
  console.log(`\n## ${title}`);
  if (Array.isArray(data) && data.length === 0) {
    console.log('(sin filas)');
  } else {
    console.table(data);
  }
}

async function main(): Promise<void> {
  await client.connect();
  await client.query('BEGIN TRANSACTION READ ONLY');
  try {
    // --- Conexión (sin datos sensibles) ---
    const [server] = await rows(
      `SELECT current_setting('server_version') AS server_version,
              current_setting('transaction_read_only') AS transaction_read_only,
              current_setting('TimeZone') AS timezone`,
    );
    section('Conexión', {
      ...server,
      pooled: url.hostname.includes('-pooler'),
      sslmode: url.searchParams.get('sslmode') ?? '(no definido)',
      DB_SSL: process.env.DB_SSL ?? '(no definido)',
    });

    // --- Esquema ---
    section(
      'Tablas en public',
      await rows(
        `SELECT table_name, table_type FROM information_schema.tables
          WHERE table_schema = 'public' ORDER BY table_name`,
      ),
    );
    section(
      'Columnas',
      await rows(
        `SELECT table_name, column_name, data_type, character_maximum_length AS max_len,
                numeric_precision AS prec, numeric_scale AS scale, is_nullable, column_default
           FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = ANY($1)
          ORDER BY table_name, ordinal_position`,
        [TABLES],
      ),
    );
    section(
      'Constraints',
      await rows(
        `SELECT tc.table_name, tc.constraint_type, kcu.column_name,
                ccu.table_name AS ref_table, ccu.column_name AS ref_column
           FROM information_schema.table_constraints tc
           JOIN information_schema.key_column_usage kcu
             ON kcu.constraint_name = tc.constraint_name AND kcu.table_schema = tc.table_schema
           LEFT JOIN information_schema.constraint_column_usage ccu
             ON ccu.constraint_name = tc.constraint_name AND tc.constraint_type = 'FOREIGN KEY'
          WHERE tc.table_schema = 'public' AND tc.table_name = ANY($1)
          ORDER BY tc.table_name, tc.constraint_type, kcu.column_name`,
        [TABLES],
      ),
    );
    section(
      'Índices',
      await rows(
        `SELECT tablename, indexname, indexdef FROM pg_indexes
          WHERE schemaname = 'public' AND tablename = ANY($1) ORDER BY tablename, indexname`,
        [TABLES],
      ),
    );
    section(
      'Conteos',
      await rows(
        `SELECT 'users' AS table_name, count(*)::int AS rows FROM users
         UNION ALL SELECT 'instruments', count(*)::int FROM instruments
         UNION ALL SELECT 'orders', count(*)::int FROM orders
         UNION ALL SELECT 'marketdata', count(*)::int FROM marketdata`,
      ),
    );

    // --- Valores de enums (sin CHECK en la base) ---
    section(
      'Valores distintos (enums)',
      await rows(
        `SELECT 'instruments.type' AS col, type AS value, count(*)::int AS n FROM instruments GROUP BY type
         UNION ALL SELECT 'orders.type', type, count(*)::int FROM orders GROUP BY type
         UNION ALL SELECT 'orders.side', side, count(*)::int FROM orders GROUP BY side
         UNION ALL SELECT 'orders.status', status, count(*)::int FROM orders GROUP BY status
         ORDER BY 1, 2`,
      ),
    );

    // --- Hallazgos del seed (01-challenge-analysis H-03..H-07) ---
    section('Usuarios (solo id)', await rows(`SELECT id FROM users ORDER BY id`));
    section(
      'H-03 marketdata por fecha',
      await rows(
        `SELECT date::text, count(*)::int AS n FROM marketdata GROUP BY date ORDER BY date`,
      ),
    );
    section(
      'H-03 duplicados (instrumentid, date)',
      await rows(
        `SELECT instrumentid, date::text, count(*)::int AS n FROM marketdata
          GROUP BY instrumentid, date HAVING count(*) > 1 ORDER BY 1, 2`,
      ),
    );
    section(
      'H-04 instrumentos sin marketdata',
      await rows(
        `SELECT i.id, i.ticker, i.type FROM instruments i
          WHERE NOT EXISTS (SELECT 1 FROM marketdata m WHERE m.instrumentid = i.id) ORDER BY i.id`,
      ),
    );
    section(
      'H-05 marketdata con open/high/low NULL',
      await rows(
        `SELECT id, instrumentid, date::text, open, high, low, close FROM marketdata
          WHERE open IS NULL OR high IS NULL OR low IS NULL OR close IS NULL ORDER BY id`,
      ),
    );
    section(
      'H-06 posiciones FILLED <= 0 (todos los usuarios)',
      await rows(
        `SELECT o.userid, o.instrumentid, i.ticker,
                sum(CASE WHEN o.side = 'BUY' THEN o.size WHEN o.side = 'SELL' THEN -o.size ELSE 0 END)::int AS qty
           FROM orders o JOIN instruments i ON i.id = o.instrumentid
          WHERE o.status = 'FILLED' AND o.side IN ('BUY', 'SELL') AND i.type <> 'MONEDA'
          GROUP BY o.userid, o.instrumentid, i.ticker
         HAVING sum(CASE WHEN o.side = 'BUY' THEN o.size WHEN o.side = 'SELL' THEN -o.size ELSE 0 END) <= 0
          ORDER BY 1, 2`,
      ),
    );
    section(
      'H-07 / A-05 órdenes LIMIT FILLED o con price NULL',
      await rows(
        `SELECT id, userid, instrumentid, side, type, status, size, price FROM orders
          WHERE (type = 'LIMIT' AND status = 'FILLED') OR price IS NULL ORDER BY id`,
      ),
    );
    section(
      'Rango de orders',
      await rows(
        `SELECT min(id) AS min_id, max(id) AS max_id,
                min(datetime)::text AS min_datetime, max(datetime)::text AS max_datetime
           FROM orders`,
      ),
    );

    // --- Datos para recalcular 03-business-rules (usuario de ejemplo) ---
    section(
      `Órdenes del usuario ${EXAMPLE_USER_ID}`,
      await rows(
        `SELECT o.id, o.instrumentid, i.ticker, i.type AS itype, o.side, o.type, o.status,
                o.size, o.price, o.datetime::text
           FROM orders o JOIN instruments i ON i.id = o.instrumentid
          WHERE o.userid = $1 ORDER BY o.datetime, o.id`,
        [EXAMPLE_USER_ID],
      ),
    );
    section(
      `Último precio de instrumentos del usuario ${EXAMPLE_USER_ID} y de los ejemplos`,
      await rows(
        `SELECT DISTINCT ON (m.instrumentid) m.instrumentid, i.ticker, m.date::text,
                m.close, m.previousclose
           FROM marketdata m JOIN instruments i ON i.id = m.instrumentid
          WHERE m.instrumentid IN (SELECT instrumentid FROM orders WHERE userid = $1)
             OR i.ticker = ANY($2)
          ORDER BY m.instrumentid, m.date DESC, m.id DESC`,
        [EXAMPLE_USER_ID, EXAMPLE_TICKERS],
      ),
    );
  } finally {
    await client.query('ROLLBACK');
  }
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`inspect-schema failed: ${scrub(message)}`);
    process.exitCode = 1;
  })
  .finally(() => client.end().catch(() => undefined));
