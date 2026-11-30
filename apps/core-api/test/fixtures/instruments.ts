import { Decimal } from 'decimal.js';
import type { Instrument } from '../../src/modules/instruments/domain/instrument';
import { MarketPrice } from '../../src/modules/instruments/domain/market-price';

/** Real rows of the Cocos seed (ids, tickers and names verified against Neon in WU-02). */
export const PGR: Instrument = {
  id: 3,
  ticker: 'PGR',
  name: 'Phoenix Global Resources',
  type: 'ACCIONES',
};
export const PATA: Instrument = {
  id: 6,
  ticker: 'PATA',
  name: 'Importadora y Exportadora de la Patagonia',
  type: 'ACCIONES',
};
export const IRCP: Instrument = {
  id: 10,
  ticker: 'IRCP',
  name: 'IRSA Propiedades Comerciales S.A.',
  type: 'ACCIONES',
};
export const BPAT: Instrument = {
  id: 19,
  ticker: 'BPAT',
  name: 'Banco Patagonia',
  type: 'ACCIONES',
};
export const BMA: Instrument = {
  id: 31,
  ticker: 'BMA',
  name: 'Banco Macro S.A.',
  type: 'ACCIONES',
};
export const LOMA: Instrument = {
  id: 45,
  ticker: 'LOMA',
  name: 'Loma Negra S.A.',
  type: 'ACCIONES',
};
export const IRSA: Instrument = {
  id: 46,
  ticker: 'IRSA',
  name: 'IRSA Inversiones y Representaciones S.A.',
  type: 'ACCIONES',
};
export const PAMP: Instrument = {
  id: 47,
  ticker: 'PAMP',
  name: 'Pampa Holding S.A.',
  type: 'ACCIONES',
};
export const METR: Instrument = { id: 54, ticker: 'METR', name: 'MetroGAS S.A.', type: 'ACCIONES' };
export const ARS: Instrument = { id: 66, ticker: 'ARS', name: 'PESOS', type: 'MONEDA' };

export const SEED_INSTRUMENTS: Instrument[] = [
  PGR,
  PATA,
  IRCP,
  BPAT,
  BMA,
  LOMA,
  IRSA,
  PAMP,
  METR,
  ARS,
];

export const aMarketPrice = (
  instrumentId: number,
  close: string,
  previousClose: string | null,
  date = '2023-07-14',
): MarketPrice =>
  new MarketPrice(
    instrumentId,
    new Decimal(close),
    previousClose === null ? null : new Decimal(previousClose),
    date,
  );

/**
 * Real 2023-07-14 closes (WU-02 inspection). The 2023-07-13 PAMP row only exists to
 * prove the reader picks the latest day. PGR has no market data (H-04).
 */
export const SEED_MARKET_PRICES: MarketPrice[] = [
  aMarketPrice(PAMP.id, '921.80', null, '2023-07-13'),
  aMarketPrice(PAMP.id, '925.85', '921.80'),
  aMarketPrice(METR.id, '229.50', '232.00'),
  aMarketPrice(BMA.id, '1502.80', '1520.25'),
  aMarketPrice(LOMA.id, '734.65', '734.35'),
];
