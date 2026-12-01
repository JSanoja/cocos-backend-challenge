# Arquitectura — límites y dependencias permitidas

## Procesos

| App | Transporte | Responsabilidad | Prohibido |
|---|---|---|---|
| `apps/bff` | HTTP (Express) | Auth JWT, validación de forma (DTO), mapeo RPC→HTTP, Swagger, `/health` | TypeORM, `pg`, entidades, reglas de negocio |
| `apps/core-api` | TCP (`@MessagePattern`) | Reglas de negocio, persistencia, transacciones | Controladores HTTP, `@nestjs/platform-express`, JWT |

## Librerías

| Lib | Contenido | Puede importar |
|---|---|---|
| `libs/contracts` | Constantes de patterns (`orders.create`…), DTOs de request/response (solo tipos y `class-validator`), códigos de error | nada interno (solo `class-validator`/`class-transformer`) |
| `libs/common` | Filtro de excepciones RPC, `RpcErrorMapper`, logger, helpers de config | `libs/contracts` |

## Capas dentro de cada módulo de `core-api`

```
modules/<modulo>/
  domain/          # entidades de dominio, value objects, reglas puras, errores de dominio
  application/     # casos de uso + puertos (interfaces de repositorios)
  infrastructure/  # entidades TypeORM, repositorios que implementan los puertos, mappers
  interface/       # controllers @MessagePattern, mapeo contrato <-> caso de uso
```

### Dependencias permitidas (la flecha = "puede importar")

```
interface ──▶ application ──▶ domain
infrastructure ──▶ application (puertos) ──▶ domain
interface ──▶ libs/contracts
```

- `domain` **no importa** Nest, TypeORM, `class-validator` ni `libs/contracts`. Solo TS + `decimal.js`.
- `application` no importa TypeORM. Los puertos son interfaces + tokens de inyección.
- `infrastructure` es la única capa que conoce TypeORM.
- Entre módulos: solo vía `application` (puertos/casos de uso exportados), nunca `infrastructure` de otro módulo. Cada módulo publica su API en `application/index.ts` (ej. `instruments/application/index.ts`: puertos, tokens, tipos) y los demás importan **solo** de ahí.

## Módulos de core-api

| Módulo | Patterns | Notas |
|---|---|---|
| `instruments` | `instruments.search` | Lectura; incluye último precio |
| `marketdata` (dentro de `instruments` o propio) | — | Puerto `MarketPriceReader` usado por orders y portfolio |
| `orders` | `orders.create`, `orders.cancel`, `orders.list` | Transacción + lock por usuario |
| `portfolio` | `portfolio.get` | Usa el `Ledger` de dominio (cash + holdings) |
| `users` | `users.findByIdentifier` | Para `/auth/token` |
| `health` | `health.ping` | Ping + `SELECT 1` |

El cálculo de saldos (`Ledger`) es dominio compartido entre `orders` y `portfolio`: vive en `core-api/src/shared/domain/ledger` y es puro.

## Errores cruzando el límite

- `domain` lanza `DomainError` (`core-api/src/shared/domain/domain-error.ts`) con un `DomainErrorCode` **propio** (no importa `libs/contracts`).
- `DomainErrorRpcFilter` (`core-api/src/shared/interface/`, global en `main.ts`) lo convierte en `{ code, message, details? }` con el mapa `Record<DomainErrorCode, ErrorCode>`: un código de dominio sin equivalente en contracts **no compila** (ADR-015). Cualquier otro error → `INTERNAL_ERROR` sin mensaje interno; se loguea con `pattern` y `traceId`.
- BFF: `CoreApiClient` (único punto de salida a core-api) mapea `code` → HTTP con `HTTP_STATUS_BY_CODE` (`libs/common/src/rpc-error`) según la tabla de `coding-standards.md`; timeout TCP → 504, core caído → 503. El `HttpExceptionFilter` global renderiza `{ statusCode, code, message, details?, traceId }` (ADR-017).
