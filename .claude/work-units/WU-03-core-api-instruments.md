# WU-03 — core-api: instruments (búsqueda + precios)

| Estado | Depende de | Commit sugerido |
|---|---|---|
| done | WU-02 | `feat(core-api): add instruments search and market price reader` |

## Objetivo
Pattern `instruments.search` y puerto `MarketPriceReader` reutilizable por orders y portfolio.

## Criterios de aceptación
- [x] Contrato `SearchInstrumentsRequest { q?, ticker?, name?, limit, offset }` y respuesta paginada en `libs/contracts`
- [x] Caso de uso `SearchInstrumentsUseCase` (BR-12): ILIKE escapado, excluye `MONEDA`, ticker exacto primero
- [x] Puerto `MarketPriceReader.getLatest(instrumentIds[])` → `Map<id, MarketPrice>` con la fila de `date` máxima (A-04)
- [x] Puerto `InstrumentRepository.findById`, `findCashInstrument()` (MONEDA/ARS)
- [x] Tests funcionales: búsqueda por ticker, por nombre, ambos, sin resultados, escape de `%`, exclusión de ARS

## Archivos afectados
- `libs/contracts/src/instruments/*`
- `apps/core-api/src/modules/instruments/{domain,application,infrastructure,interface}/**`
- `apps/core-api/test/fakes/in-memory-instrument.repository.ts`, `in-memory-market-price.reader.ts`

## Fuera de alcance
- Endpoint HTTP (WU-07).

## Checklist de verificación
- [x] `npm run build` / `lint` / `test`

## Notas / resultado

### Plan (2026-11-30)
1. **Contrato** (`libs/contracts/src/instruments/`): `SearchInstrumentsRequest` con `class-validator` (`q` ≤ 100, `ticker` ≤ 10, `name` ≤ 255, `limit` entero 1..100 default 20, `offset` entero ≥ 0 default 0, `@Type(() => Number)` para query strings) + validador de clase `@AtLeastOneOf(['q','ticker','name'])` (Q-06). `SearchInstrumentsRpc = { traceId } & request` (sin `userId`: la búsqueda no depende del usuario). `InstrumentSearchResponse { items, total, limit, offset }`; item `{ id, ticker, name, type, lastPrice, priceDate, dailyReturnPct }` con montos `string | null`.
2. **Dominio** (`modules/instruments/domain/`, puro): `Instrument` (`type: 'ACCIONES' | 'MONEDA'`), VO `MarketPrice { instrumentId, close, previousClose, date }` con `dailyReturnPct(): Decimal | null` (`null` si no hay `previousClose` o es 0), VO `InstrumentSearchCriteria.create(...)`: trim, vacío = ausente, ≥ 1 criterio, límites de `limit`/`offset` → `DomainError('VALIDATION_ERROR')`. `DomainError` base en `shared/domain/domain-error.ts` (ver pregunta 1).
3. **Aplicación**: puertos `InstrumentRepository { search(criteria) → { items, total }, findById(id), findCashInstrument() }` y `MarketPriceReader { getLatest(ids[]) → Map<id, MarketPrice> }` con tokens `Symbol`. `SearchInstrumentsUseCase`: arma el criterio, busca y completa con un solo `getLatest` para la página (sin N+1).
4. **Infraestructura**: `TypeOrmInstrumentRepository` con QueryBuilder: `type <> 'MONEDA'`, `ILIKE :p ESCAPE '\'` con `escapeLikePattern` (escapa `\`, `%`, `_`), `q` = ticker OR name, `ticker`/`name` en AND, orden `exacto primero → ticker ASC → id`, `getManyAndCount`. `TypeOrmMarketPriceReader`: `DISTINCT ON (instrumentid) ... ORDER BY instrumentid, date DESC, id DESC` con `close IS NOT NULL` (A-04). Mappers ORM → dominio (un `type` desconocido = dato corrupto → error 500).
5. **Interfaz**: `InstrumentsController` `@MessagePattern(instruments.search)` + presenter a contrato (redondeo `ROUND_HALF_UP` a 2 decimales **solo acá**, A-12). `InstrumentsModule` (`forFeature`, providers por token, **exporta** `INSTRUMENT_REPOSITORY` y `MARKET_PRICE_READER` para orders/portfolio) registrado en `AppModule`.
6. **Errores por TCP** (ver pregunta 2): filtro global de core-api `DomainErrorRpcFilter`: `DomainError` → `{ code, message, details? }`; cualquier otro → `INTERNAL_ERROR` sin stack ni mensaje interno (se loguea).
7. **Tests funcionales** (`search-instruments.use-case.spec.ts` + fakes en `apps/core-api/test/fakes/`): por ticker, por nombre, ambos (AND), `q` en ticker o nombre, sin resultados, `%`/`_` tomados literal, excluye ARS, exacto primero, paginación + `total`, `lastPrice`/`dailyReturnPct` con datos reales (PAMP 925.85 / 921.80 → 0.44 %), instrumento sin marketdata (PGR) → `null`, sin criterio → `VALIDATION_ERROR`. Unitarios: `escapeLikePattern`, presenter, `InstrumentSearchCriteria`, validador de contrato, filtro RPC.
8. **Verificar**: `build` / `lint` / `test` + smoke **de solo lectura** contra Neon: levantar core-api y mandar `instruments.search` por TCP con un script descartable (en scratchpad, no se versiona): `q=pa`, `ticker=PAMP`, `q=%`, `q=ars`, sin criterio.

### Archivos a tocar
- `libs/contracts/src/instruments/{search-instruments.request.ts, search-instruments.request.spec.ts, instrument-search.response.ts, index.ts}`, `libs/contracts/src/index.ts`
- `apps/core-api/src/shared/domain/domain-error.ts`
- `apps/core-api/src/shared/interface/domain-error-rpc.filter.ts` (+ spec), `apps/core-api/src/main.ts` (registro del filtro) — **fuera de "Archivos afectados", pregunta 2**
- `apps/core-api/src/modules/instruments/domain/{instrument.ts, market-price.ts, instrument-search-criteria.ts}` (+ specs)
- `apps/core-api/src/modules/instruments/application/{instrument.repository.ts, market-price.reader.ts, search-instruments.use-case.ts, search-instruments.use-case.spec.ts}`
- `apps/core-api/src/modules/instruments/infrastructure/{typeorm-instrument.repository.ts, typeorm-market-price.reader.ts, instrument.mapper.ts, escape-like-pattern.ts (+ spec)}`
- `apps/core-api/src/modules/instruments/interface/{instruments.controller.ts, instrument.presenter.ts (+ spec)}`, `instruments.module.ts`, `apps/core-api/src/app.module.ts`
- `apps/core-api/test/fakes/{in-memory-instrument.repository.ts, in-memory-market-price.reader.ts}`, `apps/core-api/test/fixtures/instruments.ts` (PAMP, METR, PGR, ARS… con datos reales)
- `.claude/discovery/04-architecture-decisions.md` (ADR de errores de dominio), `.claude/rules/architecture.md` si se aprueba la pregunta 1

### Resultado de la implementación (2026-11-30)

**Decisiones humanas**: (1) `DomainError` con código propio + mapeo tipado a contracts, respetando la hexagonal; (2) filtro RPC global en core-api. Ambas en **ADR-015**; `architecture.md`, el skill `nest-microservice-module` y el AC de WU-04 corregidos para no contradecirse.

**Desvíos respecto del plan**
- Fixtures en `apps/core-api/test/fixtures/instruments.ts` con filas **reales** de la semilla (más una fila sintética de PAMP del 2023-07-13 para probar "último día").
- `toFixed2` en `shared/interface/decimal-format.ts` (y no dentro del presenter): portfolio (WU-05) lo reutiliza.
- `libs/contracts/src/rpc.ts`: `RpcMeta { traceId }` y `AuthenticatedRpcMeta { traceId, userId }` para los payloads.
- `@AtLeastOneOf` en contracts registra la regla sobre una propiedad virtual `criteria` (class-validator no tiene validadores de clase y `@IsOptional` saltearía la regla en un campo real).
- Supuestos nuevos (**confirmados** por el humano al cerrar): A-19 (filas con `close` NULL no cuentan como precio) y A-20 (`instruments.search` sin `userId`).

**Verificación**
| Check | Resultado |
|---|---|
| `npm run build` | ✅ core-api y bff |
| `npm run lint` | ✅ 0 problemas (incluye reglas de capas: `domain/` sin Nest/TypeORM/contracts) |
| `npm test` | ✅ 13 suites, 75 tests (antes 5/25). Caso de uso: 16 tests funcionales con fakes |
| Smoke TCP contra Neon (solo lectura, script descartable en scratchpad) | ✅ ver abajo |

Smoke `instruments.search`:
```
q=pa                     total=5  -> BPAT@279.00(-3.46%), CGPA2@400.50(0.00%), INTR@77.00(2.67%), PAMP@925.85(0.44%), PATA@251.00(-0.20%)
q=irsa                   total=2  -> IRSA@420.10(-2.73%), IRCP@null        (exacto primero; IRCP sin marketdata)
ticker=pat & name=banco  total=1  -> BPAT
ticker=PGR               total=1  -> PGR@null
q=pesos                  total=0  (ARS excluido)
q=%  /  q=_              total=0  (literales, no comodines)
q=a offset=2 limit=3     total=59 -> AUSO, BBAR, BHIP
sin criterio             ERROR {"code":"VALIDATION_ERROR","message":"At least one of q, ticker or name is required","details":{"fields":["q","ticker","name"]}}
```
Log de core-api: `WARN [RpcError] pattern=instruments.search traceId=smoke-no criteria code=VALIDATION_ERROR` (sin payload).

**Follow-ups**
- Interceptor de logging por RPC (`pattern`, `traceId`, duración) en core-api: coding-standards lo pide; hoy solo se loguean errores. Candidato: WU-07.
- Endpoint HTTP `GET /instruments` + `ValidationPipe` → WU-07.
- `findById` y `findCashInstrument` no tienen consumidor todavía: los usa WU-04.

### Cierre (2026-11-30)
- Re-verificación: `build` ✅ · `lint` ✅ 0 problemas · `test` ✅ 13 suites / 75 tests.
- Golden rules sobre los 35 archivos nuevos/modificados de `apps`, `libs`, `scripts`: sin DDL ni escrituras (solo `SELECT` vía QueryBuilder/`findOneBy`); sin `synchronize: true`; sin `parseFloat`/`Number()` sobre dinero (todo `Decimal`, redondeo solo en `toFixed2`); sin connection string; `userId` no aparece en el request de búsqueda (y el DTO lo rechaza); `apps/bff` sin cambios; `domain/` sin imports de Nest/TypeORM/contracts/class-validator; `application/` sin TypeORM.
- A-19 y A-20 → `confirmado`. Estado → `done`.
