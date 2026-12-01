import type { PortfolioResponse } from '@app/contracts';

/** Seed user 1 (03-business-rules.md, verified against Neon in WU-05). */
export const PORTFOLIO_EXAMPLE: PortfolioResponse = {
  accountNumber: '10001',
  totalAccountValue: '904784.00',
  availableCash: '627500.00',
  reservedCash: '125500.00',
  positions: [
    {
      instrumentId: 54,
      ticker: 'METR',
      name: 'MetroGAS S.A.',
      quantity: 500,
      lastPrice: '229.50',
      marketValue: '114750.00',
      averageCost: '250.00',
      totalReturnPct: '-8.20',
      dailyReturnPct: '-1.08',
    },
    {
      instrumentId: 47,
      ticker: 'PAMP',
      name: 'Pampa Holding S.A.',
      quantity: 40,
      lastPrice: '925.85',
      marketValue: '37034.00',
      averageCost: '930.00',
      totalReturnPct: '-0.45',
      dailyReturnPct: '0.44',
    },
  ],
};
