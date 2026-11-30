import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AsyncMicroserviceOptions, Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';
import { DomainErrorRpcFilter } from './shared/interface/domain-error-rpc.filter';

// `orders.datetime` is TIMESTAMP WITHOUT TIME ZONE and `pg` reads/writes it in the
// process timezone. Pinning UTC makes it independent of the host (A-10, ADR-014).
process.env.TZ = 'UTC';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createMicroservice<AsyncMicroserviceOptions>(AppModule, {
    inject: [ConfigService],
    useFactory: (config: ConfigService) => ({
      transport: Transport.TCP,
      options: {
        host: config.getOrThrow<string>('CORE_API_HOST'),
        port: config.getOrThrow<number>('CORE_API_PORT'),
      },
    }),
  });

  app.useGlobalFilters(new DomainErrorRpcFilter());
  app.enableShutdownHooks();
  await app.listen();

  const config = app.get(ConfigService);
  Logger.log(
    `core-api listening on tcp://${config.get<string>('CORE_API_HOST')}:${config.get<number>('CORE_API_PORT')}`,
    'Bootstrap',
  );
}

void bootstrap();
