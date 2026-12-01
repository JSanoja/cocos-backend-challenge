import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export const SWAGGER_PATH = 'docs';
/** Name of the security scheme; `@ApiBearerAuth(BEARER)` marks a protected endpoint. */
export const BEARER = 'bearer';

/** Minimal OpenAPI at /docs (WU-06); WU-07 adds request/response examples. */
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Cocos Challenge API')
    .setDescription(
      'Portfolio, instrument search and orders. Get a token at POST /auth/token ' +
        '(demo shortcut, no password: ADR-007) and use it as a Bearer token.',
    )
    .setVersion('1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, BEARER)
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(SWAGGER_PATH, app, document, { jsonDocumentUrl: `${SWAGGER_PATH}-json` });
}
