import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';

export const CORE_API_CLIENT = Symbol('CORE_API_CLIENT');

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
  exports: [ClientsModule],
})
export class CoreApiClientModule {}
