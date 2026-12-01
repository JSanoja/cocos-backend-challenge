import { Module } from '@nestjs/common';
import { CoreApiClientModule } from '../core-api-client/core-api-client.module';
import { PortfolioController } from './portfolio.controller';

@Module({ imports: [CoreApiClientModule], controllers: [PortfolioController] })
export class PortfolioModule {}
