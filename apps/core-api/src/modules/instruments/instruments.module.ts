import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { INSTRUMENT_REPOSITORY } from './application/instrument.repository';
import { MARKET_PRICE_READER } from './application/market-price.reader';
import { SearchInstrumentsUseCase } from './application/search-instruments.use-case';
import { InstrumentOrmEntity } from './infrastructure/instrument.orm-entity';
import { MarketDataOrmEntity } from './infrastructure/market-data.orm-entity';
import { TypeOrmInstrumentRepository } from './infrastructure/typeorm-instrument.repository';
import { TypeOrmMarketPriceReader } from './infrastructure/typeorm-market-price.reader';
import { InstrumentsController } from './interface/instruments.controller';

/**
 * Exports the two ports (not their TypeORM classes): orders and portfolio depend on
 * `INSTRUMENT_REPOSITORY` / `MARKET_PRICE_READER` only (architecture.md).
 */
@Module({
  imports: [TypeOrmModule.forFeature([InstrumentOrmEntity, MarketDataOrmEntity])],
  controllers: [InstrumentsController],
  providers: [
    SearchInstrumentsUseCase,
    { provide: INSTRUMENT_REPOSITORY, useClass: TypeOrmInstrumentRepository },
    { provide: MARKET_PRICE_READER, useClass: TypeOrmMarketPriceReader },
  ],
  exports: [INSTRUMENT_REPOSITORY, MARKET_PRICE_READER],
})
export class InstrumentsModule {}
