# WU-11 — Docker (delivery)

| Estado | Depende de | Commit sugerido |
|---|---|---|
| done | WU-10 | `build(docker): add dockerfile and compose for local delivery` |

## Objetivo
Levantar BFF + core-api con un solo comando (`docker compose up --build`), sin instalar Node y sin meter secretos en la imagen. Fuera del plan original: pedido por el humano después de WU-10.

## Criterios de aceptación
- [x] `Dockerfile` multi-stage con targets `core-api` y `bff`; runtime sin devDependencies, `NODE_ENV=production`, usuario no root
- [x] `.dockerignore` excluye `.env*`, `node_modules`, `dist`, `.git`, `DEFENSA.md`
- [x] `docker-compose.yml`: cada servicio recibe solo sus variables (el BFF **no** recibe `DATABASE_URL`); core-api sin puerto publicado; BFF espera a core-api healthy
- [x] Sin cambios de código: la config acepta variables de `process.env` sin `.env` (verificado corriendo los `main.js` con `node_modules` de producción)
- [x] CI construye ambos targets
- [x] README: "Getting started" con dos opciones (A: local con Node, B: Docker) y pasos comunes (`.env`, probar); ADR-019; A-32
- [x] `docker compose up --build` → `GET /health` 200 (levantado por el humano en Docker fuera del WSL; smoke desde WSL)

## Archivos afectados
- `Dockerfile`, `.dockerignore`, `docker-compose.yml` — nuevos
- `.github/workflows/ci.yml` — job `docker`
- `README.md` — sección Docker
- `.claude/discovery/04-architecture-decisions.md` — ADR-019
- `.claude/discovery/05-assumptions.md` — A-32
- `.claude/work-units/README.md` — tablero

## Fuera de alcance
- Postgres local / seed propio (la base es la de Neon, golden rule 9)
- Hot reload dentro de Docker; publicar imágenes en un registry

## Checklist de verificación
- [x] `npm run build`
- [x] `npm run lint`
- [x] `npm test`
- [x] Golden rules revisadas (sin DDL, sin secretos, sin float, userId del JWT)

## Notas / resultado
- Simulación sin Docker (2026-12-02): `npm ci --omit=dev` en un directorio aparte + `dist/` recién compilado. core-api con `CORE_API_HOST=0.0.0.0` por entorno (pisa el `.env`) → `listening on tcp://0.0.0.0:4101`; BFF sin `.env`, solo variables de entorno → `/health` `{"bff":"up","coreApi":"up","db":"up"}`, `/auth/token` (10004) + `GET /portfolio` 200, `/docs` 200. Solo lecturas en Neon.
- Verificación (2026-12-02): `npm run build` OK · `npm run lint` OK · `npm test` 32 suites / 346 tests OK. Pendiente: `docker compose up --build` en la máquina del humano (Docker corre fuera del WSL).
- Smoke contra Docker (2026-12-02, sin apps Node locales corriendo): `/health` 200 `{"bff":"up","coreApi":"up","db":"up"}`; token 10004 → `GET /portfolio` 200, `GET /orders` 200; `/docs` 200; puerto 4001 cerrado en el host (core-api no publicado). Solo lecturas.

### Cierre (2026-12-02)
- `npm run build` OK (ambas apps) · `npm run lint` OK · `npm test` 32 suites / 346 tests OK.
- Golden rules contra el diff: sin cambios de código; sin DDL ni migraciones (no hay Postgres local); sin secretos (`.env*` en `.dockerignore`, compose solo interpola nombres; `DATABASE_URL` solo llega a core-api); `.env` y `DEFENSA.md` siguen ignorados por git; userId/decimales sin tocar.
- Desvío: el plan original terminaba en WU-10; WU-11 se agregó a pedido del humano. Verificación con Docker real hecha por el humano (Docker corre fuera del WSL), smoke desde WSL.
- Follow-up: el job `docker` del CI se valida recién en el primer push/PR.
