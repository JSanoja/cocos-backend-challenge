import { InMemoryInstrumentRepository } from '../../../../test/fakes/in-memory-instrument.repository';
import { InMemoryMarketPriceReader } from '../../../../test/fakes/in-memory-market-price.reader';
import { InMemoryOrderRepository } from '../../../../test/fakes/in-memory-order.repository';
import { InMemoryUserRepository } from '../../../../test/fakes/in-memory-user.repository';
import { aCashIn, anOrder } from '../../../../test/builders/order.builder';
import {
  BMA,
  METR,
  PAMP,
  PGR,
  SEED_INSTRUMENTS,
  SEED_MARKET_PRICES,
} from '../../../../test/fixtures/instruments';
import { EMPTY_USER, SEED_ORDERS, SEED_USER } from '../../../../test/fixtures/orders';
import { SEED_USERS } from '../../../../test/fixtures/users';
import { DomainError } from '../../../shared/domain/domain-error';
import { presentPortfolio } from '../interface/portfolio.presenter';
import { GetPortfolioUseCase } from './get-portfolio.use-case';

/** Users 2 and 3 have no orders in the seed: each test gives them its own. */
const OTHER_USER = 2;
const ANOTHER_USER = 3;

describe('GetPortfolioUseCase', () => {
  let orders: InMemoryOrderRepository;
  let prices: InMemoryMarketPriceReader;
  let useCase: GetPortfolioUseCase;

  beforeEach(() => {
    orders = new InMemoryOrderRepository().seed(...SEED_ORDERS);
    prices = new InMemoryMarketPriceReader(SEED_MARKET_PRICES);
    useCase = new GetPortfolioUseCase(
      new InMemoryUserRepository(SEED_USERS),
      orders,
      new InMemoryInstrumentRepository(SEED_INSTRUMENTS),
      prices,
    );
  });

  const portfolioOf = async (userId: number) => presentPortfolio(await useCase.execute({ userId }));

  describe('seed user 1 (03-business-rules.md)', () => {
    it('should value the account at 904 784.00 with 627 500.00 available to trade (BR-01, BR-02, BR-06)', async () => {
      expect(await portfolioOf(SEED_USER)).toMatchObject({
        accountNumber: '10001',
        totalAccountValue: '904784.00',
        availableCash: '627500.00',
        reservedCash: '125500.00',
      });
    });

    it('should list PAMP and METR with market value, average cost and returns (BR-03..BR-05)', async () => {
      expect((await portfolioOf(SEED_USER)).positions).toEqual([
        {
          instrumentId: METR.id,
          ticker: 'METR',
          name: METR.name,
          quantity: 500,
          lastPrice: '229.50',
          marketValue: '114750.00',
          averageCost: '250.00',
          totalReturnPct: '-8.20',
          dailyReturnPct: '-1.08',
        },
        {
          instrumentId: PAMP.id,
          ticker: 'PAMP',
          name: PAMP.name,
          quantity: 40,
          lastPrice: '925.85',
          marketValue: '37034.00',
          averageCost: '930.00',
          totalReturnPct: '-0.45',
          dailyReturnPct: '0.44',
        },
      ]);
    });

    it('should leave the BMA −10 position out of the list and the total, and report it (A-03)', async () => {
      const { valuation } = await useCase.execute({ userId: SEED_USER });

      expect(valuation.positions.map((position) => position.ticker)).not.toContain(BMA.ticker);
      expect(valuation.excluded).toEqual([
        { instrumentId: BMA.id, quantity: -10, reason: 'NEGATIVE_QUANTITY' },
      ]);
      // The BMA sale is real money: it stays in net cash (Q-01).
      expect(valuation.netCash.toFixed(2)).toBe('753000.00');
    });

    it('should read the prices of every open position in a single lookup', async () => {
      await useCase.execute({ userId: SEED_USER });

      expect(prices.calls).toEqual([[PAMP.id, METR.id]]);
    });
  });

  it('should return zero cash and no positions for a user without orders', async () => {
    expect(await portfolioOf(EMPTY_USER)).toEqual({
      accountNumber: '10004',
      totalAccountValue: '0.00',
      availableCash: '0.00',
      reservedCash: '0.00',
      positions: [],
    });
  });

  it('should list a position without market data with null prices and keep it out of the total (A-25)', async () => {
    orders.seed(
      aCashIn(OTHER_USER, 10_000),
      anOrder({ userId: OTHER_USER, instrumentId: PGR.id, side: 'BUY', size: 10, price: '5.00' }),
      anOrder({ userId: OTHER_USER, instrumentId: PAMP.id, side: 'BUY', size: 2, price: '900.00' }),
    );

    const portfolio = await portfolioOf(OTHER_USER);

    // 10 000 − 50 − 1 800 = 8 150 cash, + 2 · 925.85 PAMP; PGR adds nothing.
    expect(portfolio.totalAccountValue).toBe('10001.70');
    expect(portfolio.positions.find((position) => position.ticker === 'PGR')).toEqual({
      instrumentId: PGR.id,
      ticker: 'PGR',
      name: PGR.name,
      quantity: 10,
      lastPrice: null,
      marketValue: null,
      averageCost: '5.00',
      totalReturnPct: null,
      dailyReturnPct: null,
    });
  });

  it('should drop a fully sold position silently and keep the proceeds in cash', async () => {
    orders.seed(
      aCashIn(ANOTHER_USER, 10_000),
      anOrder({
        userId: ANOTHER_USER,
        instrumentId: PAMP.id,
        side: 'BUY',
        size: 10,
        price: '900.00',
      }),
      anOrder({
        userId: ANOTHER_USER,
        instrumentId: PAMP.id,
        side: 'SELL',
        size: 10,
        price: '950.00',
      }),
    );

    const { valuation } = await useCase.execute({ userId: ANOTHER_USER });

    expect(valuation.positions).toEqual([]);
    expect(valuation.excluded).toEqual([]);
    expect(valuation.totalAccountValue.toFixed(2)).toBe('10500.00');
  });

  it('should keep listing shares reserved by a pending LIMIT SELL, they are still owned', async () => {
    orders.seed(
      aCashIn(ANOTHER_USER, 10_000),
      anOrder({
        userId: ANOTHER_USER,
        instrumentId: PAMP.id,
        side: 'BUY',
        size: 10,
        price: '900.00',
      }),
      anOrder({
        userId: ANOTHER_USER,
        instrumentId: PAMP.id,
        side: 'SELL',
        type: 'LIMIT',
        status: 'NEW',
        size: 10,
        price: '1000.00',
      }),
    );

    const portfolio = await portfolioOf(ANOTHER_USER);

    expect(portfolio.positions).toMatchObject([{ ticker: 'PAMP', quantity: 10 }]);
    // 1 000 cash + 10 · 925.85; a LIMIT SELL reserves shares, not cash.
    expect(portfolio).toMatchObject({ totalAccountValue: '10258.50', reservedCash: '0.00' });
  });

  it('should ignore CANCELLED and REJECTED orders', async () => {
    orders.seed(
      aCashIn(OTHER_USER, 5_000),
      anOrder({
        userId: OTHER_USER,
        instrumentId: PAMP.id,
        side: 'BUY',
        status: 'CANCELLED',
        type: 'LIMIT',
        size: 5,
        price: '900.00',
      }),
      anOrder({
        userId: OTHER_USER,
        instrumentId: PAMP.id,
        side: 'BUY',
        status: 'REJECTED',
        size: 50,
        price: '925.85',
      }),
    );

    expect(await portfolioOf(OTHER_USER)).toMatchObject({
      totalAccountValue: '5000.00',
      availableCash: '5000.00',
      positions: [],
    });
  });

  it('should use weighted average cost for total return (BR-04, BR-05)', async () => {
    orders.seed(
      aCashIn(OTHER_USER, 100_000),
      anOrder({ userId: OTHER_USER, instrumentId: PAMP.id, side: 'BUY', size: 10, price: '800.00' }),
      anOrder({ userId: OTHER_USER, instrumentId: PAMP.id, side: 'BUY', size: 30, price: '900.00' }),
      anOrder({ userId: OTHER_USER, instrumentId: PAMP.id, side: 'SELL', size: 20, price: '950.00' }),
    );

    const portfolio = await portfolioOf(OTHER_USER);

    // avg = (10 · 800 + 30 · 900) / 40 = 875, unchanged by the SELL; (925.85 − 875) / 875 = 5.81 %.
    // A plain average of the prices (850) would give 8.92 %.
    expect(portfolio.positions).toEqual([
      expect.objectContaining({
        ticker: 'PAMP',
        quantity: 20,
        averageCost: '875.00',
        marketValue: '18517.00',
        totalReturnPct: '5.81',
      }),
    ]);
    // 100 000 − 8 000 − 27 000 + 19 000 = 84 000 cash, + 18 517.
    expect(portfolio.totalAccountValue).toBe('102517.00');
  });

  it('should leave out and report a holding on an instrument missing from the catalog', async () => {
    const UNKNOWN_INSTRUMENT = 9999;
    orders.seed(
      aCashIn(OTHER_USER, 1_000),
      anOrder({
        userId: OTHER_USER,
        instrumentId: UNKNOWN_INSTRUMENT,
        side: 'BUY',
        size: 5,
        price: '10.00',
      }),
    );

    const { valuation } = await useCase.execute({ userId: OTHER_USER });

    expect(valuation.positions).toEqual([]);
    expect(valuation.excluded).toEqual([
      { instrumentId: UNKNOWN_INSTRUMENT, quantity: 5, reason: 'UNKNOWN_INSTRUMENT' },
    ]);
    // The money paid is still gone from cash: 1 000 − 50.
    expect(valuation.netCash.toFixed(2)).toBe('950.00');
  });

  it('should fail with USER_NOT_FOUND for a user that does not exist', async () => {
    await expect(useCase.execute({ userId: 99 })).rejects.toMatchObject({
      constructor: DomainError,
      code: 'USER_NOT_FOUND',
    });
  });
});
