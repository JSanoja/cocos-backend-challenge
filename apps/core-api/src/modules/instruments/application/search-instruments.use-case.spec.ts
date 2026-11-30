import { InMemoryInstrumentRepository } from '../../../../test/fakes/in-memory-instrument.repository';
import { InMemoryMarketPriceReader } from '../../../../test/fakes/in-memory-market-price.reader';
import {
  BMA,
  BPAT,
  IRCP,
  IRSA,
  LOMA,
  PAMP,
  PATA,
  PGR,
  SEED_INSTRUMENTS,
  SEED_MARKET_PRICES,
} from '../../../../test/fixtures/instruments';
import { DomainError } from '../../../shared/domain/domain-error';
import type { InstrumentSearchInput } from '../domain/instrument-search-criteria';
import { SearchInstrumentsUseCase } from './search-instruments.use-case';

describe('SearchInstrumentsUseCase', () => {
  let prices: InMemoryMarketPriceReader;
  let useCase: SearchInstrumentsUseCase;

  beforeEach(() => {
    prices = new InMemoryMarketPriceReader(SEED_MARKET_PRICES);
    useCase = new SearchInstrumentsUseCase(
      new InMemoryInstrumentRepository(SEED_INSTRUMENTS),
      prices,
    );
  });

  const tickersOf = async (input: InstrumentSearchInput): Promise<string[]> =>
    (await useCase.execute(input)).items.map(({ instrument }) => instrument.ticker);

  describe('matching (BR-12)', () => {
    it('should find an instrument by its ticker, ignoring case', async () => {
      expect(await tickersOf({ ticker: 'pamp' })).toEqual([PAMP.ticker]);
    });

    it('should find an instrument by part of its name, ignoring case', async () => {
      expect(await tickersOf({ name: 'holding' })).toEqual([PAMP.ticker]);
    });

    it('should match the free text against ticker or name', async () => {
      // PAMP and PATA by ticker, BPAT by ticker and name ("Banco Patagonia").
      expect(await tickersOf({ q: 'pa' })).toEqual([BPAT.ticker, PAMP.ticker, PATA.ticker]);
    });

    it('should require every given filter to match when ticker and name are combined', async () => {
      // "pat" alone matches BPAT and PATA; only BPAT is a "banco".
      expect(await tickersOf({ ticker: 'pat', name: 'banco' })).toEqual([BPAT.ticker]);
    });

    it('should return an empty page when nothing matches', async () => {
      const result = await useCase.execute({ q: 'zzz' });

      expect(result).toEqual({ items: [], total: 0, limit: 20, offset: 0 });
      expect(prices.calls).toEqual([]);
    });

    it.each(['%', '_'])(
      'should treat "%s" as a literal character, not a wildcard',
      async (wildcard) => {
        expect(await tickersOf({ q: wildcard })).toEqual([]);
      },
    );
  });

  describe('cash instrument (A-11)', () => {
    it('should never return ARS, by name or by ticker', async () => {
      expect(await tickersOf({ q: 'pesos' })).toEqual([]);
      expect(await tickersOf({ ticker: 'ARS' })).toEqual([]);
    });
  });

  describe('ordering and pagination', () => {
    it('should put the exact ticker first even when another ticker sorts before it', async () => {
      // IRCP is "IRSA Propiedades Comerciales" and sorts before IRSA alphabetically.
      expect(await tickersOf({ q: 'irsa' })).toEqual([IRSA.ticker, IRCP.ticker]);
    });

    it('should page an alphabetical result and report the total before paging', async () => {
      // "a" matches the 9 non-cash fixtures: BMA BPAT IRCP IRSA LOMA METR PAMP PATA PGR.
      const result = await useCase.execute({ q: 'a', offset: 2, limit: 3 });

      expect(result.items.map(({ instrument }) => instrument.ticker)).toEqual([
        IRCP.ticker,
        IRSA.ticker,
        LOMA.ticker,
      ]);
      expect(result).toMatchObject({ total: 9, limit: 3, offset: 2 });
    });
  });

  describe('prices', () => {
    it('should attach the latest close and the daily return of each instrument', async () => {
      const [pamp] = (await useCase.execute({ ticker: 'PAMP' })).items;

      expect(pamp.price?.date).toBe('2023-07-14');
      expect(pamp.price?.close.toFixed(2)).toBe('925.85');
      expect(pamp.price?.dailyReturnPct()?.toFixed(2)).toBe('0.44');
    });

    it('should return an instrument without market data with no price (PGR)', async () => {
      const result = await useCase.execute({ ticker: 'PGR' });

      expect(result.items).toEqual([{ instrument: PGR, price: null }]);
    });

    it('should read the prices of the whole page in a single lookup', async () => {
      await useCase.execute({ q: 'banco' });

      expect(prices.calls).toEqual([[BMA.id, BPAT.id]]);
    });
  });

  describe('validation (Q-06)', () => {
    it('should reject a search without any criterion', async () => {
      await expect(useCase.execute({ limit: 10 })).rejects.toMatchObject({
        constructor: DomainError,
        code: 'VALIDATION_ERROR',
      });
    });

    it('should reject a page size above 100', async () => {
      await expect(useCase.execute({ q: 'pa', limit: 101 })).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        details: { field: 'limit' },
      });
    });
  });
});
