# 04 — Architecture Decision Records

Formato corto: Contexto · Decisión · Alternativas · Consecuencias. Estado: `aceptado` (2026-11-29, junto con RFC-001) salvo ADR-012 (pendiente). ADR-005 y ADR-008 se revisan en WU-02 contra el esquema real.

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

## ADR-004 — TypeORM mapeando tablas existentes, sin sync ni migraciones

- **Decisión**: entidades con `@Entity({ name })` y `@Column({ name })` sobre columnas reales; `synchronize: false`, `migrationsRun: false`, sin carpeta de migraciones.
- **Alternativas**: Prisma (`db pull`), Kysely/`pg` crudo.
- **Consecuencias**: el ORM nunca toca el esquema; consultas de agregación y lock con QueryBuilder.

## ADR-005 — Conexión a Neon

- **Decisión**: `url: DATABASE_URL` (con `sslmode=require`) + `ssl: { rejectUnauthorized: false }` si `DB_SSL=true`; `extra: { max: 5, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 }`; `retryAttempts`/`retryDelay` de `TypeOrmModule` para cold start.
- **Por qué `rejectUnauthorized: false`**: Neon usa certificados públicos válidos, pero en Windows/Node el CA bundle puede variar; para el challenge priorizamos que levante. **En producción**: `rejectUnauthorized: true` + CA explícito.
- **Pendiente WU-02**: confirmar si la URL es la *pooled* (`-pooler`) y si `SELECT ... FOR UPDATE` dentro de transacción funciona igual (sí en modo transacción).

## ADR-006 — Concurrencia: lock pesimista por usuario

- **Decisión**: `orders.create` en transacción; primer statement `SELECT id FROM users WHERE id = :userId FOR UPDATE`; luego leer órdenes, calcular `Ledger`, decidir estado, insertar.
- **Alternativas**: `SERIALIZABLE` + retry; advisory locks (`pg_advisory_xact_lock(userId)`); lock optimista con versión (requiere columna → DDL).
- **Consecuencias**: serializa solo órdenes del mismo usuario; simple de explicar. Advisory lock sería equivalente y no toca filas — se menciona como alternativa válida.

## ADR-007 — JWT en el BFF, `/auth/token` sin password

- **Decisión**: `@nestjs/jwt` + `passport-jwt`, guard global, `@Public()`. Token emitido por email o accountNumber de un usuario existente.
- **Consecuencias**: el dominio nunca ve tokens, solo `userId` confiable. El endpoint es un **atajo de demo**: cualquiera que sepa un email obtiene un token. En producción: IdP OIDC o credenciales con hash, rate limit, refresh tokens, `aud`/`iss`.

## ADR-008 — No modificar el esquema; índices como propuesta

- **Contexto**: el enunciado permite cambios; la base es de Cocos y compartida.
- **Decisión**: cero DDL. `docs/proposed-indexes.sql` (no se ejecuta) con:
  - `orders (userid, status)`, `orders (userid, instrumentid)`, `marketdata (instrumentid, date DESC)`,
  - `pg_trgm` + GIN sobre `instruments (ticker, name)` para `ILIKE '%q%'`.
  - Opcional: columna `rejection_reason`, `CHECK` sobre enums.
- **Consecuencias**: performance aceptable con el volumen actual; documentado qué mejoraría.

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

## ADR-012 — Referencia de buenas prácticas

- Canal Tech Vision (Irénée Ajeneza): **pendiente** buscar repos/artículos públicos; si no se encuentran, se sigue la [documentación oficial de NestJS microservices](https://docs.nestjs.com/microservices/basics). Se citará qué se tomó.
