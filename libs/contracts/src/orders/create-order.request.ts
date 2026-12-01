import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsPositive, Matches, Max } from 'class-validator';
import type { AuthenticatedRpcMeta } from '../rpc';
import {
  MAX_ORDER_SIZE,
  ORDER_SIDES,
  ORDER_TYPES,
  type OrderSideDto,
  type OrderTypeDto,
} from './order-vocabulary';
import { ValidOrderShape } from './order-shape';

/** Plain positive decimal, at most 2 decimals: "1500", "1500.5", "1500.50". */
export const DECIMAL_2_PATTERN = /^\d+(\.\d{1,2})?$/;

/** Money may arrive as a JSON number; it travels as a string (golden rule 3). */
const toDecimalString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'number' ? String(value) : value;

/**
 * POST /orders body (RFC §5.1). Field rules on each property plus the cross-field rules
 * of `@ValidOrderShape` (exactly one of size/amount, LIMIT ⇔ price, CASH_* only whole
 * `amount`): a bad shape is a 400 in the BFF, without calling core-api. core-api checks
 * them again (BR-10). No `userId`: it comes from the JWT.
 */
@ValidOrderShape()
export class CreateOrderRequest {
  /** Ignored for CASH_IN / CASH_OUT: cash always uses the MONEDA instrument. */
  @IsOptional()
  @IsInt()
  @IsPositive()
  instrumentId?: number;

  @IsIn(ORDER_SIDES)
  side: OrderSideDto;

  /** Required for BUY/SELL; omitted (or MARKET) for cash transfers. */
  @IsOptional()
  @IsIn(ORDER_TYPES)
  type?: OrderTypeDto;

  /** Exact number of shares. */
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_ORDER_SIZE)
  size?: number;

  /** Pesos to invest (BUY/SELL) or to transfer (CASH_*, whole pesos). */
  @IsOptional()
  @Transform(toDecimalString)
  @Matches(DECIMAL_2_PATTERN, {
    message: 'amount must be a positive decimal with at most 2 decimals',
  })
  amount?: string;

  /** Limit price, LIMIT only. */
  @IsOptional()
  @Transform(toDecimalString)
  @Matches(DECIMAL_2_PATTERN, {
    message: 'price must be a positive decimal with at most 2 decimals',
  })
  price?: string;
}

export type CreateOrderRpc = AuthenticatedRpcMeta &
  Pick<CreateOrderRequest, 'instrumentId' | 'side' | 'type' | 'size' | 'amount' | 'price'>;
