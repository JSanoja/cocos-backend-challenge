import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;
import { ExactlyOneOf } from '../validation/exactly-one-of';

/**
 * POST /auth/token body: identify an existing user by **exactly one** of `email` or
 * `accountNumber`. No password: demo shortcut (ADR-007). Never carries `userId`.
 */
@ExactlyOneOf(['email', 'accountNumber'])
export class IssueTokenRequest {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Matches(/^\d{1,20}$/, { message: 'accountNumber must contain only digits (max 20)' })
  accountNumber?: string;
}

export interface IssueTokenResponse {
  accessToken: string;
  tokenType: 'Bearer';
  /** Seconds until the token expires. */
  expiresIn: number;
}
