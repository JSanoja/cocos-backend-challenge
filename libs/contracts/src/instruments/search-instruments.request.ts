import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import type { RpcMeta } from '../rpc';
import { AtLeastOneOf } from '../validation/at-least-one-of';

export const INSTRUMENT_SEARCH_LIMIT_DEFAULT = 20;
export const INSTRUMENT_SEARCH_LIMIT_MAX = 100;

/**
 * GET /instruments query (BR-12, Q-06): at least one of `q`, `ticker`, `name`.
 * - `q` matches ticker OR name; `ticker` and `name` narrow the result (AND).
 * - Matching is a case-insensitive "contains"; `%` and `_` are literal characters.
 */
@AtLeastOneOf(['q', 'ticker', 'name'])
export class SearchInstrumentsRequest {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  ticker?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(INSTRUMENT_SEARCH_LIMIT_MAX)
  limit?: number = INSTRUMENT_SEARCH_LIMIT_DEFAULT;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;
}

/** Payload of `instruments.search`. No `userId`: the catalog is the same for everyone. */
export type SearchInstrumentsRpc = RpcMeta &
  Pick<SearchInstrumentsRequest, 'q' | 'ticker' | 'name' | 'limit' | 'offset'>;
