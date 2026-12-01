# WU-10 — README, DEFENSA y revisión crítica

| Estado | Depende de | Commit sugerido |
|---|---|---|
| todo | WU-01..WU-09 | `docs: add readme and ai-assisted workflow section` |

## Objetivo
Repo listo para entregar y defender.

## Criterios de aceptación
- [ ] `README.md` (inglés): setup, variables, arquitectura (mermaid), endpoints, tests, Postman, supuestos/decisiones (links a `.claude/discovery/`), sección "AI-assisted workflow"
- [ ] `DEFENSA.md` (español, **ignorado por git**, verificado con `git check-ignore DEFENSA.md` antes de crearlo) con los 7 apartados del prompt y ≥ 25 preguntas con respuesta
- [ ] Revisión crítica tipo evaluador de Cocos: hallazgos, severidad y corrección aplicada o justificada
- [ ] Todos los supuestos en `confirmado` o `descartado`; todos los ADRs en estado final

## Archivos afectados
- `README.md`, `DEFENSA.md` (no se commitea), `.claude/discovery/*`

## Fuera de alcance
- Funcionalidad nueva.

## Checklist de verificación
- [ ] `npm run build` / `lint` / `test`
- [ ] `git status` no lista `DEFENSA.md` ni `.env`

## Notas / resultado

### Follow-ups heredados

- **De WU-09 — `ticker: null` al cancelar**: `PATCH /orders/:id/cancel` responde `order.ticker: null`, mientras `POST /orders` y `GET /orders` traen el ticker. Corregir en core-api (el caso de cancelación devuelve la orden sin su instrumento) + test funcional, y actualizar `CANCEL_ORDER_EXAMPLE` (`apps/bff/src/orders/orders.examples.ts`) y el ejemplo guardado de *Orders → Cancelar orden NEW* en la colección de Postman.
