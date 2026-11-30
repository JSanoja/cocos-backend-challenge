---
name: work-unit
description: Ejecutar una work unit de .claude/work-units de punta a punta — leer, planear, implementar, verificar y cerrar con commit sugerido (sin commitear). Usar al empezar o retomar cualquier WU-XX.
---

# Ejecutar una work unit

## 1. Leer
1. `.claude/rules/golden-rules.md`, `architecture.md`, `coding-standards.md`.
2. La WU completa y las WUs de las que depende (deben estar `done`; si no, frenar).
3. Las secciones del RFC y de discovery que la WU referencia (BR-xx, A-xx, ADR-xxx).

## 2. Planear
1. Marcar la WU `in-progress` en su archivo y en `work-units/README.md`.
2. Escribir en *Notas* un plan de 3–8 pasos y la lista de archivos que se van a tocar.
3. Si un criterio es ambiguo o contradice el enunciado → preguntar antes de codificar.

## 3. Implementar
- Solo los archivos de *Archivos afectados*. Lo que surja fuera de alcance va a *Notas → Follow-ups*.
- Tests funcionales junto con el código (skill `functional-test`).
- Supuesto nuevo → `05-assumptions.md`. Decisión nueva → ADR en `04-architecture-decisions.md`.

## 4. Verificar
```bash
npm run build
npm run lint
npm test
```
- Revisar golden rules: sin DDL/`synchronize`, sin secretos, sin `float` para dinero, `userId` solo desde JWT, BFF sin TypeORM.
- `git status` / `git diff --stat` para confirmar el alcance.
- Pegar en *Notas* un resumen de la salida (pass/fail, cantidad de tests).

## 5. Cerrar
1. Tildar criterios de aceptación; marcar `done` en la WU y el tablero.
2. Responder al humano con: resumen, desvíos, follow-ups, **commit sugerido** (Conventional Commits) y lista de archivos.
3. **No ejecutar `git commit`/`push`.** Esperar OK para la siguiente WU.
