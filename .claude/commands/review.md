---
description: Revisión crítica de los cambios actuales como evaluador de Cocos
---

Revisá `git diff` (o el repo completo si no hay diff) como si fueras el evaluador técnico de Cocos Capital.

Buscá, en este orden:
1. Violaciones de `.claude/rules/golden-rules.md`.
2. Bugs de negocio contra `.claude/discovery/03-business-rules.md` (cash, reservas, costo promedio, por monto, estados).
3. Concurrencia y transacciones (lock por usuario, cancelación atómica).
4. Precisión decimal (cualquier `number` usado para dinero).
5. Límites de arquitectura (`architecture.md`): imports prohibidos entre apps y capas.
6. Seguridad: `userId` desde input, secretos o connection string en código/logs.
7. Reglas sin test funcional.

Para cada hallazgo: archivo:línea, severidad (alta/media/baja), por qué importa y la corrección propuesta. No apliques cambios sin mi OK.
