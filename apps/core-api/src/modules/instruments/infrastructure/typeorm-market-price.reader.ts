import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { MarketPriceReader } from '../application/market-price.reader';
import type { MarketPrice } from '../domain/market-price';
import { MarketDataOrmEntity } from './market-data.orm-entity';
import { toMarketPrice } from './instrument.mapper';

@Injectable()
export class TypeOrmMarketPriceReader implements MarketPriceReader {
  constructor(
    @InjectRepository(MarketDataOrmEntity)
    private readonly marketData: Repository<MarketDataOrmEntity>,
  ) {}

  /** One query for any number of instruments: `DISTINCT ON` keeps the latest day of each (A-04). */
  async getLatest(instrumentIds: readonly number[]): Promise<Map<number, MarketPrice>> {
    if (instrumentIds.length === 0) {
      return new Map();
    }
    const rows = await this.marketData
      .createQueryBuilder('m')
      .distinctOn(['m.instrumentId'])
      .where('m.instrumentId IN (:...ids)', { ids: [...new Set(instrumentIds)] })
      .andWhere('m.close IS NOT NULL')
      .orderBy('m.instrumentId', 'ASC')
      .addOrderBy('m.date', 'DESC')
      .addOrderBy('m.id', 'DESC')
      .getMany();

    return new Map(rows.map(toMarketPrice).map((price) => [price.instrumentId, price]));
  }
}
