# 04 — Architecture Decision Records

Formato corto: Contexto · Decisión · Alternativas · Consecuencias. Estado: `aceptado` (2026-11-29, junto con RFC-001; ADR-012 cerrado en WU-10; ADR-019 en WU-11). ADR-005 y ADR-008 revisados en WU-02 contra el esquema real (2026-11-30).

---

## ADR-001 — BFF + microservicio de dominio sobre TCP

- **Contexto**: requisito de separar el punto HTTP del acceso a datos y las reglas.
- **Decisión**: `apps/bff` (HTTP) y `apps/core-api` (TCP) en un monorepo Nest CLI, contratos en `libs/contracts`.
- **Alternativas**: monolito modular (más simple, igual de testeable); API Gateway + varios servicios.
- **Consecuencias**: + límites explícitos, el BFF escala/evoluciona independiente, auth fuera del dominio. − latencia de un hop extra, manejo de timeouts/errores RPC, dos procesos para levantar. Para un challenge es más de lo necesario; se acepta para demostrar límites.

## ADR-002 — Un solo servicio de dominio con módulos

- **Contexto**: ¿partir `core-api` en `orders`/`portfolio`/`instruments`?
- **Decisión**: un servicio, módulos `instruments`, `orders`, `portfolio`, `users`, `health` y un `Ledger` de dominio compartido.
- **Alternativas**: 3 servicios sobre la misma base (*shared database*), o 3 servicios con bases propias.
- **Consecuencias**: `orders.create` necesita el cálculo de saldos en la **misma transacción** que el insert; partirlo exigiría transacciones distribuidas o duplicar la lógica. **Cómo se separaría a futuro**: `orders` dueño de `orders`, publica eventos `OrderFilled` (outbox); `portfolio` mantiene su propia proyección de posiciones; `instruments/marketdata` como servicio de lectura con cache.

## ADR-003 — Transporte TCP de Nest

- **Decisión**: `Transport.TCP` con `ClientProxy.send()` + `timeout()` de RxJS.
- **Alternativas**: gRPC (contratos fuertes, más setup), RabbitMQ/Kafka (async, durable; no hay necesidad de async), Redis.
- **Consecuencias**: sin infra extra; sin reintentos ni durabilidad. Las operaciones de escritura **no se reintentan** (no idempotentes).
- **Nota (WU-10, revisión crítica R-2)**: un `504 CORE_TIMEOUT` en `POST /orders` es un resultado **incierto**: core-api pudo commitear la orden después de que el BFF dejó de esperar. El cliente no debe reintentar a ciegas, sino consultar `GET /orders`. La solución de producción es una *idempotency key* (header `Idempotency-Key` + tabla de claves), que requiere DDL → queda como mejora (ADR-018).

## ADR-004 — TypeORM mapeando tablas existentes, sin sync ni migraciones

- **Decisión**: entidades con `@Entity({ name })` y `@Column({ name })` sobre columnas reales; `synchronize: false`, `migrationsRun: false`, sin carpeta de migraciones.
- **Alternativas**: Prisma (`db pull`), Kysely/`pg` crudo.
- **Consecuencias**: el ORM nunca toca el esquema; consultas de agregación y lock con QueryBuilder.

## ADR-005 — Conexión a Neon

- **Decisión**: `url: DATABASE_URL` (con `sslmode=require`) + `ssl: { rejectUnauthorized: false }` si `DB_SSL=true`; `extra: { max: 5, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 }`; `retryAttempts`/`retryDelay` de `TypeOrmModule` para cold start.
- **Por qué `rejectUnauthorized: false`**: Neon usa certificados públicos válidos, pero en Windows/Node el CA bundle puede variar; para el challenge priorizamos que levante. **En producción**: `rejectUnauthorized: true` + CA explícito.
- **Confirmado en WU-02 (2026-11-30)**: la URL es la **pooled** (`-pooler`, PgBouncer en modo transacción) con `sslmode=require`; Postgres 18.7, `TimeZone = GMT`. `SELECT ... FOR UPDATE` funciona igual porque el lock vive dentro de la transacción explícita, que PgBouncer mantiene en una sola conexión. Consecuencias para WU-04: todo lo que dependa de la sesión (lock, `SET`) va **dentro** de la transacción; nada de `SET` de sesión ni advisory locks de sesión (`pg_advisory_xact_lock` sí sirve).
- **Driver**: `typeorm` 1.1 + `@nestjs/typeorm` **11.0.3** (la 12 es solo ESM, ver ADR-013; la 11.0.3 acepta `typeorm ^1`). `pg` 8.23 avisa que `sslmode=require` se trata como `verify-full`; como Neon tiene certificados públicos válidos, no cambia nada hoy (follow-up: pasar la URL a `sslmode=verify-full`).

## ADR-006 — Concurrencia: lock pesimista por usuario

- **Decisión**: `orders.create` en transacción; primer statement `SELECT id FROM users WHERE id = :userId FOR UPDATE`; luego leer órdenes, calcular `Ledger`, decidir estado, insertar.
- **Alternativas**: `SERIALIZABLE` + retry; advisory locks (`pg_advisory_xact_lock(userId)`); lock optimista con versión (requiere columna → DDL).
- **Consecuencias**: serializa solo órdenes del mismo usuario; simple de explicar. Advisory lock sería equivalente y no toca filas — se menciona como alternativa válida.

## ADR-007 — JWT en el BFF, `/auth/token` sin password

- **Decisión**: `@nestjs/jwt` + `passport-jwt`, guard global, `@Public()`. Token emitido por email o accountNumber de un usuario existente.
- **Consecuencias**: el dominio nunca ve tokens, solo `userId` confiable. El endpoint es un **atajo de demo**: cualquiera que sepa un email obtiene un token. En producción: IdP OIDC o credenciales con hash, rate limit, refresh tokens, `aud`/`iss`.
- **Implementado en WU-06**: HS256 fijo al firmar **y** al verificar (`algorithms: ['HS256']`: un token `alg: none` o con otro algoritmo se rechaza); `JWT_SECRET` ≥ 32 caracteres validado con Zod al arrancar; claims mínimos `sub` + `acc` (sin email); 401 con el formato de error estándar (`Token expired` / `Missing or invalid bearer token`). Versión 11 de `@nestjs/jwt`, `@nestjs/passport` y `@nestjs/swagger`: la 12 es ESM-only (ADR-013).
- **Infra HTTP adelantada de WU-07** (acordado al iniciar WU-06): `traceId` por request (header `x-trace-id`), `HttpExceptionFilter` global con `{ statusCode, code, message, details?, traceId }`, `ValidationPipe` global y `/docs` mínimo con esquema `bearer`. WU-07 suma el mapeo RPC→HTTP completo y el `CoreApiClient`.

## ADR-008 — No modificar el esquema; índices como propuesta

- **Contexto**: el enunciado permite cambios; la base es de Cocos y compartida.
- **Decisión**: cero DDL. `docs/proposed-indexes.sql` (no se ejecuta) con:
  - `orders (userid, status)`, `orders (userid, instrumentid)`, `marketdata (instrumentid, date DESC)`,
  - `pg_trgm` + GIN sobre `instruments (ticker, name)` para `ILIKE '%q%'`.
  - Opcional: columna `rejection_reason`, `CHECK` sobre enums.
- **Confirmado en WU-02**: la base solo tiene las 4 PK (`*_pkey`) y las FK `orders.userid → users`, `orders.instrumentid → instruments`, `marketdata.instrumentid → instruments` (Postgres **no** indexa las FK). Sin `UNIQUE`, sin `CHECK`, todas las columnas no-PK son nullable. Volumen: 4 users, 66 instruments, 11 orders, 126 marketdata.
- **Consecuencias**: performance aceptable con el volumen actual (seq scan sobre decenas de filas); documentado qué mejoraría y por qué en [docs/proposed-indexes.sql](../../docs/proposed-indexes.sql). Como no hay `CHECK`, los enums se validan al mapear ORM → dominio.

## ADR-009 — Aritmética decimal con `decimal.js`

- **Decisión**: `decimal.js` en dominio, transformer TypeORM `string ⇄ Decimal`, `string` en contratos/JSON.
- **Alternativas**: enteros en centavos (`bigint`) — válido y rápido, pero hay que convertir en cada borde; `big.js` (más chico, menos API).
- **Consecuencias**: sin errores de redondeo binario; serialización explícita a string con 2 decimales.

## ADR-010 — Saldos calculados desde `orders` en memoria (dominio puro)

- **Decisión**: el repositorio trae las órdenes `FILLED` y `NEW` del usuario; el `Ledger` (puro) calcula todo.
- **Alternativas**: agregación en SQL (`SUM(CASE ...)`) — más eficiente pero la regla vive en SQL y no se testea sin base; tabla de posiciones materializada (DDL).
- **Consecuencias**: O(n órdenes del usuario) por request; testeable al 100% con fakes. Costo promedio requiere orden cronológico de todos modos. A escala: snapshot + eventos.

## ADR-011 — `REJECTED` como 201

- **Decisión**: el endpoint responde 201 con la orden creada en cualquier estado de negocio; 4xx solo para input inválido o recurso inexistente.
- **Consecuencias**: el cliente siempre recibe el `id` persistido; separa "no entendí tu pedido" de "el mercado lo rechazó".

## ADR-013 — Node 26 LTS + NestJS 11 (CommonJS) + Zod para el entorno

- **Contexto**: NestJS 12 (la última) se publica solo como ESM. Funciona en runtime vía `require(esm)`, pero Jest necesita `--experimental-vm-modules` (API experimental incluso en Node 26). Además `@nestjs/config` 12 cambió la validación a *Standard Schema*. Se probó y funcionaba, pero dependía de una API experimental.
- **Decisión** (humana, 2026-11-29): **Node 26 LTS** (`.nvmrc`, `engines`) + **NestJS 11** (CommonJS) + `@nestjs/config` 4 + TypeScript 5.9 (la que trae Nest CLI 11). Entorno validado con **Zod 4** vía `validate: createEnvValidator(schema)` y `skipProcessEnv: true`; un único `.env`.
- **Alternativas**: NestJS 12 + Jest con flag experimental (funcionaba; más superficie de sorpresa); NestJS 12 + Vitest (ESM nativo, pero el prompt pide Jest y los decoradores requieren plugin SWC); Joi (el prompt lo admitía; se eligió Zod por experiencia del equipo y tipos inferidos).
- **Consecuencias**: + toolchain estable, sin flags; + la mayor cantidad de documentación/ejemplos aplica tal cual; + el BFF no puede leer variables no declaradas. − una major atrás de Nest (migrar a 12 a futuro = pasar a ESM o esperar soporte de Jest). − `overrides` de `glob`/`minimatch` para cerrar advisories de tooling de dev.

## ADR-014 — `orders.datetime` en UTC fijando `TZ=UTC` en core-api

- **Contexto**: `orders.datetime` es `TIMESTAMP WITHOUT TIME ZONE`. `pg` lee y escribe ese tipo en la **zona horaria del proceso Node**. Verificado en WU-02 con una consulta de solo lectura: la orden 1 (`2023-07-12 12:11:20`) se lee como `12:11:20Z` con `TZ=UTC` y como `15:11:20Z` con `TZ=America/Argentina/Buenos_Aires`. A-10 exige guardar en UTC.
- **Decisión**: la primera línea ejecutable de `apps/core-api/src/main.ts` fija `process.env.TZ = 'UTC'`. La columna se mapea como `timestamp without time zone` → `Date`.
- **Alternativas**: parser de tipo `pg` (OID 1114) + `pg.defaults.parseInputDatesAsUTC` (dos ajustes globales de `pg`, más fáciles de olvidar); transformer de columna (TypeORM vuelve a convertir a `Date` local después del transformer en columnas `timestamp`); cambiar la columna a `timestamptz` (DDL, prohibido).
- **Consecuencias**: + independiente de la máquina donde corre; + un solo lugar. − los logs de Nest de core-api salen en hora UTC. − los tests que toquen fechas deben correr con `TZ=UTC`: `jest.config.ts` lo fija desde WU-04.

## ADR-015 — Errores de dominio sin depender de contracts + filtro RPC global en core-api

- **Contexto**: las reglas pedían a la vez que los errores de dominio usen los códigos de `libs/contracts` y que `domain/` no importe `libs/contracts` (ESLint lo bloquea). Además, si core-api lanza algo que no es `RpcException`, Nest responde `{ status: 'error', message: 'Internal server error' }` y el código se pierde (verificado en `BaseRpcExceptionFilter`).
- **Decisión** (humana, 2026-11-30, WU-03):
  - `DomainError(code, message, details?)` en `core-api/src/shared/domain`, con `DomainErrorCode` declarado en el dominio y con los mismos nombres que contracts.
  - `DomainErrorRpcFilter` global (capa `interface`, `main.ts`) traduce con `DOMAIN_TO_CONTRACT_CODE: Record<DomainErrorCode, ErrorCode>`: total y tipado, así un código de dominio sin contraparte no compila.
  - Cualquier otro error sale como `{ code: 'INTERNAL_ERROR', message: 'Internal error' }`; el stack se loguea con `pattern` y `traceId`, nunca el payload.
- **Alternativas**: importar contracts desde el dominio (rompe la hexagonal y la regla de ESLint); lanzar `RpcException` desde los casos de uso (acopla la aplicación al transporte); dejar el filtro para WU-07 (los errores de negocio llegarían al BFF como 500 genéricos).
- **Consecuencias**: + el dominio sigue sin saber de transporte; + un solo lugar traduce errores; + el BFF (WU-07) recibe siempre `{ code, message, details? }`. − el nombre de cada código está escrito dos veces (dominio y contracts), con el compilador como red.

## ADR-016 — Transacción de `orders.create`: `UnitOfWork` + lock SQL; sin `Money`

- **Contexto**: crear una orden lee saldos y escribe en la misma transacción, con el lock del usuario (ADR-006). La tabla `users` es del módulo `users` y `orders` no puede importar su infraestructura. `02-domain-model` proponía un VO `Money`.
- **Decisión** (WU-04, 2026-11-30):
  - Puerto `UnitOfWork.run(work)` en `orders/application`, que entrega `{ orders: OrderRepository, users: UserLock }` ligados a la transacción. `TypeOrmUnitOfWork` usa `dataSource.transaction('READ COMMITTED', …)`; el lock es `SELECT id FROM users WHERE id = $1 FOR UPDATE` parametrizado (sin importar `UserOrmEntity`).
  - Orden dentro de la transacción: **lock → leer órdenes → Ledger → política → insert**. Instrumento y precio se leen antes (datos de referencia, no dependen del usuario).
  - Cancelar no toma lock: `UPDATE … WHERE id AND userid AND status IN ('NEW')` es atómico; si no actualiza, una segunda lectura distingue 404 de 409 (A-23).
  - Sin `Money` (decisión humana): `Decimal` directo en dominio; envolverlo no agregaba reglas.
- **Verificación**: un fake de lock por usuario hace que el test de concurrencia falle si la lectura se mueve antes del lock (probado con una mutación). En Neon, dos BUY en paralelo del usuario 4 que juntos superaban el cash quedaron uno `FILLED` y otro `REJECTED`.
- **Alternativas**: `SERIALIZABLE` + reintentos (más código de retry, mismo resultado); `pg_advisory_xact_lock(userId)` (equivalente, sin tocar filas; válido como reemplazo); repositorio de `users` exportado por un módulo `users` (más piezas para una sola sentencia).
- **Consecuencias**: + órdenes del mismo usuario serializadas, usuarios distintos en paralelo; + el dominio no ve transacciones. − la regla "solo NEW se cancela" se expresa también en SQL (comparte la constante `CANCELLABLE_STATUSES`).

## ADR-012 — Referencia de buenas prácticas

- **Decisión** (`aceptado`, cerrado en WU-10): la referencia es la [documentación oficial de NestJS microservices](https://docs.nestjs.com/microservices/basics), aplicada a través de las skills del repo (`.claude/skills/nest-microservice-module`, `functional-test`, `work-unit`). No se buscan referencias externas adicionales.

## ADR-017 — Errores RPC→HTTP en `CoreApiClient`; reglas de orden validadas en ambos lados (WU-07)

- **Contexto**: WU-07 pedía un `RpcToHttpExceptionFilter` y validadores de forma de órdenes en el BFF; WU-06 ya había dejado un `HttpExceptionFilter` global con el formato estándar, y core-api ya valida las órdenes (`parseOrderRequest`, BR-10).
- **Decisión**:
  - **Un solo filtro.** `CoreApiClient` (único punto de salida a core-api: `timeout(5000)`, `traceId`, log con duración) traduce cada falla con `toCoreApiError` + `HTTP_STATUS_BY_CODE` (`libs/common/src/rpc-error`, puro) a `ApiException`, que renderiza el filtro existente. Timeout → 504, error de socket → 503, payload RPC → su código, cualquier otra cosa → 500 sin detalle.
  - **Doble validación con tabla compartida.** `@ValidOrderShape` (`libs/contracts`) rechaza en el BFF las formas inválidas sin llamar a core-api; core-api sigue validando (es el dueño). `libs/contracts/test/order-request-cases.ts` se corre contra el DTO y contra `parseOrderRequest`: mismos veredictos o falla el test. Dinero comparado como dígitos (`BigInt`), nunca como float.
  - **Swagger inline en el BFF**: `libs/contracts` no puede depender de `@nestjs/swagger`; los ejemplos (datos reales del seed) viven en `*.examples.ts` de cada módulo del BFF.
- **Alternativas**: un `RpcToHttpExceptionFilter` aparte (dos filtros, dos lugares donde mirar); validar solo en core-api (cumple el contrato pero cada request mal formado viaja por TCP); plugin de Swagger de Nest CLI sobre los DTOs (no documenta las respuestas, que son interfaces).
- **Consecuencias**: las reglas de forma existen dos veces; la tabla compartida es la red de seguridad. `libs/common` importa solo `@app/contracts/errors` (el barrel cargaría DTOs decorados sin `reflect-metadata`).

## ADR-018 — Alcance: demo local; límite de confianza y mejoras de producción (WU-10)

- **Contexto**: la revisión crítica de WU-10 encontró riesgos que solo existen fuera de una máquina local. El humano confirmó que la solución es una **demo para correr en local**: se documentan como mejoras de producción, sin cambiar código.
- **Decisión**: el límite de confianza es el BFF. core-api **confía** en el `userId` del payload TCP (no autentica al emisor), así que solo debe ser alcanzable por el BFF: en local, `CORE_API_HOST` en loopback.
- **Mejoras de producción** (hallazgos R-1..R-7):
  - R-1: core-api en red privada / sidecar, con mTLS o un token de servicio entre BFF y core-api.
  - R-2: `Idempotency-Key` en `POST /orders` (requiere tabla → DDL, golden rule 9).
  - R-4: `ssl.rejectUnauthorized: true` con la CA de Neon (`sslmode=verify-full`).
  - R-5: IdP (OIDC) o credenciales con hash en lugar de `/auth/token` sin password; rate limiting; `aud`/`iss`; refresh tokens.
  - R-6: con muchas órdenes por usuario, snapshot de saldos/posiciones o tabla de posiciones (DDL) + los índices de `docs/proposed-indexes.sql`.
  - R-7: Swagger solo fuera de producción (o detrás de auth); CORS y `helmet` según el cliente real.
  - Además: outbox/eventos si otra parte necesita enterarse de las órdenes, cache de marketdata, trazas distribuidas (OpenTelemetry), CI con build/lint/test.
- **Alternativas**: implementar R-1/R-7 ahora (código que en local no cambia nada y agrega configuración).
- **Consecuencias**: el README y `DEFENSA.md` los listan como limitaciones conocidas; nada de esto afecta la demo local.

## ADR-019 — Delivery con Docker: un Dockerfile, dos imágenes, compose sin secretos en la imagen (WU-11)

- **Contexto**: para entregar la demo sin pedir Node 26 ni dos terminales. La base sigue siendo Neon (de Cocos): no se agrega un Postgres local ni migraciones (golden rule 9).
- **Decisión** (2026-12-02):
  - `Dockerfile` multi-stage sobre `node:26-alpine`: `build` (npm ci + `nest build`), `deps` (`npm ci --omit=dev`; webpack deja `node_modules` externos) y dos targets finales, `core-api` y `bff`, con `NODE_ENV=production` y usuario `node`.
  - **Sin `.env` en la imagen**: `.dockerignore` excluye `.env*`. `docker-compose.yml` interpola desde el `.env` local y le pasa a cada servicio **solo** las variables que valida: el BFF nunca recibe `DATABASE_URL`. Funciona sin cambiar código porque `ConfigModule.forRoot` valida `{ ...archivo, ...process.env }` (el entorno gana) y un `.env` ausente no es error.
  - **Límite de confianza (ADR-018)**: core-api escucha en `0.0.0.0` *dentro* del contenedor, pero su puerto no se publica (`expose`, no `ports`): solo lo alcanza el BFF por la red de compose. El único puerto publicado es `BFF_PORT`.
  - Healthchecks: core-api, conexión TCP con `node -e`; BFF, `wget /health`. El BFF arranca cuando core-api está healthy.
  - CI construye ambos targets (`docker build --target …`) para que el Dockerfile no se rompa en silencio.
- **Alternativas**: una imagen con los dos procesos (pm2 o script): menos archivos, pero mezcla responsabilidades y rompe el límite de confianza; `env_file: .env` en ambos servicios: más corto, pero le entrega el connection string al BFF.
- **Consecuencias**: + `docker compose up --build` levanta todo con un comando; + imagen sin toolchain ni secretos. − `npm run start:dev:*` sigue siendo el camino de desarrollo (sin hot reload en Docker).
