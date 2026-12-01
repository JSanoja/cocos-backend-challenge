import { registerDecorator, type ValidationArguments } from 'class-validator';
import { MAX_ORDER_SIZE } from './order-vocabulary';

/** `NUMERIC(10,2)`: up to 99 999 999.99 (A-07). Integer part only, the 2 decimals are free. */
const MAX_PRICE_INTEGER_PART = 99_999_999n;
const MAX_AMOUNT = BigInt(MAX_ORDER_SIZE);

export interface OrderShapeViolation {
  field: string;
  message: string;
}

/** The fields of POST /orders after field-level validation (money already a string). */
export interface OrderShapeInput {
  instrumentId?: unknown;
  side?: unknown;
  type?: unknown;
  size?: unknown;
  amount?: unknown;
  price?: unknown;
}

const present = (value: unknown): boolean => value !== undefined && value !== null;

/** "1500.50" → { whole: 1500n, cents: '50' }; null if not a plain decimal (field rules report it). */
function parts(value: unknown): { whole: bigint; fraction: string } | null {
  if (typeof value !== 'string' || !/^\d+(\.\d+)?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  return { whole: BigInt(whole), fraction };
}

const isZero = ({ whole, fraction }: { whole: bigint; fraction: string }) =>
  whole === 0n && !/[1-9]/.test(fraction);
const hasCents = ({ fraction }: { fraction: string }) => /[1-9]/.test(fraction);

function checkAmount(amount: unknown, wholePesos: boolean, out: OrderShapeViolation[]): void {
  const value = parts(amount);
  if (value === null) return;
  if (isZero(value)) out.push({ field: 'amount', message: 'amount must be greater than 0' });
  else if (value.whole > MAX_AMOUNT || (value.whole === MAX_AMOUNT && hasCents(value)))
    out.push({ field: 'amount', message: `amount must be at most ${MAX_ORDER_SIZE}` });
  else if (wholePesos && hasCents(value))
    out.push({
      field: 'amount',
      message: 'amount must be a whole number of pesos for cash transfers',
    });
}

function checkPrice(price: unknown, out: OrderShapeViolation[]): void {
  const value = parts(price);
  if (value === null) return;
  if (isZero(value)) out.push({ field: 'price', message: 'price must be greater than 0' });
  else if (value.whole > MAX_PRICE_INTEGER_PART)
    out.push({ field: 'price', message: 'price must be at most 99999999.99' });
}

/**
 * Cross-field rules of POST /orders (RFC §5.1, BR-10), checked by the BFF before calling
 * core-api. core-api checks the same rules again in `parseOrderRequest` (it is the owner);
 * a shared case table keeps both verdicts identical (WU-07). No floats: money is compared
 * as digits.
 */
export function orderShapeViolations(order: OrderShapeInput): OrderShapeViolation[] {
  const out: OrderShapeViolation[] = [];
  const { side, type, instrumentId, size, amount, price } = order;

  if (side === 'CASH_IN' || side === 'CASH_OUT') {
    if (present(type) && type !== 'MARKET')
      out.push({ field: 'type', message: 'type must be MARKET (or omitted) for cash transfers' });
    if (present(size))
      out.push({ field: 'size', message: 'size is not allowed for cash transfers; send amount' });
    if (present(price))
      out.push({ field: 'price', message: 'price is not allowed for cash transfers' });
    if (!present(amount))
      out.push({ field: 'amount', message: 'amount is required for cash transfers' });
    else checkAmount(amount, true, out);
    return out;
  }
  if (side !== 'BUY' && side !== 'SELL') return out; // the field rule on `side` reports it

  if (!present(type)) out.push({ field: 'type', message: 'type is required for BUY and SELL' });
  if (!present(instrumentId))
    out.push({ field: 'instrumentId', message: 'instrumentId is required for BUY and SELL' });
  if (present(size) === present(amount))
    out.push({ field: 'size', message: 'send exactly one of size or amount' });
  else if (present(amount)) checkAmount(amount, false, out);

  if (type === 'LIMIT' && !present(price))
    out.push({ field: 'price', message: 'price is required for LIMIT orders' });
  else if (type === 'MARKET' && present(price))
    out.push({ field: 'price', message: 'price is not allowed for MARKET orders' });
  else if (type === 'LIMIT') checkPrice(price, out);
  return out;
}

/**
 * Class-level `orderShapeViolations` on the virtual property `order` (same technique as
 * `AtLeastOneOf`: `@IsOptional` on the real fields cannot skip a class rule).
 */
export function ValidOrderShape(): ClassDecorator {
  return (target) => {
    registerDecorator({
      name: 'validOrderShape',
      target,
      propertyName: 'order',
      validator: {
        validate: (_value: unknown, args: ValidationArguments) =>
          orderShapeViolations(args.object).length === 0,
        defaultMessage: (args?: ValidationArguments) =>
          orderShapeViolations((args?.object ?? {}) as OrderShapeInput)
            .map((violation) => violation.message)
            .join('; '),
      },
    });
  };
}
