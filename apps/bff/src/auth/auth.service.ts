import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ERROR_CODES,
  PATTERNS,
  type FindUserByIdentifierRpc,
  type IssueTokenRequest,
  type IssueTokenResponse,
  type UserIdentityResponse,
} from '@app/contracts';
import { CoreApiClient } from '../core-api-client/core-api.client';
import { ApiException } from '../http/api.exception';
import type { JwtClaims } from './authenticated-user';

/**
 * POST /auth/token (ADR-007, demo shortcut): resolves an existing user in core-api and
 * signs a short-lived token. No password, so an unknown user is a plain 401.
 */
@Injectable()
export class AuthService {
  private readonly expiresIn: number;

  constructor(
    private readonly coreApi: CoreApiClient,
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

  private async findUser(
    request: IssueTokenRequest,
    traceId: string,
  ): Promise<UserIdentityResponse> {
    try {
      return await this.coreApi.send<UserIdentityResponse, FindUserByIdentifierRpc>(
        PATTERNS.USERS.FIND_BY_IDENTIFIER,
        { traceId, email: request.email, accountNumber: request.accountNumber },
      );
    } catch (error) {
      if (error instanceof ApiException && error.code === ERROR_CODES.USER_NOT_FOUND) {
        // Login semantics: an unknown identifier is a 401, never a 404 (no user enumeration hint).
        throw new ApiException(
          HttpStatus.UNAUTHORIZED,
          ERROR_CODES.UNAUTHORIZED,
          'Invalid credentials',
        );
      }
      throw error;
    }
  }
}
