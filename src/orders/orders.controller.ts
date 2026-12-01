import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { AccessTokenPayload } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import type { Page } from '../common/pagination/pagination';
import { PaginationQueryDto } from '../common/pagination/pagination-query.dto';
import { CreateOrderDto } from './dto/create-order.dto';
import {
  IDEMPOTENCY_KEY_HEADER,
  IdempotencyKey,
} from './idempotency-key.decorator';
import { Order } from './order.entity';
import { OrdersService } from './orders.service';

@ApiTags('orders')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @ApiHeader({
    name: IDEMPOTENCY_KEY_HEADER,
    required: true,
    description:
      'Unique per purchase attempt; retries with the same key return the same order',
  })
  @ApiBadRequestResponse({ description: 'Missing Idempotency-Key header' })
  @ApiNotFoundResponse({ description: 'Hold not found or not yours' })
  @ApiConflictResponse({ description: 'Hold is no longer active' })
  @ApiUnprocessableEntityResponse({
    description: 'Idempotency-Key was already used for a different hold',
  })
  create(
    @CurrentUser() user: AccessTokenPayload,
    @IdempotencyKey() idempotencyKey: string,
    @Body() dto: CreateOrderDto,
  ): Promise<Order> {
    return this.ordersService.create(user.sub, dto, idempotencyKey);
  }

  @Get()
  findMine(
    @CurrentUser() user: AccessTokenPayload,
    @Query() query: PaginationQueryDto,
  ): Promise<Page<Order>> {
    return this.ordersService.findMine(user.sub, query);
  }

  @Get(':id')
  @ApiNotFoundResponse({ description: 'Order not found or not yours' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AccessTokenPayload,
  ): Promise<Order> {
    return this.ordersService.findMineById(id, user.sub);
  }
}
