import { Controller } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import { PATTERNS } from '@app/contracts';
import type { HealthPingResponse } from '@app/contracts';

@Controller()
export class HealthController {
  /** Liveness of the TCP channel. DB check is added in WU-07. */
  @MessagePattern(PATTERNS.HEALTH.PING)
  ping(): HealthPingResponse {
    return { status: 'up' };
  }
}
