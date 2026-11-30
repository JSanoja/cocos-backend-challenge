---
description: Verificar y cerrar la work unit en curso con commit sugerido
argument-hint: WU-XX
---

Cerrá la work unit $ARGUMENTS siguiendo el skill `work-unit`, pasos 4 y 5.

1. Corré `npm run build`, `npm run lint` y `npm test`. Si algo falla, no la cierres: mostrame el error.
2. Revisá las golden rules contra `git diff`.
3. Tildá los criterios de aceptación cumplidos y marcala `done` (archivo y tablero).
4. Dame: resumen, desvíos, follow-ups, **mensaje de commit sugerido** (Conventional Commits) y lista de archivos.
5. **No ejecutes `git commit` ni `git push`.**
