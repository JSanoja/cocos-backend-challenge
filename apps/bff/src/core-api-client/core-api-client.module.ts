import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { CoreApiClient } from './core-api.client';
import { CORE_API_CLIENT } from './core-api-client.tokens';

export { CORE_API_CLIENT } from './core-api-client.tokens';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: CORE_API_CLIENT,
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          transport: Transport.TCP,
          options: {
            host: config.getOrThrow<string>('CORE_API_HOST'),
            port: config.getOrThrow<number>('CORE_API_PORT'),
          },
        }),
      },
    ]),
  ],
  providers: [CoreApiClient],
  exports: [CoreApiClient],
})
export class CoreApiClientModule {}
