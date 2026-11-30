# WU-01 — Monorepo setup

| Estado | Depende de | Commit sugerido |
|---|---|---|
| todo | WU-00 | `chore: scaffold nest monorepo with bff, core-api, contracts and common` |

## Objetivo
Monorepo Nest CLI que compila, linta y testea vacío, con las dos apps arrancando y config validada.

## Criterios de aceptación
- [ ] `nest-cli.json` en modo monorepo con `apps/bff`, `apps/core-api`, `libs/contracts`, `libs/common`
- [ ] Path aliases `@app/contracts`, `@app/common` en `tsconfig.json` y Jest `moduleNameMapper`
- [ ] `apps/core-api` arranca como microservicio TCP en `CORE_API_HOST:CORE_API_PORT` (sin HTTP)
- [ ] `apps/bff` arranca HTTP en `BFF_PORT` y registra `ClientsModule` hacia core-api
- [ ] `@nestjs/config` + Joi: cada app valida **solo sus** variables y falla al arrancar si falta una
- [ ] `.env.example` con todas las claves y placeholders (`DATABASE_URL=postgresql://USER:PASSWORD@HOST/DB?sslmode=require`)
- [ ] Scripts: `start:dev:bff`, `start:dev:core`, `build`, `lint`, `test`
- [ ] ESLint + Prettier; regla `no-restricted-imports` que impide `typeorm`/`pg` en `apps/bff` y `@nestjs/platform-express` en `apps/core-api`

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
- [ ] `npm run build`
- [ ] `npm run lint`
- [ ] `npm test` (pasa con 0 tests o un smoke test de config)
- [ ] Arrancar ambas apps sin `.env` → error claro de validación

## Notas / resultado
