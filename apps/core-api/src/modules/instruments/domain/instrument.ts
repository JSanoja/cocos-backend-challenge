export const INSTRUMENT_TYPES = ['ACCIONES', 'MONEDA'] as const;
export type InstrumentType = (typeof INSTRUMENT_TYPES)[number];

/** Tradable asset (`ACCIONES`) or currency (`MONEDA`, only ARS: cash transfers). */
export interface Instrument {
  readonly id: number;
  readonly ticker: string;
  readonly name: string;
  readonly type: InstrumentType;
}

export const isInstrumentType = (value: unknown): value is InstrumentType =>
  INSTRUMENT_TYPES.includes(value as InstrumentType);

export const isCashInstrument = (instrument: Instrument): boolean => instrument.type === 'MONEDA';
