# WU-10 — README, DEFENSA y revisión crítica

| Estado | Depende de | Commit sugerido |
|---|---|---|
| done | WU-01..WU-09 | `docs: add readme and ai-assisted workflow section` |

## Objetivo
Repo listo para entregar y defender.

## Criterios de aceptación
- [x] `README.md` (inglés): setup, variables, arquitectura (mermaid), endpoints, tests, Postman, supuestos/decisiones (links a `.claude/discovery/`), sección "AI-assisted workflow"
- [x] `DEFENSA.md` (español, **ignorado por git**, verificado con `git check-ignore DEFENSA.md` antes de crearlo) con los 7 apartados del prompt y ≥ 25 preguntas con respuesta
- [x] Revisión crítica tipo evaluador de Cocos: hallazgos, severidad y corrección aplicada o justificada
- [x] Todos los supuestos en `confirmado` o `descartado`; todos los ADRs en estado final

## Archivos afectados
- `README.md`, `DEFENSA.md` (no se commitea), `.claude/discovery/*`

## Fuera de alcance
- Funcionalidad nueva.

## Checklist de verificación
- [x] `npm run build` / `lint` / `test`
- [x] `git status` no lista `DEFENSA.md` ni `.env`

## Notas / resultado

### Follow-ups heredados

- **De WU-09 — `ticker: null` al cancelar**: `PATCH /orders/:id/cancel` responde `order.ticker: null`, mientras `POST /orders` y `GET /orders` traen el ticker. Corregir en core-api (el caso de cancelación devuelve la orden sin su instrumento) + test funcional, y actualizar `CANCEL_ORDER_EXAMPLE` (`apps/bff/src/orders/orders.examples.ts`) y el ejemplo guardado de *Orders → Cancelar orden NEW* en la colección de Postman.

### Plan (2026-12-01)

Estado de partida: `DEFENSA.md` ya está en `.gitignore` (`git check-ignore -v DEFENSA.md` → `.gitignore:13`); los supuestos están todos en `confirmado`/`descartado`; el único ADR no final es **ADR-012** (referencia de buenas prácticas, `pendiente`).

1. **Revisión crítica** (procedimiento de `/review`, repo completo): golden rules, reglas de negocio, concurrencia, decimales, límites de arquitectura, seguridad, reglas sin test. Tabla de hallazgos con `archivo:línea`, severidad, por qué importa y corrección propuesta. **Checkpoint: se muestran los hallazgos y se espera OK antes de aplicar correcciones.**
2. **Correcciones aprobadas**, incluida la heredada de WU-09 (`ticker: null` al cancelar: core-api + test funcional + ejemplo de Swagger + ejemplo de Postman editado a mano, sin volver a correr la colección).
3. **ADR-012** a estado final, y la línea de estado del archivo de ADRs.
4. **`README.md`** (inglés): qué es, quick start (`.env` desde `.env.example` + `start:dev:core` / `start:dev:bff`), variables de entorno (de los esquemas Zod, sin valores), arquitectura (mermaid), endpoints, errores, tests y cobertura, Postman y Swagger, supuestos y decisiones clave con links a `.claude/discovery/`, limitaciones, y "AI-assisted workflow" (`.claude/`).
5. **`DEFENSA.md`** (español, no se commitea) con los 7 apartados del prompt y ≥ 25 preguntas con respuesta.
6. **Verificación**: `build`, `lint`, `test`; `git status` sin `DEFENSA.md` ni `.env`.

**Archivos**: `README.md` (nuevo), `DEFENSA.md` (nuevo, ignorado), `.claude/discovery/04-architecture-decisions.md`, y los que pidan las correcciones aprobadas (para el follow-up de WU-09: `apps/core-api/src/modules/orders/{application,interface}/…cancel…`, su spec, `apps/bff/src/orders/orders.examples.ts`, `postman/cocos-challenge.postman_collection.json`).

### Revisión crítica (2026-12-01) — hallazgos, pendiente de OK

ADR-012 cerrado (`aceptado`: docs oficiales de NestJS vía las skills del repo); se quitaron las menciones a la referencia externa de ADRs y RFC (decisión del humano).

| # | Sev. | Dónde | Hallazgo | Propuesta |
|---|---|---|---|---|
| R-1 | Media | `apps/core-api/src/main.ts:17-20`, `libs/common/src/config/env-validation.ts:12` | core-api confía en el `userId` del payload TCP sin autenticar al emisor. Si `CORE_API_HOST` es `0.0.0.0`, cualquiera con acceso a la red puede mandar `orders.create` por otro usuario. No está documentado. | ADR-018 (límite de confianza: core-api solo en loopback / red privada; producción: mTLS o red de servicio) + warning al arrancar si el host no es loopback + README. |
| R-2 | Media | `apps/bff/src/core-api-client/core-api.client.ts:40-46` | Un 504 en `orders.create` es ambiguo: la orden puede haberse commiteado después del timeout. Un cliente que reintenta duplica la orden. ADR-003 dice "no se reintenta", pero no qué hace el cliente HTTP. | Documentar en ADR-003/README y Swagger (`504` en POST /orders: "puede haberse creado; consultá GET /orders"). Idempotency key queda como follow-up (requiere tabla/columna → DDL). |
| R-3 | Baja | `apps/core-api/src/modules/orders/interface/orders.controller.ts:57` | `cancel` responde `ticker: null` (heredado de WU-09). | Resolver el instrumento y devolver el ticker; test; actualizar ejemplo de Swagger y de Postman. |
| R-4 | Baja (justificado) | `apps/core-api/src/database/typeorm.config.ts:37` | `ssl.rejectUnauthorized: false`: no verifica el certificado de Neon. | Ya en ADR-005; README lo lista en limitaciones. Sin cambio. |
| R-5 | Baja (justificado) | `apps/bff/src/auth/auth.controller.ts` | `/auth/token` emite un token con solo el número de cuenta o el email, sin rate limit. | Por diseño (enunciado: "no hace falta autenticación", ADR-007). Limitación explícita en README. Sin cambio. |
| R-6 | Baja (justificado) | `apps/core-api/src/modules/orders/application/create-order.use-case.ts:60` | Cada orden lee todas las órdenes del usuario para armar el `Ledger`: O(n) por orden. | Correcto para el volumen; sin DDL no hay tabla de posiciones. Limitación + índice propuesto en `docs/proposed-indexes.sql`. Sin cambio. |
| R-7 | Baja | `apps/bff/src/main.ts:9` | Swagger se expone siempre, también con `NODE_ENV=production`. | Montarlo solo fuera de producción, o justificar. Propuesta: justificar (es un challenge; la API no tiene secretos en la doc). |

Sin hallazgos en: golden rules, decimales (todo `Decimal`/string), lock por usuario + cancelación atómica, límites de arquitectura (lint), `userId` solo desde `sub`, logs sin secretos, reglas sin test.

### Resolución de la revisión (2026-12-01)

Decisión del humano: es una **demo local**; lo que solo importa en producción se documenta como mejora, sin código (ADR-018).

| # | Resolución |
|---|---|
| R-1 | Documentado: ADR-018 (límite de confianza = BFF; core-api solo en loopback; producción: red privada + mTLS/token de servicio) y README. |
| R-2 | Documentado: nota en ADR-003, README y Swagger (`504` de `POST /orders` con `CREATE_ORDER_TIMEOUT_RESPONSE`: "puede haberse creado, consultá `GET /orders`"). Idempotency key → ADR-018. |
| R-3 | **Corregido**: `CancelOrderUseCase` devuelve `{ order, instrument }` (mismo `OrderWithInstrument` que list) y `orders.cancel` responde el ticker. Test nuevo en `cancel-order.use-case.spec.ts`; ejemplo de Swagger y de Postman actualizados (Postman editado a mano). Smoke: orden #32 de la cuenta 10004 creada y cancelada → `"ticker":"PAMP"`. |
| R-4..R-7 | Justificados como mejoras de producción en ADR-018, README (*Known limitations*) y `DEFENSA.md` §5. |

### Resultado (2026-12-01)

- **ADR-012** cerrado (`aceptado`); menciones a la referencia externa quitadas de ADRs y RFC. **ADR-018** nuevo. Supuestos: todos `confirmado`/`descartado` (sin cambios).
- **`README.md`** (inglés): quick start, variables, arquitectura (mermaid), recorrido de una request, endpoints, errores, reglas con ejemplo, tests, Postman/Swagger, supuestos y decisiones, limitaciones, AI-assisted workflow.
- **`DEFENSA.md`** (español, ignorado por git, verificado con `git check-ignore -v` antes de crearlo): 7 apartados, 30 preguntas con respuesta.
- **Verificación**: `build` OK · `lint` OK · `test` 32 suites / 346 tests · `git status` no lista `DEFENSA.md` ni `.env` (ambos `!!` ignorados).

### Cierre (2026-12-01)

- `npm run build`: OK · `npm run lint`: OK · `npm test`: 32 suites / 346 tests.
- `git status`: `DEFENSA.md` y `.env` aparecen solo como ignorados (`!!`).
- Golden rules contra `git diff`: el único cambio de código es R-3 (core-api devuelve el instrumento al cancelar; BFF solo ejemplos de Swagger); sin `typeorm`/`pg` en el BFF, sin secretos (el README nombra el esquema `postgres://` sin valores), sin DDL; escritura en Neon solo de la cuenta 10004 (#32, cancelada).
