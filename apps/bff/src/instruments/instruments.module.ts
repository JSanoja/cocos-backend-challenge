import { Module } from '@nestjs/common';
import { CoreApiClientModule } from '../core-api-client/core-api-client.module';
import { InstrumentsController } from './instruments.controller';

@Module({ imports: [CoreApiClientModule], controllers: [InstrumentsController] })
export class InstrumentsModule {}
