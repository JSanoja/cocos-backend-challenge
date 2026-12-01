import { Controller, Get, HttpStatus, Req } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { ERROR_CODES, PATTERNS, type HealthPingResponse, type ServiceStatus } from '@app/contracts';
import { Public } from '../auth/public.decorator';
import { CoreApiClient } from '../core-api-client/core-api.client';
import { ApiException } from '../http/api.exception';
import { traceIdOf } from '../http/trace-id';

const PING_TIMEOUT_MS = 3000;

export interface HealthResponse {
  bff: ServiceStatus;
  coreApi: ServiceStatus;
  /** Unknown (reported down) when core-api does not answer. */
  db: ServiceStatus;
}

/** Public (RFC §8): BFF, core-api over TCP and PostgreSQL behind it. */
@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly coreApi: CoreApiClient) {}

  @Get()
  @ApiOperation({ summary: 'Liveness of the BFF, core-api and the database' })
  @ApiOkResponse({ schema: { example: { bff: 'up', coreApi: 'up', db: 'up' } } })
  @ApiServiceUnavailableResponse({
    description: 'Something is down; the status is in `details`',
    schema: {
      example: {
        statusCode: 503,
        code: 'CORE_UNAVAILABLE',
        message: 'core-api or the database is unavailable',
        details: { bff: 'up', coreApi: 'down', db: 'down' },
        traceId: '3c260c8f-3d78-40d9-8c38-d028a29baeb6',
      },
    },
  })
  async check(@Req() req: Request): Promise<HealthResponse> {
    const body = await this.probe(traceIdOf(req));
    if (body.coreApi === 'down' || body.db === 'down') {
      throw new ApiException(
        HttpStatus.SERVICE_UNAVAILABLE,
        ERROR_CODES.CORE_UNAVAILABLE,
        'core-api or the database is unavailable',
        body,
      );
    }
    return body;
  }

  private async probe(traceId: string): Promise<HealthResponse> {
    try {
      const ping = await this.coreApi.send<HealthPingResponse>(
        PATTERNS.HEALTH.PING,
        { traceId },
        { timeoutMs: PING_TIMEOUT_MS },
      );
      return { bff: 'up', coreApi: ping.status, db: ping.db };
    } catch {
      return { bff: 'up', coreApi: 'down', db: 'down' };
    }
  }
}
