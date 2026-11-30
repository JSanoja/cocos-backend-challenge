import { Inject, Injectable } from '@nestjs/common';
import type { Decimal } from 'decimal.js';
import { CLOCK, type Clock } from '../../../shared/application/clock';
import { DomainError } from '../../../shared/domain/domain-error';
import { Ledger } from '../../../shared/domain/ledger/ledger';
import {
  INSTRUMENT_REPOSITORY,
  isCashInstrument,
  MARKET_PRICE_READER,
  type Instrument,
  type InstrumentRepository,
  type MarketPriceReader,
} from '../../instruments/application';
import type { Order } from '../domain/order';
import { decideOrder } from '../domain/order-policy';
import {
  parseOrderRequest,
  type OrderRequest,
  type OrderRequestInput,
} from '../domain/order-request';
import type { RejectionReason } from '../domain/rejection-reason';
import { UNIT_OF_WORK, type UnitOfWork } from './unit-of-work';

export interface CreateOrderCommand extends OrderRequestInput {
  /** From the JWT `sub`, never from the body (golden rule 4). */
  userId: number;
}

export interface CreateOrderResult {
  order: Order;
  instrument: Instrument;
  /** Only when `order.status === 'REJECTED'` (not persisted, A-08). */
  rejectionReason: RejectionReason | null;
}

/**
 * Sends an order (R-03..R-09). Input errors are DomainErrors (400/404); a valid order
 * the market does not accept is persisted as REJECTED and returned (golden rule 11).
 */
@Injectable()
export class CreateOrderUseCase {
  constructor(
    @Inject(INSTRUMENT_REPOSITORY) private readonly instruments: InstrumentRepository,
    @Inject(MARKET_PRICE_READER) private readonly prices: MarketPriceReader,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(command: CreateOrderCommand): Promise<CreateOrderResult> {
    const request = parseOrderRequest(command);
    const instrument = await this.resolveInstrument(request);
    const lastClose = await this.lastCloseFor(request, instrument);

    return this.unitOfWork.run(async (tx) => {
      // Lock first, then read: two orders of the same user never see the same balance (ADR-006).
      if (!(await tx.users.lock(command.userId))) {
        throw new DomainError('USER_NOT_FOUND', `User ${command.userId} not found`);
      }
      const ledger = Ledger.from(await tx.orders.findByUser(command.userId));
      const decision = decideOrder(request, ledger, lastClose);

      const order = await tx.orders.insert({
        userId: command.userId,
        instrumentId: instrument.id,
        side: request.side,
        type: decision.type,
        status: decision.status,
        size: decision.size,
        price: decision.price,
        datetime: this.clock.now(),
      });
      return { order, instrument, rejectionReason: decision.rejectionReason };
    });
  }

  private async resolveInstrument(request: OrderRequest): Promise<Instrument> {
    if (request.kind === 'CASH') {
      const cash = await this.instruments.findCashInstrument();
      if (cash === null) {
        throw new Error('The MONEDA/ARS instrument is missing from the database');
      }
      return cash;
    }
    const instrument = await this.instruments.findById(request.instrumentId);
    if (instrument === null) {
      throw new DomainError(
        'INSTRUMENT_NOT_FOUND',
        `Instrument ${request.instrumentId} not found`,
        {
          instrumentId: request.instrumentId,
        },
      );
    }
    if (isCashInstrument(instrument)) {
      // I-04: pesos move only with CASH_IN / CASH_OUT.
      throw new DomainError(
        'VALIDATION_ERROR',
        'BUY and SELL are not allowed on a MONEDA instrument',
        {
          field: 'instrumentId',
        },
      );
    }
    return instrument;
  }

  /** Only MARKET trades use the last close; read before the transaction (reference data). */
  private async lastCloseFor(
    request: OrderRequest,
    instrument: Instrument,
  ): Promise<Decimal | null> {
    if (request.kind !== 'TRADE' || request.type !== 'MARKET') {
      return null;
    }
    const latest = await this.prices.getLatest([instrument.id]);
    return latest.get(instrument.id)?.close ?? null;
  }
}
