import { Controller, Get, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  INSTRUMENT_SEARCH_LIMIT_DEFAULT,
  INSTRUMENT_SEARCH_LIMIT_MAX,
  PATTERNS,
  SearchInstrumentsRequest,
  type InstrumentSearchResponse,
  type SearchInstrumentsRpc,
} from '@app/contracts';
import { CoreApiClient } from '../core-api-client/core-api.client';
import { ApiErrorResponses } from '../http/api-error-responses';
import { BEARER } from '../http/swagger';
import { traceIdOf } from '../http/trace-id';
import { INSTRUMENT_SEARCH_EXAMPLE } from './instruments.examples';

@ApiTags('instruments')
@ApiBearerAuth(BEARER)
@Controller('instruments')
export class InstrumentsController {
  constructor(private readonly coreApi: CoreApiClient) {}

  /** Same catalog for everyone (A-20): the token is required but no userId is sent. */
  @Get()
  @ApiOperation({
    summary: 'Search instruments by ticker and/or name',
    description:
      'At least one of q, ticker, name. Case-insensitive "contains"; `q` matches ticker OR ' +
      'name, `ticker` and `name` narrow (AND). The exact ticker comes first. ARS (cash) is never listed.',
  })
  @ApiQuery({ name: 'q', required: false, example: 'pampa' })
  @ApiQuery({ name: 'ticker', required: false, example: 'PAMP' })
  @ApiQuery({ name: 'name', required: false, example: 'holding' })
  @ApiQuery({
    name: 'limit',
    required: false,
    example: INSTRUMENT_SEARCH_LIMIT_DEFAULT,
    description: `1..${INSTRUMENT_SEARCH_LIMIT_MAX}`,
  })
  @ApiQuery({ name: 'offset', required: false, example: 0 })
  @ApiOkResponse({
    description: 'One page of matches',
    schema: { example: INSTRUMENT_SEARCH_EXAMPLE },
  })
  @ApiErrorResponses(400, 401, 503, 504)
  search(
    @Query() query: SearchInstrumentsRequest,
    @Req() req: Request,
  ): Promise<InstrumentSearchResponse> {
    return this.coreApi.send<InstrumentSearchResponse, SearchInstrumentsRpc>(
      PATTERNS.INSTRUMENTS.SEARCH,
      {
        q: query.q,
        ticker: query.ticker,
        name: query.name,
        limit: query.limit,
        offset: query.offset,
        traceId: traceIdOf(req),
      },
    );
  }
}
