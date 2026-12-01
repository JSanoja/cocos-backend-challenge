import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { IssueTokenRequest, type IssueTokenResponse } from '@app/contracts';
import { ApiErrorResponses } from '../http/api-error-responses';
import { BEARER } from '../http/swagger';
import { traceIdOf } from '../http/trace-id';
import type { AuthenticatedUser } from './authenticated-user';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { Public } from './public.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get a Bearer token for an existing user',
    description:
      'Demo shortcut (ADR-007): identifies the user by exactly one of email or accountNumber, ' +
      'without a password. In production this would be an IdP (OIDC) or hashed credentials.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: { email: { type: 'string' }, accountNumber: { type: 'string' } },
      description: 'Exactly one of email or accountNumber.',
    },
    examples: {
      byEmail: { value: { email: 'juan@test.com' } },
      byAccountNumber: { value: { accountNumber: '10004' } },
    },
  })
  @ApiOkResponse({
    description: 'Token issued',
    schema: {
      example: { accessToken: 'eyJhbGciOiJIUzI1NiIs...', tokenType: 'Bearer', expiresIn: 3600 },
    },
  })
  @ApiErrorResponses(
    {
      status: 400,
      description: 'Not exactly one of email or accountNumber',
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details: [
        { field: 'identifier', messages: ['exactly one of email, accountNumber is required'] },
      ],
    },
    {
      status: 401,
      description: 'No user with that identifier',
      code: 'UNAUTHORIZED',
      message: 'Invalid credentials',
    },
    503,
  )
  issueToken(@Body() body: IssueTokenRequest, @Req() req: Request): Promise<IssueTokenResponse> {
    return this.auth.issueToken(body, traceIdOf(req));
  }

  @Get('me')
  @ApiBearerAuth(BEARER)
  @ApiOperation({ summary: 'The user behind the Bearer token' })
  @ApiOkResponse({ schema: { example: { userId: 4, accountNumber: '10004' } } })
  @ApiErrorResponses(401)
  me(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}
