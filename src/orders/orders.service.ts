import { InjectQueue } from '@nestjs/bullmq';
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Queue } from 'bullmq';
import { PaginationQueryDto } from '../common/pagination/pagination-query.dto';
import { decodeCursor, Page, toPage } from '../common/pagination/pagination';
import {
  SEND_CONFIRMATION,
  SendConfirmationData,
  sendConfirmationJobId,
} from '../notifications/confirmation-jobs';
import { QUEUES } from '../queue/queues';
import { CreateOrderDto } from './dto/create-order.dto';
import { Order } from './order.entity';
import { OrdersRepository } from './orders.repository';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly orders: OrdersRepository,
    @InjectQueue(QUEUES.NOTIFICATIONS)
    private readonly notifications: Queue<SendConfirmationData>,
  ) {}

  async findMine(
    userId: string,
    { limit, cursor }: PaginationQueryDto,
  ): Promise<Page<Order>> {
    const after = cursor ? decodeCursor(cursor) : undefined;
    const rows = await this.orders.findPageByUser(userId, limit + 1, after);
    return toPage(rows, limit, (order) => ({
      at: order.createdAt,
      id: order.id,
    }));
  }

  async findMineById(id: string, userId: string): Promise<Order> {
    const order = await this.orders.findByIdForUser(id, userId);
    if (!order) {
      throw new NotFoundException(`Order ${id} not found`);
    }
    return order;
  }

  async create(
    userId: string,
    dto: CreateOrderDto,
    idempotencyKey: string,
  ): Promise<Order> {
    const result = await this.orders.createFromHold({
      userId,
      holdId: dto.holdId,
      idempotencyKey,
    });
    if (result.ok) {
      await this.enqueueConfirmation(result.order);
      return result.order;
    }

    const previous = await this.previousOrder(userId, idempotencyKey, dto);
    if (previous) {
      return previous;
    }
    switch (result.reason) {
      case 'hold_not_found':
        throw new NotFoundException(`Hold ${dto.holdId} not found`);
      case 'hold_not_active':
        throw new ConflictException('Hold is no longer active');
      case 'duplicate_key':
        throw new ConflictException('Idempotency-Key is already in use');
    }
  }

  private async previousOrder(
    userId: string,
    idempotencyKey: string,
    dto: CreateOrderDto,
  ): Promise<Order | null> {
    const order = await this.orders.findByIdempotencyKey(
      userId,
      idempotencyKey,
    );
    if (order && order.holdId !== dto.holdId) {
      throw new UnprocessableEntityException(
        'Idempotency-Key was already used for a different request',
      );
    }
    return order;
  }

  private async enqueueConfirmation(order: Order): Promise<void> {
    try {
      await this.notifications.add(
        SEND_CONFIRMATION,
        { orderId: order.id },
        { jobId: sendConfirmationJobId(order.id) },
      );
    } catch (error) {
      this.logger.error(
        `Could not enqueue confirmation for order ${order.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
