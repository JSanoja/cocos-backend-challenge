import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { JWT_ALGORITHM } from './jwt.constants';
import { type AuthenticatedUser, toAuthenticatedUser } from './authenticated-user';

/**
 * Bearer token, HS256 only (an `alg: none` or RS/HS-confused token fails), expiry enforced.
 * Returning null makes passport reject the request; the guard turns it into a 401.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
      algorithms: [JWT_ALGORITHM],
      ignoreExpiration: false,
    });
  }

  validate(claims: unknown): AuthenticatedUser | null {
    return toAuthenticatedUser(claims);
  }
}
