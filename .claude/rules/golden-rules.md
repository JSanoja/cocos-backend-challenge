# Golden rules (innegociables)

Si una tarea obliga a romper una de estas reglas: **frenar y preguntar**.

1. **Nunca commitear ni pushear.** Nada que escriba historial o remoto (`commit`, `push`, `tag`, `reset`, `rebase`, `merge`…). Solo `git status` / `git diff`. Al cerrar una WU se *propone* el commit.
2. **El BFF nunca importa TypeORM, `pg` ni entidades; core-api nunca expone HTTP.** Se comunican solo vía `libs/contracts`.
3. **Dinero siempre decimal, nunca `float`.** `decimal.js` en dominio; `string` en contratos y respuestas JSON; `numeric` de `pg` llega como string y se convierte con un transformer.
4. **El `userId` sale del claim `sub` del JWT, nunca del body, query ni URL.**
5. **Sin secretos en código.** Todo por `.env`, validado al arrancar (fail fast).
6. **Toda regla de negocio tiene un test funcional** (caso de uso + fakes, sin I/O).
7. **Todo supuesto va a `discovery/05-assumptions.md`; toda decisión, a un ADR** en `discovery/04-architecture-decisions.md`.
8. **Una work unit a la vez.** No se avanza sin criterios de aceptación en verde y OK humano.
9. **La base de Neon es de Cocos: nada de DDL** (`CREATE/ALTER/DROP`), `synchronize: false`, `migrationsRun: false`, sin migraciones automáticas. Las únicas escrituras permitidas son las que generan los endpoints (insertar órdenes, actualizar estado a `CANCELLED`).
10. **El connection string nunca sale del `.env`**: no se imprime, no se loguea, no va a docs, tests ni Postman. Claude no lee `.env`.
11. **Una orden `REJECTED` no es un error HTTP**: es un resultado de negocio válido (201). Un 4xx es input inválido.
12. **El enunciado manda.** Si el prompt, el RFC o una WU lo contradicen, se señala antes de implementar.
13. **Nada se marca `done` sin haber corrido `build`, `lint` y `test`** y pegado el resultado en la WU.
