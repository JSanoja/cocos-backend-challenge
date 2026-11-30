# WU-07 — BFF: endpoints

| Estado | Depende de | Commit sugerido |
|---|---|---|
| todo | WU-03, WU-04, WU-05, WU-06 | `feat(bff): expose portfolio, instruments, orders and health endpoints` |

## Objetivo
Exponer por HTTP todos los casos de uso, con validación, mapeo de errores y Swagger.

## Criterios de aceptación
- [ ] Endpoints de RFC §5 implementados
- [ ] `ValidationPipe` global (`whitelist`, `forbidNonWhitelisted`, `transform`) + validadores custom: `size` XOR `amount`, `price` según `type`, CASH_* sin decimales
- [ ] `CoreApiClient` que envuelve `ClientProxy.send` con `timeout(5000)` y propaga `traceId`
- [ ] `RpcToHttpExceptionFilter` según tabla de `coding-standards.md` (timeout → 504, conexión → 503)
- [ ] `POST /orders` → 201 también para `REJECTED`
- [ ] `/health` público: estado BFF + `health.ping` a core-api (que hace `SELECT 1`)
- [ ] Swagger en `/docs` con ejemplos de request/response
- [ ] Lint confirma que el BFF no importa `typeorm`/`pg`

## Archivos afectados
- `apps/bff/src/{portfolio,instruments,orders,health}/**`
- `apps/bff/src/core-api-client/**`
- `libs/common/src/{filters,rpc-error}/**`

## Fuera de alcance
- Rate limiting, CORS productivo.

## Checklist de verificación
- [ ] `npm run build` / `lint` / `test`
- [ ] Smoke manual: levantar ambas apps y llamar `/health` y `/portfolio`

## Notas / resultado
