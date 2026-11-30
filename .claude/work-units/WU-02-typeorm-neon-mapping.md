# WU-02 — TypeORM + Neon + inspección de esquema

| Estado | Depende de | Commit sugerido |
|---|---|---|
| done | WU-01 | `feat(core-api): map existing neon tables with typeorm (read-only schema)` |

## Objetivo
core-api conectado a Neon con entidades que mapean **exactamente** las tablas existentes, verificado contra el esquema real.

## Criterios de aceptación
- [x] Script `scripts/inspect-schema.ts` (solo `SELECT` sobre `information_schema.columns` y conteos) que lee `DATABASE_URL` del entorno y **no lo imprime**
- [x] Resultado (sin datos sensibles) documentado en `01-challenge-analysis.md` → sección "Esquema real vs database.sql"
- [x] Entidades `UserOrmEntity`, `InstrumentOrmEntity`, `OrderOrmEntity`, `MarketDataOrmEntity` con `@Column({ name })` reales
- [x] `ColumnNumericTransformer` (`string ⇄ Decimal`) en todas las columnas `numeric`
- [x] `TypeOrmModule.forRootAsync`: `synchronize: false`, `migrationsRun: false`, `migrations: []`, `ssl` según `DB_SSL`, pool `max: 5`, `retryAttempts`, `logging` sin parámetros sensibles
- [x] Test de config que falla si `synchronize` o `migrationsRun` son `true`
- [x] `DATABASE_URL` (`z.url()` con protocolo `postgres(ql)`) y `DB_SSL` (`z.stringbool()`) agregados a `coreApiEnvSchema` (Zod)
- [x] `docs/proposed-indexes.sql` (encabezado "NO EJECUTAR — propuesta") + ADR-008 actualizado
- [x] Recalcular los ejemplos de `03-business-rules.md` con los datos reales (consulta de solo lectura) y anotar diferencias

## Archivos afectados
- `apps/core-api/src/database/{database.module.ts,typeorm.config.ts,numeric.transformer.ts}`
- `apps/core-api/src/modules/*/infrastructure/*.orm-entity.ts`
- `scripts/inspect-schema.ts`
- `docs/proposed-indexes.sql`
- `.claude/discovery/01-challenge-analysis.md`, `03-business-rules.md`, `04-architecture-decisions.md`

## Fuera de alcance
- Repositorios y casos de uso. Cualquier DDL.

## Checklist de verificación
- [x] `npm run build` / `lint` / `test`
- [x] core-api arranca y loguea "DB connected" (sin URL)
- [x] `grep -r "synchronize: true"` → vacío
- [x] Requiere que el humano haya cargado `.env` (Claude no lo lee)

## Notas / resultado

### Plan (2026-11-30)
1. **Dependencias**: `typeorm`, `@nestjs/typeorm`, `pg`, `decimal.js`; dev `@types/pg`. Versiones exactas verificadas con `npm view` antes de instalar; `npm audit` al final.
2. **Entorno**: `DATABASE_URL` (`z.url()` + protocolo `postgres`/`postgresql`) y `DB_SSL` (`z.stringbool()`, default `false`) en `coreApiEnvSchema` + specs (URL inválida/otro protocolo → error **sin mostrar el valor**; `DB_SSL` "true"/"false").
3. **Inspección (solo lectura)**: `scripts/inspect-schema.ts`, `pg` directo, dentro de `BEGIN TRANSACTION READ ONLY` (Postgres rechaza cualquier escritura aunque haya un bug) + `ROLLBACK`. Saca: columnas/tipos/nullable de las 4 tablas (`information_schema.columns`), índices (`pg_indexes`), conteos, si la URL es *pooled* (solo `true/false`), y los chequeos del seed (H-03, H-04, H-05, H-06) + agregados del usuario 1 para recalcular BR-01..BR-09. **Nunca** imprime la URL ni emails. Script `npm run db:inspect` = `node --env-file=.env` (Node carga el `.env`; Claude no lo lee).
4. **Entidades** (`@Entity({ name })`, `@Column({ name })` con los nombres reales; sin `@ManyToOne` — los joins van con QueryBuilder en WU-03+):
   - `modules/users/infrastructure/user.orm-entity.ts`
   - `modules/instruments/infrastructure/{instrument,market-data}.orm-entity.ts` (marketdata vive en `instruments`, ver architecture.md)
   - `modules/orders/infrastructure/order.orm-entity.ts`
5. **`ColumnNumericTransformer`** (`string | null` ⇄ `Decimal | null`) en todas las columnas `numeric` + spec (redondeo/ida y vuelta, `null`).
6. **Database module**: `buildTypeOrmOptions(env)` pura en `typeorm.config.ts` (`synchronize: false`, `migrationsRun: false`, `migrations: []`, `entities` explícitas, `ssl: { rejectUnauthorized: false }` solo si `DB_SSL`, `extra: { max: 5, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 }`, `retryAttempts: 5`, `retryDelay: 3000`, `logging: ['error', 'warn']` — nunca `query`, que muestra parámetros). `DatabaseModule` con `TypeOrmModule.forRootAsync` + log `DB connected` (sin URL). Spec: falla si `synchronize`/`migrationsRun` son `true`, `ssl` según `DB_SSL`, `logging` sin `query`.
7. **Docs**: `docs/proposed-indexes.sql` ("NO EJECUTAR — propuesta"); `01-challenge-analysis.md` → "Esquema real vs database.sql"; `03-business-rules.md` recalculado; ADR-005 (pooled) y ADR-008 actualizados; A-16 confirmado o corregido.
8. **Verificar**: `build`, `lint`, `test`, `npm audit`, arranque de core-api con "DB connected", `grep -r "synchronize: true"` vacío.

### Archivos a tocar
- `package.json`, `package-lock.json` — deps + script `db:inspect`
- `apps/core-api/src/config/env.validation.ts` (+ `.spec.ts`)
- `apps/core-api/src/database/{database.module.ts, typeorm.config.ts, typeorm.config.spec.ts, numeric.transformer.ts, numeric.transformer.spec.ts}`
- `apps/core-api/src/modules/users/infrastructure/user.orm-entity.ts`
- `apps/core-api/src/modules/instruments/infrastructure/{instrument,market-data}.orm-entity.ts`
- `apps/core-api/src/modules/orders/infrastructure/order.orm-entity.ts`
- `apps/core-api/src/app.module.ts` — importa `DatabaseModule`
- `scripts/inspect-schema.ts` (+ `tsconfig`/ESLint si hace falta incluir `scripts/`)
- `docs/proposed-indexes.sql`
- `.claude/discovery/{01-challenge-analysis.md, 03-business-rules.md, 04-architecture-decisions.md, 05-assumptions.md}`
- `.env.example` — confirmar que tiene `DATABASE_URL` / `DB_SSL` (ver preguntas)

### Resultado de la implementación (2026-11-30)

**Desvíos respecto del plan**
- **`@nestjs/typeorm` 11.0.3, no 12**: la 12 es solo ESM (rompe ADR-013, CommonJS). La 11.0.3 acepta `typeorm ^1` → `typeorm` 1.1.3, `pg` 8.23.1, `decimal.js` 10.6.0, `@types/pg` 8.23.1.
- **`TZ=UTC` en `main.ts` (ADR-014)**: `pg` lee/escribe `timestamp without time zone` en la zona del proceso; verificado con la orden 1 (12:11Z en UTC vs 15:11Z en Buenos Aires).
- **`scripts/` entra en `lint`/`format`** (`package.json`); `db:inspect` corre el `.ts` con el *type stripping* nativo de Node 26 (sin ts-node).
- `DatabaseModule` loguea `DB connected` en `onApplicationBootstrap` (falla si el `DataSource` no está inicializado). `verboseRetryLog: false`: los reintentos no imprimen el texto del error del driver.
- Entidades sin relaciones TypeORM y con `type/side/status` como `string`: se restringen a los enums al mapear al dominio (WU-03/04), porque la base no tiene `CHECK`.

**Inspección de Neon**: esquema y datos idénticos a `database.sql` → detalle en `01-challenge-analysis.md` § "Esquema real vs database.sql" (H-14 a H-16 nuevos). Ejemplos de `03-business-rules.md` recalculados: **sin diferencias**. URL pooled → ADR-005 actualizado.

**Verificación**
| Check | Resultado |
|---|---|
| `npm run build` | ✅ webpack compiló core-api y bff |
| `npm run lint` (`apps`, `libs`, `scripts`) | ✅ 0 problemas; `prettier --check` OK |
| `npm test` | ✅ 5 suites, 25 tests (antes 3/9: +env core-api, +`ColumnNumericTransformer`, +`typeorm.config`) |
| `npm run db:inspect` | ✅ `transaction_read_only = on`, sin URL ni emails en la salida |
| Arranque core-api contra Neon | ✅ `[Database] DB connected (postgres, pool max 5, synchronize off)` → `listening on tcp://127.0.0.1:4001` |
| `grep -rn "synchronize: true" apps libs scripts` | ✅ vacío |
| `npm audit` | ✅ 0 vulnerabilidades |
| Golden rules | ✅ sin DDL (solo `SELECT` en transacción read-only), sin secretos (tests con URL falsa), dinero como `Decimal`, BFF sin cambios |

**Follow-ups**
- ~~`.env.example`~~ ✅ revisado (contenido pegado por el humano; la regla `deny` de `.env` bloquea la lectura directa): tiene `DATABASE_URL` (placeholder `postgresql://…?sslmode=require`, pasa la validación de Zod) y `DB_SSL=true`, con el comentario de que solo los lee core-api. No requiere cambios.
- `pg` avisa que `sslmode=require` se trata como `verify-full` (cambia en `pg` 9). Sugerencia: pasar la URL del `.env` a `sslmode=verify-full`; con eso se podría usar `rejectUnauthorized: true` (ADR-005).
- Jest con `TZ=UTC` cuando aparezca el primer test con fechas (WU-04).
- `GET /health` con `SELECT 1` → WU-07 (fuera de alcance).

### Cierre (2026-11-30)
- Re-verificación sobre `main` (`c0e174a`, PR #2 mergeado): `build` ✅ · `lint` ✅ 0 problemas · `test` ✅ 5 suites / 25 tests.
- Golden rules contra `git show 340331e`: sin DDL/DML en `apps`, `libs` ni `scripts` (el DDL de `docs/proposed-indexes.sql` es propuesta, no se ejecuta); `synchronize`/`migrationsRun`/`dropSchema` solo en `false`; sin `parseFloat`/`Number()` sobre dinero; sin connection string ni `.env` versionados; `apps/bff` sin cambios.
- Estado → `done`.
