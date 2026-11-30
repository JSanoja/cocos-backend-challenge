---
name: nest-microservice-module
description: Agregar un módulo de dominio nuevo a apps/core-api y exponerlo en el BFF — pattern en libs/contracts, DTOs, caso de uso con puertos, repositorio TypeORM, controller @MessagePattern, endpoint HTTP y test funcional.
---

# Agregar un módulo (core-api + BFF)

Ejemplo: módulo `foo` con el pattern `foo.get`.

## 1. Contrato (`libs/contracts/src/foo/`)
- `foo.patterns.ts`: `export const FOO_PATTERNS = { GET: 'foo.get' } as const;`
- `get-foo.request.ts`: clase con `class-validator`. **Sin `userId`.**
- `get-foo.rpc.ts`: tipo del payload RPC `{ userId: number; traceId: string } & GetFooRequest`.
- `foo.response.ts`: tipo de respuesta; montos como `string`.
- Exportar todo desde `libs/contracts/src/index.ts`.

## 2. Dominio (`apps/core-api/src/modules/foo/domain/`)
- Entidades/VOs y reglas puras. Solo TS + `decimal.js`. Errores de dominio: `new DomainError(code, message, details?)` de `shared/domain/domain-error.ts`, con un `DomainErrorCode` propio (domain no importa contracts). Si hace falta un código nuevo: agregarlo a `DomainErrorCode`, a `ERROR_CODES` de contracts y a `DOMAIN_TO_CONTRACT_CODE` del filtro RPC (ADR-015).

## 3. Aplicación (`.../foo/application/`)
- Puerto: `export interface FooRepository { ... }` + `export const FOO_REPOSITORY = Symbol('FOO_REPOSITORY');`
- `GetFooUseCase` con `@Inject(FOO_REPOSITORY)`; un método `execute(input)`.

## 4. Infraestructura (`.../foo/infrastructure/`)
- `foo.orm-entity.ts` con `@Entity({ name: '<tabla real>' })` y `@Column({ name: '<columna real>' })`. Nunca `synchronize`.
- `typeorm-foo.repository.ts implements FooRepository`; mapper ORM → dominio.

## 5. Interfaz (`.../foo/interface/foo.controller.ts`)
```ts
@Controller()
export class FooController {
  constructor(private readonly getFoo: GetFooUseCase) {}
  @MessagePattern(FOO_PATTERNS.GET)
  handle(@Payload() payload: GetFooRpc) { return this.getFoo.execute(payload); }
}
```
- `foo.module.ts`: `TypeOrmModule.forFeature([FooOrmEntity])`, `{ provide: FOO_REPOSITORY, useClass: TypeOrmFooRepository }`. Registrar en `app.module.ts`.

## 6. BFF (`apps/bff/src/foo/`)
- Controller HTTP con `@CurrentUser()`; arma `{ userId, traceId, ...dto }` y llama `coreApi.send(FOO_PATTERNS.GET, payload)`.
- Decoradores Swagger. Nada de TypeORM.

## 7. Test funcional
- Seguir skill `functional-test`: fake `InMemoryFooRepository implements FooRepository` en `apps/core-api/test/fakes/`.

## Checklist
- [ ] Pattern solo definido en contracts
- [ ] Dominio sin imports de Nest/TypeORM
- [ ] Columnas mapeadas con nombres reales
- [ ] `build`, `lint`, `test` en verde
