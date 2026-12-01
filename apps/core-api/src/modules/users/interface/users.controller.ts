import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PATTERNS } from '@app/contracts';
import type { FindUserByIdentifierRpc, UserIdentityResponse } from '@app/contracts';
import { FindUserByIdentifierUseCase } from '../application/find-user-by-identifier.use-case';

@Controller()
export class UsersController {
  constructor(private readonly findUser: FindUserByIdentifierUseCase) {}

  /** Only the id and the account number cross to the BFF; the email stays here. */
  @MessagePattern(PATTERNS.USERS.FIND_BY_IDENTIFIER)
  async findByIdentifier(
    @Payload() payload: FindUserByIdentifierRpc,
  ): Promise<UserIdentityResponse> {
    const user = await this.findUser.execute({
      email: payload.email,
      accountNumber: payload.accountNumber,
    });
    return { userId: user.id, accountNumber: user.accountNumber };
  }
}
