# CLAUDE.md — Cocos Capital Backend Challenge

Punto de entrada para Claude Code (y para cualquier persona que quiera entender cómo se trabajó este repo con IA).

## Qué es

Solución al [Cocos Capital Backend Challenge](challenge.md): portfolio, búsqueda de activos y envío/cancelación de órdenes sobre una PostgreSQL (Neon) **que ya existe y es de Cocos**.

```
Postman ──HTTP + Bearer JWT──▶ apps/bff ──TCP (@nestjs/microservices)──▶ apps/core-api ──TypeORM──▶ PostgreSQL (Neon)
```

- `apps/bff` — único punto HTTP. JWT, validación de DTOs, mapeo de errores RPC→HTTP, Swagger. **No conoce la base.**
- `apps/core-api` — microservicio TCP. Dueño de la base, entidades, reglas de negocio. **No expone HTTP.**
- `libs/contracts` — patterns de mensajes y DTOs compartidos.
- `libs/common` — filtros RPC, logger, config.

## Antes de hacer cualquier cosa

1. Leé [.claude/rules/golden-rules.md](.claude/rules/golden-rules.md). Son innegociables.
2. Leé el RFC: [.claude/rfc/RFC-001-cocos-backend.md](.claude/rfc/RFC-001-cocos-backend.md).
3. Mirá qué work unit está `in-progress` en [.claude/work-units/README.md](.claude/work-units/README.md). **Una WU a la vez.**

## Mapa de `.claude/`

| Ruta | Para qué |
|---|---|
| `settings.json` | Permisos: deny a todo lo que escribe historial git y a leer `.env` |
| `rules/golden-rules.md` | Reglas innegociables |
| `rules/architecture.md` | Límites BFF/core-api y dependencias permitidas entre capas |
| `rules/coding-standards.md` | Naming, DTOs, errores, decimales, logs |
| `rfc/RFC-001-cocos-backend.md` | Diseño de la solución (documento paraguas) |
| `discovery/01..05` | Análisis del enunciado, modelo de dominio, reglas con ejemplos, ADRs, supuestos |
| `work-units/` | Plan de ejecución, una WU por archivo |
| `skills/` | Procedimientos reutilizables (agregar módulo, ejecutar WU, test funcional) |
| `commands/` | Slash commands: `/wu-start`, `/wu-close`, `/review` |

## Comandos (se completan en WU-01)

```bash
npm install
npm run start:dev core-api   # microservicio TCP
npm run start:dev bff        # HTTP en BFF_PORT, Swagger en /docs
npm run build
npm run lint
npm test
```

## Flujo de trabajo

discovery → RFC → work unit → implementación → verificación (`build`, `lint`, `test`) → commit **sugerido** (lo ejecuta el humano).

## Referencias

- Enunciado: [challenge.md](challenge.md)
- Esquema de referencia: [docs/reference/database.sql](docs/reference/database.sql) (copia del repo público del challenge; el esquema real se verifica en WU-02)
