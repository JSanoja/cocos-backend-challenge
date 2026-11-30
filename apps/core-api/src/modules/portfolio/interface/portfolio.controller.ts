import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PATTERNS } from '@app/contracts';
import type { GetPortfolioRpc, PortfolioResponse } from '@app/contracts';
import { GetPortfolioUseCase } from '../application/get-portfolio.use-case';
import { presentPortfolio } from './portfolio.presenter';

@Controller()
export class PortfolioController {
  private readonly logger = new Logger('Portfolio');

  constructor(private readonly getPortfolio: GetPortfolioUseCase) {}

  @MessagePattern(PATTERNS.PORTFOLIO.GET)
  async get(@Payload() payload: GetPortfolioRpc): Promise<PortfolioResponse> {
    const startedAt = Date.now();
    const portfolio = await this.getPortfolio.execute({ userId: payload.userId });
    const { traceId, userId } = payload;

    for (const { instrumentId, quantity, reason } of portfolio.valuation.excluded) {
      // A-03: inconsistent data is hidden from the response but never silently.
      this.logger.warn(
        `${PATTERNS.PORTFOLIO.GET} traceId=${traceId} userId=${userId} instrumentId=${instrumentId} ` +
          `quantity=${quantity} excluded=${reason}`,
      );
    }
    this.logger.log(
      `${PATTERNS.PORTFOLIO.GET} traceId=${traceId} userId=${userId} ` +
        `positions=${portfolio.valuation.positions.length} durationMs=${Date.now() - startedAt}`,
    );
    return presentPortfolio(portfolio);
  }
}
