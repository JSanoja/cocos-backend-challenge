import type { PortfolioResponse, PositionDto } from '@app/contracts';
import { toFixed2, toFixed2OrNull } from '../../../shared/interface/decimal-format';
import type { Position } from '../domain/portfolio-valuation';
import type { Portfolio } from '../application/get-portfolio.use-case';

const presentPosition = (position: Position): PositionDto => ({
  instrumentId: position.instrumentId,
  ticker: position.ticker,
  name: position.name,
  quantity: position.quantity,
  lastPrice: toFixed2OrNull(position.lastPrice),
  marketValue: toFixed2OrNull(position.marketValue),
  averageCost: toFixed2(position.averageCost),
  totalReturnPct: toFixed2OrNull(position.totalReturnPct),
  dailyReturnPct: toFixed2OrNull(position.dailyReturnPct),
});

/** RFC §6.1. */
export const presentPortfolio = ({ user, valuation }: Portfolio): PortfolioResponse => ({
  accountNumber: user.accountNumber,
  totalAccountValue: toFixed2(valuation.totalAccountValue),
  availableCash: toFixed2(valuation.availableCash),
  reservedCash: toFixed2(valuation.reservedCash),
  positions: valuation.positions.map(presentPosition),
});
