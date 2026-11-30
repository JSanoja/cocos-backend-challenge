export type InstrumentTypeDto = 'ACCIONES' | 'MONEDA';

export interface InstrumentSearchItemDto {
  id: number;
  ticker: string;
  name: string;
  type: InstrumentTypeDto;
  /** `close` of the latest market day, 2 decimals; null when there is no market data. */
  lastPrice: string | null;
  /** Market day of `lastPrice` (`YYYY-MM-DD`). */
  priceDate: string | null;
  /** `(close − previousClose) / previousClose · 100`, 2 decimals; null when not computable. */
  dailyReturnPct: string | null;
}

export interface InstrumentSearchResponse {
  items: InstrumentSearchItemDto[];
  total: number;
  limit: number;
  offset: number;
}
