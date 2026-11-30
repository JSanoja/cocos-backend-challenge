# WU-02 — TypeORM + Neon + inspección de esquema

| Estado | Depende de | Commit sugerido |
|---|---|---|
| todo | WU-01 | `feat(core-api): map existing neon tables with typeorm (read-only schema)` |

## Objetivo
core-api conectado a Neon con entidades que mapean **exactamente** las tablas existentes, verificado contra el esquema real.

## Criterios de aceptación
- [ ] Script `scripts/inspect-schema.ts` (solo `SELECT` sobre `information_schema.columns` y conteos) que lee `DATABASE_URL` del entorno y **no lo imprime**
- [ ] Resultado (sin datos sensibles) documentado en `01-challenge-analysis.md` → sección "Esquema real vs database.sql"
- [ ] Entidades `UserOrmEntity`, `InstrumentOrmEntity`, `OrderOrmEntity`, `MarketDataOrmEntity` con `@Column({ name })` reales
- [ ] `ColumnNumericTransformer` (`string ⇄ Decimal`) en todas las columnas `numeric`
- [ ] `TypeOrmModule.forRootAsync`: `synchronize: false`, `migrationsRun: false`, `migrations: []`, `ssl` según `DB_SSL`, pool `max: 5`, `retryAttempts`, `logging` sin parámetros sensibles
- [ ] Test de config que falla si `synchronize` o `migrationsRun` son `true`
- [ ] `DATABASE_URL` (`z.url()` con protocolo `postgres(ql)`) y `DB_SSL` (`z.stringbool()`) agregados a `coreApiEnvSchema` (Zod)
- [ ] `docs/proposed-indexes.sql` (encabezado "NO EJECUTAR — propuesta") + ADR-008 actualizado
- [ ] Recalcular los ejemplos de `03-business-rules.md` con los datos reales (consulta de solo lectura) y anotar diferencias

## Archivos afectados
- `apps/core-api/src/database/{database.module.ts,typeorm.config.ts,numeric.transformer.ts}`
- `apps/core-api/src/modules/*/infrastructure/*.orm-entity.ts`
- `scripts/inspect-schema.ts`
- `docs/proposed-indexes.sql`
- `.claude/discovery/01-challenge-analysis.md`, `03-business-rules.md`, `04-architecture-decisions.md`

## Fuera de alcance
- Repositorios y casos de uso. Cualquier DDL.

## Checklist de verificación
- [ ] `npm run build` / `lint` / `test`
- [ ] core-api arranca y loguea "DB connected" (sin URL)
- [ ] `grep -r "synchronize: true"` → vacío
- [ ] Requiere que el humano haya cargado `.env` (Claude no lo lee)

## Notas / resultado
