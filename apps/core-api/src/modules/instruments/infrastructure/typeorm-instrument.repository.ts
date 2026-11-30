import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, Repository } from 'typeorm';
import type {
  InstrumentRepository,
  InstrumentSearchPage,
} from '../application/instrument.repository';
import type { Instrument } from '../domain/instrument';
import type { InstrumentSearchCriteria } from '../domain/instrument-search-criteria';
import { containsPattern } from './escape-like-pattern';
import { InstrumentOrmEntity } from './instrument.orm-entity';
import { toInstrument } from './instrument.mapper';

const CASH_TYPE = 'MONEDA';
const CASH_TICKER = 'ARS';

@Injectable()
export class TypeOrmInstrumentRepository implements InstrumentRepository {
  constructor(
    @InjectRepository(InstrumentOrmEntity)
    private readonly instruments: Repository<InstrumentOrmEntity>,
  ) {}

  async search(criteria: InstrumentSearchCriteria): Promise<InstrumentSearchPage> {
    const query = this.instruments
      .createQueryBuilder('i')
      .where('i.type <> :cashType', { cashType: CASH_TYPE });

    // Every ILIKE declares its escape char; patterns come from containsPattern (BR-12).
    if (criteria.q !== undefined) {
      query.andWhere(
        new Brackets((match) =>
          match.where(`i.ticker ILIKE :q ESCAPE '\\'`).orWhere(`i.name ILIKE :q ESCAPE '\\'`),
        ),
        { q: containsPattern(criteria.q) },
      );
    }
    if (criteria.ticker !== undefined) {
      query.andWhere(`i.ticker ILIKE :ticker ESCAPE '\\'`, {
        ticker: containsPattern(criteria.ticker),
      });
    }
    if (criteria.name !== undefined) {
      query.andWhere(`i.name ILIKE :name ESCAPE '\\'`, { name: containsPattern(criteria.name) });
    }

    query
      .orderBy('CASE WHEN UPPER(i.ticker) IN (:...exact) THEN 0 ELSE 1 END', 'ASC')
      .addOrderBy('i.ticker', 'ASC')
      .addOrderBy('i.id', 'ASC')
      .setParameter('exact', criteria.exactTickerCandidates().concat('')) // never an empty IN ()
      .offset(criteria.offset)
      .limit(criteria.limit);

    const [rows, total] = await query.getManyAndCount();
    return { items: rows.map(toInstrument), total };
  }

  async findById(id: number): Promise<Instrument | null> {
    const row = await this.instruments.findOneBy({ id });
    return row ? toInstrument(row) : null;
  }

  async findByIds(ids: readonly number[]): Promise<Instrument[]> {
    if (ids.length === 0) {
      return [];
    }
    const rows = await this.instruments.findBy({ id: In([...new Set(ids)]) });
    return rows.map(toInstrument);
  }

  async findCashInstrument(): Promise<Instrument | null> {
    const row = await this.instruments.findOneBy({ type: CASH_TYPE, ticker: CASH_TICKER });
    return row ? toInstrument(row) : null;
  }
}
