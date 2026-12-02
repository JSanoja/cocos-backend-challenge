# Work units

Una **work unit (WU)** es la unidad mínima de trabajo que se puede verificar y commitear sola. Se ejecutan **de a una**, en orden, con OK humano entre cada una.

## Tablero

| WU | Título | Estado |
|---|---|---|
| [WU-00](WU-00-discovery.md) | Discovery + RFC | done |
| [WU-01](WU-01-monorepo-setup.md) | Monorepo setup | done |
| [WU-02](WU-02-typeorm-neon-mapping.md) | TypeORM + Neon + inspección de esquema | done |
| [WU-03](WU-03-core-api-instruments.md) | core-api: instruments | done |
| [WU-04](WU-04-core-api-orders.md) | core-api: orders | done |
| [WU-05](WU-05-core-api-portfolio.md) | core-api: portfolio | done |
| [WU-06](WU-06-bff-auth-jwt.md) | BFF: auth JWT | done |
| [WU-07](WU-07-bff-endpoints.md) | BFF: endpoints | done |
| [WU-08](WU-08-functional-tests.md) | Tests funcionales (cierre de cobertura) | done |
| [WU-09](WU-09-postman-docs.md) | Postman + Swagger | done |
| [WU-10](WU-10-final-review.md) | README, DEFENSA, revisión crítica | done |
| [WU-11](WU-11-docker.md) | Docker (delivery) | done |

## Ciclo de vida

```
todo ──/wu-start──▶ in-progress ──build+lint+test verdes + OK humano──▶ done
```

1. **Start**: leer la WU, sus dependencias y las reglas; marcar `in-progress`; escribir el plan en la sección *Notas*.
2. **Implementar** solo lo que está en *Archivos afectados*. Si aparece algo fuera de alcance, va a *Notas* como follow-up.
3. **Verificar**: correr el checklist y pegar el resultado resumido.
4. **Cerrar**: marcar `done`, actualizar este tablero, proponer commit (Conventional Commits) y lista de archivos. **No ejecutar el commit.**

## Plantilla

```markdown
# WU-XX — Título

| Estado | Depende de | Commit sugerido |
|---|---|---|
| todo | WU-YY | `feat(scope): ...` |

## Objetivo
Una o dos frases: qué valor deja esta WU.

## Criterios de aceptación
- [ ] AC-1 verificable (comando, test o request concreto)

## Archivos afectados
- `ruta/archivo.ts` — qué cambia

## Fuera de alcance
- ...

## Checklist de verificación
- [ ] `npm run build`
- [ ] `npm run lint`
- [ ] `npm test`
- [ ] Golden rules revisadas (sin DDL, sin secretos, sin float, userId del JWT)

## Notas / resultado
Plan, decisiones tomadas durante la WU, salida de verificación.
```
