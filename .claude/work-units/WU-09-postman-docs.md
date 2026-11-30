# WU-09 — Postman + Swagger

| Estado | Depende de | Commit sugerido |
|---|---|---|
| todo | WU-07 | `docs(postman): add collection and local environment` |

## Objetivo
Colección navegable que demuestra cada caso del enunciado sin leer código.

## Criterios de aceptación
- [ ] `postman/cocos-challenge.postman_collection.json` con carpetas Auth / Portfolio / Instruments / Orders / Health
- [ ] `postman/local.postman_environment.json` con `baseUrl`, `token` (vacío), sin secretos
- [ ] `/auth/token` con test script que guarda `token`; el resto con `Authorization: Bearer {{token}}` a nivel colección
- [ ] Requests: MARKET BUY por cantidad, por monto, LIMIT BUY, LIMIT SELL, SELL, rechazo por fondos, rechazo por acciones, monto < 1 acción, 400 por input inválido, CASH_IN, CASH_OUT, cancelación (OK y 409), búsqueda por ticker/nombre/ambos
- [ ] Cada request con descripción y ejemplo de respuesta guardado
- [ ] Swagger `/docs` revisado y consistente con la colección

## Archivos afectados
- `postman/**`, decoradores Swagger en `apps/bff/src/**`

## Fuera de alcance
- Newman en CI.

## Checklist de verificación
- [ ] JSON válido (`node -e "JSON.parse(require('fs').readFileSync(...))"`)
- [ ] `grep` de `neon.tech` / `postgresql://` en `postman/` → vacío

## Notas / resultado
