import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SWAGGER_PATH, setupSwagger } from './http/swagger';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  setupSwagger(app);

  const port = app.get(ConfigService).getOrThrow<number>('BFF_PORT');
  await app.listen(port);

  Logger.log(`bff listening on http://localhost:${port} (docs at /${SWAGGER_PATH})`, 'Bootstrap');
}

void bootstrap();
