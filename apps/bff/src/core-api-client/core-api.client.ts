import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import { HTTP_STATUS_BY_CODE, toCoreApiError } from '@app/common';
import type { RpcMeta } from '@app/contracts';
import { ApiException } from '../http/api.exception';
import { CORE_API_CLIENT } from './core-api-client.tokens';

export const CORE_RPC_TIMEOUT_MS = 5000;
export const CORE_RPC_TIMEOUT = Symbol('CORE_RPC_TIMEOUT');

export interface SendOptions {
  /** Overrides the default 5 s (health uses a shorter one). */
  timeoutMs?: number;
}

/**
 * The only way the BFF talks to core-api: `ClientProxy.send` + timeout, with the
 * request's traceId in the payload and every failure turned into an `ApiException`
 * with the contract code (504 timeout, 503 unreachable, 4xx/5xx from core-api).
 * Logs pattern, traceId, userId, outcome and duration (never the payload: it may carry
 * personal data).
 */
@Injectable()
export class CoreApiClient {
  private readonly logger = new Logger('CoreApi');

  constructor(
    @Inject(CORE_API_CLIENT) private readonly client: ClientProxy,
    @Optional() @Inject(CORE_RPC_TIMEOUT) private readonly defaultTimeoutMs = CORE_RPC_TIMEOUT_MS,
  ) {}

  async send<TResult, TPayload extends RpcMeta = RpcMeta>(
    pattern: string,
    payload: TPayload,
    options: SendOptions = {},
  ): Promise<TResult> {
    const startedAt = Date.now();
    const who = `pattern=${pattern} traceId=${payload.traceId}${
      'userId' in payload ? ` userId=${String(payload.userId)}` : ''
    }`;
    try {
      const result = await firstValueFrom(
        this.client
          .send<TResult, TPayload>(pattern, payload)
          .pipe(timeout(options.timeoutMs ?? this.defaultTimeoutMs)),
      );
      this.logger.log(`${who} outcome=ok durationMs=${Date.now() - startedAt}`);
      return result;
    } catch (error) {
      const { code, message, details } = toCoreApiError(error);
      const status = HTTP_STATUS_BY_CODE[code];
      const line = `${who} outcome=${code} durationMs=${Date.now() - startedAt}`;
      if (status >= 500) {
        this.logger.error(line, error instanceof Error ? error.stack : undefined);
      } else {
        this.logger.warn(line);
      }
      throw new ApiException(status, code, message, details);
    }
  }
}
