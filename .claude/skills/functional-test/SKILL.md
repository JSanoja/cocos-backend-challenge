---
name: functional-test
description: Escribir un test funcional (Jest) de un caso de uso de core-api usando fakes en memoria que implementan los mismos puertos — sin base, sin red, sin Nest TestingModule salvo que haga falta.
---

# Test funcional de un caso de uso

**Funcional** = se ejercita el caso de uso real de punta a punta (validación → dominio → persistencia) reemplazando solo el I/O por fakes que implementan los puertos. No se mockean métodos internos.

## Pasos
1. **Fakes** en `apps/core-api/test/fakes/`: clases `InMemoryXRepository implements XRepository` con un array interno y helpers `seed(...)` / `all()`. `FakeUnitOfWork` ejecuta el callback directo. `FixedClock` para `datetime`.
2. **Builders** en `apps/core-api/test/builders/`: `anOrder().filled().buy(47, 50, '930').build()`, `aMarketPrice(47, '925.85', '921.80')`. Los montos se pasan como string.
3. **Arrange** con datos de negocio legibles (preferir los ejemplos de `03-business-rules.md`).
4. **Act**: `await useCase.execute({ userId, ... })`.
5. **Assert** sobre el **resultado** y sobre el **estado del fake** (qué orden quedó persistida, con qué `status`, `size`, `price`). Comparar decimales con `.toString()` o `Decimal.eq`.

## Plantilla

```ts
describe('CreateOrderUseCase', () => {
  let orders: InMemoryOrderRepository;
  let useCase: CreateOrderUseCase;

  beforeEach(() => {
    orders = new InMemoryOrderRepository();
    const instruments = new InMemoryInstrumentRepository([PAMP, ARS]);
    const prices = new InMemoryMarketPriceReader([aMarketPrice(PAMP.id, '925.85', '921.80')]);
    useCase = new CreateOrderUseCase(orders, instruments, prices, new FakeUnitOfWork(), new FixedClock());
  });

  it('should reject a BUY when available cash is insufficient', async () => {
    orders.seed(aCashIn(USER, '1000'));

    const result = await useCase.execute({ userId: USER, instrumentId: PAMP.id, side: 'BUY', type: 'MARKET', size: 10 });

    expect(result.status).toBe('REJECTED');
    expect(result.rejectionReason).toBe('INSUFFICIENT_FUNDS');
    expect(orders.all()).toContainEqual(expect.objectContaining({ status: 'REJECTED', size: 10 }));
  });
});
```

## Reglas
- Nombre del test en lenguaje de negocio: `should <resultado> when <condición>`.
- Un comportamiento por test. Sin `any`. Sin `setTimeout`.
- Si para testear necesitás mockear un método privado, el diseño está mal: extraé la regla al dominio.
