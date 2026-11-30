# WU-03 — core-api: instruments (búsqueda + precios)

| Estado | Depende de | Commit sugerido |
|---|---|---|
| todo | WU-02 | `feat(core-api): add instruments search and market price reader` |

## Objetivo
Pattern `instruments.search` y puerto `MarketPriceReader` reutilizable por orders y portfolio.

## Criterios de aceptación
- [ ] Contrato `SearchInstrumentsRequest { q?, ticker?, name?, limit, offset }` y respuesta paginada en `libs/contracts`
- [ ] Caso de uso `SearchInstrumentsUseCase` (BR-12): ILIKE escapado, excluye `MONEDA`, ticker exacto primero
- [ ] Puerto `MarketPriceReader.getLatest(instrumentIds[])` → `Map<id, MarketPrice>` con la fila de `date` máxima (A-04)
- [ ] Puerto `InstrumentRepository.findById`, `findCashInstrument()` (MONEDA/ARS)
- [ ] Tests funcionales: búsqueda por ticker, por nombre, ambos, sin resultados, escape de `%`, exclusión de ARS

## Archivos afectados
- `libs/contracts/src/instruments/*`
- `apps/core-api/src/modules/instruments/{domain,application,infrastructure,interface}/**`
- `apps/core-api/test/fakes/in-memory-instrument.repository.ts`, `in-memory-market-price.reader.ts`

## Fuera de alcance
- Endpoint HTTP (WU-07).

## Checklist de verificación
- [ ] `npm run build` / `lint` / `test`

## Notas / resultado
