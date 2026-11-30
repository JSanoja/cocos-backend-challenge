# WU-01 — Monorepo setup

| Estado | Depende de | Commit sugerido |
|---|---|---|
| done | WU-00 | `chore: scaffold nest monorepo with bff, core-api, contracts and common` |

## Objetivo
Monorepo Nest CLI que compila, linta y testea vacío, con las dos apps arrancando y config validada.

## Criterios de aceptación
- [x] `nest-cli.json` en modo monorepo con `apps/bff`, `apps/core-api`, `libs/contracts`, `libs/common`
- [x] Path aliases `@app/contracts`, `@app/common` en `tsconfig.json` y Jest `moduleNameMapper`
- [x] `apps/core-api` arranca como microservicio TCP en `CORE_API_HOST:CORE_API_PORT` (sin HTTP)
- [x] `apps/bff` arranca HTTP en `BFF_PORT` y registra `ClientsModule` hacia core-api
- [x] `@nestjs/config` + **Zod** (ADR-013): cada app valida **solo sus** variables y falla al arrancar si falta una
- [x] `.env.example` con todas las claves y placeholders (`DATABASE_URL=postgresql://USER:PASSWORD@HOST/DB?sslmode=require`)
- [x] Scripts: `start:dev:bff`, `start:dev:core`, `build`, `lint`, `test`
- [x] ESLint + Prettier; regla `no-restricted-imports` que impide `typeorm`/`pg` en `apps/bff` y `@nestjs/platform-express` en `apps/core-api`

## Archivos afectados
- `package.json`, `nest-cli.json`, `tsconfig*.json`, `.eslintrc.js`/`eslint.config.mjs`, `.prettierrc`, `jest.config.ts`
- `apps/bff/src/{main.ts,app.module.ts,config/}`
- `apps/core-api/src/{main.ts,app.module.ts,config/}`
- `libs/contracts/src/{index.ts,patterns.ts,errors.ts}`
- `libs/common/src/index.ts`
- `.env.example`

## Fuera de alcance
- TypeORM, entidades, endpoints, JWT.

## Checklist de verificación
- [x] `npm run build`
- [x] `npm run lint`
- [x] `npm test` (pasa con 0 tests o un smoke test de config)
- [x] Arrancar ambas apps sin `.env` → error claro de validación

## Notas / resultado

### Plan (2026-11-29)
Entorno: Node 24.21, npm 11.19, Nest CLI como devDependency (no global). NestJS 11.

1. **Scaffold a mano** (no `nest new`: crea subcarpeta, hace `git init` y trae boilerplate que después hay que borrar). `package.json`, `nest-cli.json` (`monorepo: true`, proyectos `bff`, `core-api`, `contracts`, `common`), `tsconfig.json` + `tsconfig.build.json` por app/lib, aliases `@app/contracts` / `@app/common`. Builder: el default del monorepo (webpack), que resuelve los aliases sin plugins extra.
2. **Dependencias solo de WU-01**: `@nestjs/{common,core,microservices,platform-express,config}`, `joi`, `rxjs`, `reflect-metadata`, `class-validator`, `class-transformer`. Dev: `@nestjs/{cli,schematics,testing}`, `typescript`, `jest`, `ts-jest`, `@types/{node,jest}`, `eslint` 9 (flat config) + `typescript-eslint` + `eslint-config-prettier`, `prettier`. TypeORM/pg/decimal.js van en WU-02; jwt/passport/swagger en WU-06/07.
3. **Config con validación incremental**: cada app tiene `config/env.validation.ts` (Joi, `abortEarly: false`) y valida solo lo que usa *hoy*. core-api: `CORE_API_HOST`, `CORE_API_PORT`. bff: `BFF_PORT`, `CORE_API_HOST`, `CORE_API_PORT`. `DATABASE_URL`/`DB_SSL` se suman en WU-02 y `JWT_*` en WU-06. `.env.example` lista **todas** las claves desde ya.
4. **core-api**: `NestFactory.createMicroservice` con `Transport.TCP`; un `HealthController` mínimo con `@MessagePattern('health.ping')` → `{ status: 'up' }` (sin DB) para probar el canal TCP.
5. **bff**: `NestFactory.create`, `ClientsModule.registerAsync` (token `CORE_API_CLIENT`) leyendo host/puerto de config, `GET /health` mínimo que hace `send('health.ping')` con `timeout(3000)`. *Adelanto chico de WU-07; ahí se completa con DB y mapeo de errores.*
6. **libs/contracts**: `patterns.ts` (todos los patterns del RFC §5 como constantes), `errors.ts` (códigos de error + tipo `RpcErrorPayload`). **libs/common**: solo `index.ts` + `createEnvValidation()` helper compartido (sin código especulativo).
7. **ESLint**: flat config con `no-restricted-imports` → en `apps/bff/**` prohíbe `typeorm`, `@nestjs/typeorm`, `pg`, `**/core-api/**`; en `apps/core-api/**` prohíbe `@nestjs/platform-express`, `**/bff/**`; en `**/domain/**` prohíbe `@nestjs/*`, `typeorm`, `class-validator`. Prettier.
8. **Jest**: config raíz con `moduleNameMapper` de aliases. Smoke tests: `env.validation.spec.ts` por app (falla si falta variable / pasa con válidas / rechaza puerto no numérico).
9. **Scripts**: `start:dev:bff`, `start:dev:core`, `start:bff`, `start:core`, `build` (ambas apps), `lint`, `format`, `test`, `test:cov`.
10. **Verificar**: `npm run build`, `npm run lint`, `npm test`; arrancar cada app con variables vacías → error Joi legible; arrancar ambas con env de ejemplo inline (sin `.env`) y `curl /health` → `{ bff: up, coreApi: up }`.

### Archivos a crear
- `package.json`, `package-lock.json`, `nest-cli.json`, `tsconfig.json`, `tsconfig.build.json`, `eslint.config.mjs`, `.prettierrc`, `jest.config.ts`, `.env.example`
- `apps/core-api/{tsconfig.app.json, src/main.ts, src/app.module.ts, src/config/env.validation.ts(+spec), src/health/health.controller.ts}`
- `apps/bff/{tsconfig.app.json, src/main.ts, src/app.module.ts, src/config/env.validation.ts(+spec), src/core-api-client/core-api-client.module.ts, src/health/health.controller.ts}`
- `libs/contracts/{tsconfig.lib.json, src/index.ts, src/patterns.ts, src/errors.ts}`
- `libs/common/{tsconfig.lib.json, src/index.ts, src/config/create-env-validation.ts}`
- `.claude/work-units/WU-01-monorepo-setup.md`, `README.md` (tablero)

### Resultado de la implementación (2026-11-29)

**Stack final** (ADR-013): Node **26 LTS** (`.nvmrc`, `engines >=26`) · **NestJS 11** (CommonJS) · `@nestjs/config` 4 · TypeScript **5.9.3** (la que trae Nest CLI 11) · Zod 4 · Jest 30 sin flags · ESLint 9.

**Historial de decisiones dentro de la WU** (queda como evidencia del proceso)
1. Se arrancó con NestJS 12 + TS 6.0 + Joi. `@nestjs/config` 12 ya no aceptaba Joi en `validationSchema` (pide *Standard Schema*).
2. Decisión humana: **Zod** en vez de Joi.
3. Hallazgo: **NestJS 12 es ESM-only**. Runtime OK (Node `require(esm)`), pero Jest necesita `--experimental-vm-modules` (API experimental también en Node 26, verificado en la doc).
4. Decisión humana: **opción B — Node 26 LTS + NestJS 11 (CJS)**, para no depender de APIs experimentales y quedar en la versión más documentada. Reinstalación limpia (`node_modules` + lockfile regenerados).

**Desvíos respecto del plan original**
- **Validación con Zod vía `validate`**: `@nestjs/config` 4 espera un schema tipo Joi en `validationSchema`, así que Zod entra por `validate: createEnvValidator(schema)` (`libs/common`). Reporta todas las variables inválidas, **no muestra valores** (pueden ser secretos), una faltante dice `is required`. `z.object` descarta claves no declaradas y `skipProcessEnv: true` hace que `ConfigService` no sirva nada más → el BFF no "ve" `DATABASE_URL` (test con `ConfigModule` real).
- **Un solo ambiente** (decisión humana): `.env` (secreto, ignorado) + `.env.example` (commiteable). Se redujo el deny de `settings.json` a `Read(./.env)` (cambio hecho por el humano).
- **`overrides` en `package.json`**: Nest CLI 11 y Jest 30 traían `glob` 10/13 y `minimatch` 9/10 con advisories moderados (solo tooling de dev, no runtime). Se fuerzan `glob ^14.0.7` y `minimatch ^11.0.9` → `npm audit` 0. Build y tests verificados después del override.
- `tsconfig`: `rootDir` y `baseUrl` en `./` (el plugin `tsconfig-paths` del webpack del CLI 11 necesita `baseUrl`), `module/moduleResolution: nodenext`, `isolatedModules: true` → tipos en firmas decoradas con `import type` (en `coding-standards.md`).
- `GET /health` del BFF responde **503** cuando core-api está caído, para que un orquestador lo detecte.

**Verificación (Node 24.21 local; el humano migra a 26)**
| Check | Resultado |
|---|---|
| `npm run build` | ✅ webpack compiló bff y core-api |
| `npm run lint` | ✅ 0 problemas |
| `npm test` | ✅ 3 suites, 9 tests, sin flags ni warnings |
| Reglas de límites | ✅ archivos temporales con `typeorm` en bff, `platform-express` en core-api y `@nestjs/common` en `domain/` → 3 errores `no-restricted-imports` (archivos borrados) |
| Arranque sin variables | ✅ `BFF_PORT: is required`, `CORE_API_HOST: is required`, … |
| Valor inválido | ✅ `CORE_API_PORT=not-a-port` → error sin mostrar el valor |
| Smoke TCP | ✅ `GET /health` → `200 {"bff":"up","coreApi":"up"}`; core-api detenido → `503 {"bff":"up","coreApi":"down"}` |
| `npm audit` | ✅ 0 vulnerabilidades |
| `.env.example` | ✅ versionado; `.env` ignorado (`git check-ignore`) |

**Follow-ups**
- Re-correr `npm ci && npm run build && npm test` una vez instalado Node 26.
- `@parcel/watcher` (dependencia de `jest --watch`) tiene install script sin aprobar; solo afecta `test:watch`.
