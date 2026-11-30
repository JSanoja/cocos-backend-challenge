import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AsyncMicroserviceOptions, Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';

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

  app.enableShutdownHooks();
  await app.listen();

  const config = app.get(ConfigService);
  Logger.log(
    `core-api listening on tcp://${config.get<string>('CORE_API_HOST')}:${config.get<number>('CORE_API_PORT')}`,
    'Bootstrap',
  );
}

void bootstrap();
