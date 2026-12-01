import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import {
  CreateOrderRequest,
  ListOrdersRequest,
  ORDER_STATUSES,
  PATTERNS,
  type CancelOrderResponse,
  type CancelOrderRpc,
  type CreateOrderResponse,
  type CreateOrderRpc,
  type ListOrdersResponse,
  type ListOrdersRpc,
} from '@app/contracts';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { CurrentUser } from '../auth/current-user.decorator';
import { CoreApiClient } from '../core-api-client/core-api.client';
import {
  ApiErrorResponses,
  CREATE_ORDER_TIMEOUT_RESPONSE,
  INSTRUMENT_NOT_FOUND_RESPONSE,
} from '../http/api-error-responses';
import { ParseIdPipe } from '../http/parse-id.pipe';
import { BEARER } from '../http/swagger';
import { traceIdOf } from '../http/trace-id';
import {
  CANCEL_ORDER_EXAMPLE,
  CREATE_ORDER_BODY_EXAMPLES,
  CREATED_FILLED_EXAMPLE,
  CREATED_NEW_EXAMPLE,
  CREATED_REJECTED_EXAMPLE,
  LIST_ORDERS_EXAMPLE,
} from './orders.examples';

/** Every payload gets `userId` from the token, after the DTO: a body can never set it (golden rule 4). */
@ApiTags('orders')
@ApiBearerAuth(BEARER)
@Controller('orders')
export class OrdersController {
  constructor(private readonly coreApi: CoreApiClient) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Send an order to the market (or a cash transfer)',
    description:
      'MARKET runs at the last close and is FILLED; LIMIT stays NEW. Send exactly one of size ' +
      'or amount (pesos). An order the market does not accept (funds, shares, amount below one ' +
      'share, no price) is still created: **201 with status REJECTED** and a rejectionReason.',
  })
  @ApiBody({ schema: { type: 'object' }, examples: CREATE_ORDER_BODY_EXAMPLES })
  @ApiCreatedResponse({
    description: 'Created: FILLED, NEW or REJECTED',
    content: {
      'application/json': {
        examples: {
          filled: { summary: 'MARKET → FILLED', value: CREATED_FILLED_EXAMPLE },
          new: { summary: 'LIMIT → NEW', value: CREATED_NEW_EXAMPLE },
          rejected: { summary: 'REJECTED (still 201)', value: CREATED_REJECTED_EXAMPLE },
        },
      },
    },
  })
  @ApiErrorResponses(400, 401, INSTRUMENT_NOT_FOUND_RESPONSE, 503, CREATE_ORDER_TIMEOUT_RESPONSE)
  create(
    @Body() body: CreateOrderRequest,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<CreateOrderResponse> {
    return this.coreApi.send<CreateOrderResponse, CreateOrderRpc>(PATTERNS.ORDERS.CREATE, {
      instrumentId: body.instrumentId,
      side: body.side,
      type: body.type,
      size: body.size,
      amount: body.amount,
      price: body.price,
      traceId: traceIdOf(req),
      userId: user.userId,
    });
  }

  @Patch(':id/cancel')
  @ApiOperation({
    summary: 'Cancel an order of yours that is still NEW',
    description: "Someone else's order answers 404 (its existence is not revealed).",
  })
  @ApiParam({ name: 'id', example: 25 })
  @ApiOkResponse({ description: 'Cancelled', schema: { example: CANCEL_ORDER_EXAMPLE } })
  @ApiErrorResponses(400, 401, 404, 409, 503, 504)
  cancel(
    @Param('id', ParseIdPipe) orderId: number,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<CancelOrderResponse> {
    return this.coreApi.send<CancelOrderResponse, CancelOrderRpc>(PATTERNS.ORDERS.CANCEL, {
      orderId,
      traceId: traceIdOf(req),
      userId: user.userId,
    });
  }

  @Get()
  @ApiOperation({ summary: 'Your orders, newest first' })
  @ApiQuery({ name: 'status', required: false, enum: ORDER_STATUSES })
  @ApiOkResponse({
    description: 'Orders of the token user',
    schema: { example: LIST_ORDERS_EXAMPLE },
  })
  @ApiErrorResponses(400, 401, 503, 504)
  list(
    @Query() query: ListOrdersRequest,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<ListOrdersResponse> {
    return this.coreApi.send<ListOrdersResponse, ListOrdersRpc>(PATTERNS.ORDERS.LIST, {
      status: query.status,
      traceId: traceIdOf(req),
      userId: user.userId,
    });
  }
}
