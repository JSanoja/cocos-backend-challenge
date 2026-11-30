# WU-00 — Discovery + RFC

| Estado | Depende de | Commit sugerido |
|---|---|---|
| done | — | `docs(claude): add discovery, RFC-001, rules and work units` |

## Objetivo
Entender el enunciado, fijar reglas de trabajo y dejar un plan aprobable antes de escribir código.

## Criterios de aceptación
- [x] `.claude/` organizada según el mapa de `CLAUDE.md`
- [x] `settings.json` con deny de comandos git que escriben historial y de lectura de `.env`
- [x] RFC-001 con arquitectura, API, reglas, riesgos y plan
- [x] Discovery 01–05 con hallazgos de `database.sql`, ejemplos numéricos y supuestos numerados
- [x] Preguntas Q-01..Q-11 respondidas por el humano (todas con la recomendación) y supuestos pasados a `confirmado`
- [ ] ~~Esquema real de Neon comparado con `database.sql`~~ → movido a WU-02 (requiere `.env`)

## Archivos afectados
- `CLAUDE.md`, `.gitignore`, `.claude/**`, `docs/reference/database.sql`

## Fuera de alcance
- Código de aplicación.

## Checklist de verificación
- [x] `git check-ignore -v .env DEFENSA.md prompt-cocos-challenge.md .claude/settings.local.json` → los 4 ignorados por `.gitignore`
- [x] `git status` no lista `prompt-cocos-challenge.md`

## Notas / resultado
- `database.sql` descargado del repo público y guardado como referencia.
- Hallazgos relevantes: columnas en minúscula, `marketdata.date`, posición −10 en BMA del usuario 1, PGR/IRCP sin precio.
- 2026-11-29: Q-01..Q-11 aprobadas con la recomendación; RFC-001 aprobado. `prompt-cocos-challenge.md` se agrega a `.gitignore` (no se publica).
