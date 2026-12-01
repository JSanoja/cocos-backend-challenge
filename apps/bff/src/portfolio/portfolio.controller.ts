import { Controller, Get, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { PATTERNS, type GetPortfolioRpc, type PortfolioResponse } from '@app/contracts';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { CurrentUser } from '../auth/current-user.decorator';
import { CoreApiClient } from '../core-api-client/core-api.client';
import { ApiErrorResponses } from '../http/api-error-responses';
import { BEARER } from '../http/swagger';
import { traceIdOf } from '../http/trace-id';
import { PORTFOLIO_EXAMPLE } from './portfolio.examples';

@ApiTags('portfolio')
@ApiBearerAuth(BEARER)
@Controller('portfolio')
export class PortfolioController {
  constructor(private readonly coreApi: CoreApiClient) {}

  @Get()
  @ApiOperation({
    summary: 'Account value, cash available to trade and open positions',
    description:
      'Positions with quantity ≤ 0 are left out (A-03). A position without market data has ' +
      'null prices and does not add to the total (A-25). Amounts are strings with 2 decimals.',
  })
  @ApiOkResponse({
    description: 'Portfolio of the token user',
    schema: { example: PORTFOLIO_EXAMPLE },
  })
  @ApiErrorResponses(401, 503, 504)
  get(@CurrentUser() user: AuthenticatedUser, @Req() req: Request): Promise<PortfolioResponse> {
    return this.coreApi.send<PortfolioResponse, GetPortfolioRpc>(PATTERNS.PORTFOLIO.GET, {
      traceId: traceIdOf(req),
      userId: user.userId,
    });
  }
}
