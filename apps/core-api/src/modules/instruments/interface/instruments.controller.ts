import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PATTERNS } from '@app/contracts';
import type { InstrumentSearchResponse, SearchInstrumentsRpc } from '@app/contracts';
import { SearchInstrumentsUseCase } from '../application/search-instruments.use-case';
import { presentInstrumentSearch } from './instrument.presenter';

@Controller()
export class InstrumentsController {
  constructor(private readonly searchInstruments: SearchInstrumentsUseCase) {}

  @MessagePattern(PATTERNS.INSTRUMENTS.SEARCH)
  async search(@Payload() payload: SearchInstrumentsRpc): Promise<InstrumentSearchResponse> {
    const result = await this.searchInstruments.execute({
      q: payload.q,
      ticker: payload.ticker,
      name: payload.name,
      limit: payload.limit,
      offset: payload.offset,
    });
    return presentInstrumentSearch(result);
  }
}
