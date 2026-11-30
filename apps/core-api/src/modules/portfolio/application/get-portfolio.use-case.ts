import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '../../../shared/domain/domain-error';
import { Ledger } from '../../../shared/domain/ledger/ledger';
import {
  INSTRUMENT_REPOSITORY,
  MARKET_PRICE_READER,
  type InstrumentRepository,
  type MarketPriceReader,
} from '../../instruments/application';
import { ORDER_REPOSITORY, type UserOrdersReader } from '../../orders/application';
import { USER_REPOSITORY, type User, type UserRepository } from '../../users/application';
import {
  openInstrumentIds,
  valuePortfolio,
  type PortfolioValuation,
} from '../domain/portfolio-valuation';

export interface GetPortfolioQuery {
  userId: number;
}

export interface Portfolio {
  user: User;
  valuation: PortfolioValuation;
}

/**
 * `portfolio.get`: balances always come from `orders` through the same Ledger that
 * validates new orders (ADR-010). A plain read, no lock: a portfolio is a snapshot.
 */
@Injectable()
export class GetPortfolioUseCase {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(ORDER_REPOSITORY) private readonly orders: UserOrdersReader,
    @Inject(INSTRUMENT_REPOSITORY) private readonly instruments: InstrumentRepository,
    @Inject(MARKET_PRICE_READER) private readonly prices: MarketPriceReader,
  ) {}

  async execute({ userId }: GetPortfolioQuery): Promise<Portfolio> {
    const user = await this.users.findById(userId);
    if (user === null) {
      throw new DomainError('USER_NOT_FOUND', `User ${userId} not found`);
    }

    const ledger = Ledger.from(await this.orders.findByUser(userId));
    const ids = openInstrumentIds(ledger);
    // One query each, whatever the number of positions (no N+1).
    const [instruments, prices] = await Promise.all([
      this.instruments.findByIds(ids),
      this.prices.getLatest(ids),
    ]);

    return {
      user,
      valuation: valuePortfolio(
        ledger,
        new Map(instruments.map((instrument) => [instrument.id, instrument])),
        prices,
      ),
    };
  }
}
