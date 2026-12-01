import { type ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { ERROR_CODES } from '@app/contracts';
import { ApiException } from '../http/api.exception';
import { IS_PUBLIC_KEY } from './public.decorator';

/** Global guard (APP_GUARD): every route needs a valid Bearer token unless `@Public()`. */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  override canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    return isPublic ? true : super.canActivate(context);
  }

  /** Missing, malformed, expired or forged token → 401 in the standard error format. */
  override handleRequest<TUser>(err: unknown, user: TUser | false | null, info: unknown): TUser {
    if (err || !user) {
      const expired = info instanceof Error && info.name === 'TokenExpiredError';
      throw new ApiException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED,
        expired ? 'Token expired' : 'Missing or invalid bearer token',
      );
    }
    return user;
  }
}
