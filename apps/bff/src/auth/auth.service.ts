import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout, TimeoutError } from 'rxjs';
import {
  ERROR_CODES,
  PATTERNS,
  type FindUserByIdentifierRpc,
  type IssueTokenRequest,
  type IssueTokenResponse,
  type UserIdentityResponse,
} from '@app/contracts';
import { CORE_API_CLIENT } from '../core-api-client/core-api-client.module';
import { ApiException } from '../http/api.exception';
import type { JwtClaims } from './authenticated-user';

export const CORE_RPC_TIMEOUT_MS = 5000;

const rpcCode = (error: unknown): unknown =>
  typeof error === 'object' && error !== null ? (error as { code?: unknown }).code : undefined;

/**
 * POST /auth/token (ADR-007, demo shortcut): resolves an existing user in core-api and
 * signs a short-lived token. No password, so an unknown user is a plain 401.
 */
@Injectable()
export class AuthService {
  private readonly expiresIn: number;

  constructor(
    @Inject(CORE_API_CLIENT) private readonly coreApi: ClientProxy,
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    this.expiresIn = config.getOrThrow<number>('JWT_EXPIRES_IN');
  }

  async issueToken(request: IssueTokenRequest, traceId: string): Promise<IssueTokenResponse> {
    const identity = await this.findUser(request, traceId);
    const claims: JwtClaims = { sub: String(identity.userId), acc: identity.accountNumber };
    const accessToken = await this.jwt.signAsync(claims, { expiresIn: this.expiresIn });
    return { accessToken, tokenType: 'Bearer', expiresIn: this.expiresIn };
  }

  // TODO(WU-07): replace with CoreApiClient + RpcToHttpExceptionFilter (full code table).
  private async findUser(
    request: IssueTokenRequest,
    traceId: string,
  ): Promise<UserIdentityResponse> {
    const payload: FindUserByIdentifierRpc = {
      traceId,
      email: request.email,
      accountNumber: request.accountNumber,
    };
    try {
      return await firstValueFrom(
        this.coreApi
          .send<UserIdentityResponse>(PATTERNS.USERS.FIND_BY_IDENTIFIER, payload)
          .pipe(timeout(CORE_RPC_TIMEOUT_MS)),
      );
    } catch (error) {
      switch (rpcCode(error)) {
        case ERROR_CODES.USER_NOT_FOUND:
          // Same answer for any unknown identifier (no hint about which part was wrong).
          throw new ApiException(
            HttpStatus.UNAUTHORIZED,
            ERROR_CODES.UNAUTHORIZED,
            'Invalid credentials',
          );
        case ERROR_CODES.VALIDATION_ERROR:
          throw new ApiException(
            HttpStatus.BAD_REQUEST,
            ERROR_CODES.VALIDATION_ERROR,
            'Invalid identifier',
          );
      }
      if (error instanceof TimeoutError) {
        throw new ApiException(
          HttpStatus.GATEWAY_TIMEOUT,
          ERROR_CODES.CORE_TIMEOUT,
          'core-api timed out',
        );
      }
      if (rpcCode(error) === 'ECONNREFUSED' || rpcCode(error) === 'ECONNRESET') {
        throw new ApiException(
          HttpStatus.SERVICE_UNAVAILABLE,
          ERROR_CODES.CORE_UNAVAILABLE,
          'core-api is unavailable',
        );
      }
      throw error;
    }
  }
}
