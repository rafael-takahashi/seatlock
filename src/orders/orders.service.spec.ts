import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Queue } from 'bullmq';
import {
  SEND_CONFIRMATION,
  SendConfirmationData,
} from '../notifications/confirmation-jobs';
import { decodeCursor, encodeCursor } from '../common/pagination/pagination';
import { Order } from './order.entity';
import { OrdersRepository } from './orders.repository';
import { OrdersService } from './orders.service';

describe('OrdersService', () => {
  let repository: jest.Mocked<OrdersRepository>;
  let add: jest.Mock;
  let service: OrdersService;

  const order = { id: 'order-1', userId: 'ana' } as Order;

  beforeEach(() => {
    repository = {
      findPageByUser: jest.fn(),
      findByIdForUser: jest.fn(),
      findByIdempotencyKey: jest.fn(),
      createFromHold: jest.fn(),
    };
    add = jest.fn().mockResolvedValue(undefined);
    service = new OrdersService(repository, {
      add,
    } as unknown as Queue<SendConfirmationData>);
  });

  describe('findMine', () => {
    const at = (minute: number) => new Date(Date.UTC(2026, 10, 27, 12, minute));
    const orders = [3, 2, 1].map(
      (minute) =>
        ({
          id: `0b6f4c0e-3c1a-4a52-9a37-2f5d8b1c9e1${minute}`,
          userId: 'ana',
          createdAt: at(minute),
        }) as Order,
    );

    it('pages the orders of the requesting user only', async () => {
      repository.findPageByUser.mockResolvedValue(orders);

      const page = await service.findMine('ana', { limit: 2 });

      expect(repository.findPageByUser.mock.calls[0]).toEqual([
        'ana',
        3,
        undefined,
      ]);
      expect(page.items).toEqual(orders.slice(0, 2));
      expect(decodeCursor(page.nextCursor!)).toEqual({
        at: orders[1].createdAt,
        id: orders[1].id,
      });
    });

    it('passes the decoded cursor to the repository', async () => {
      repository.findPageByUser.mockResolvedValue([]);
      const cursor = encodeCursor({ at: at(2), id: orders[1].id });

      const page = await service.findMine('ana', { limit: 2, cursor });

      expect(repository.findPageByUser.mock.calls[0]).toEqual([
        'ana',
        3,
        { at: at(2), id: orders[1].id },
      ]);
      expect(page).toEqual({ items: [], nextCursor: null });
    });
  });

  describe('findMineById', () => {
    it('looks an order up scoped to the requesting user', async () => {
      repository.findByIdForUser.mockResolvedValue(order);

      await expect(service.findMineById('order-1', 'ana')).resolves.toBe(order);
      expect(repository.findByIdForUser.mock.calls[0]).toEqual([
        'order-1',
        'ana',
      ]);
    });

    it('throws NotFoundException when the order is missing or not owned', async () => {
      repository.findByIdForUser.mockResolvedValue(null);

      await expect(
        service.findMineById('order-1', 'bruno'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('create', () => {
    const dto = { holdId: 'hold-1' };
    const key = 'key-1';
    const created = { id: 'order-2', holdId: 'hold-1' } as Order;

    it('converts the hold into an order without looking up the key', async () => {
      repository.createFromHold.mockResolvedValue({ ok: true, order: created });

      await expect(service.create('ana', dto, key)).resolves.toBe(created);
      expect(repository.createFromHold.mock.calls[0]).toEqual([
        { userId: 'ana', holdId: 'hold-1', idempotencyKey: key },
      ]);
      expect(repository.findByIdempotencyKey.mock.calls).toHaveLength(0);
    });

    it('enqueues one confirmation per new order', async () => {
      repository.createFromHold.mockResolvedValue({ ok: true, order: created });

      await service.create('ana', dto, key);

      expect(add.mock.calls).toEqual([
        [
          SEND_CONFIRMATION,
          { orderId: 'order-2' },
          { jobId: 'send-confirmation-order-2' },
        ],
      ]);
    });

    it('still returns the order when the confirmation cannot be enqueued', async () => {
      repository.createFromHold.mockResolvedValue({ ok: true, order: created });
      add.mockRejectedValue(new Error('redis down'));

      await expect(service.create('ana', dto, key)).resolves.toBe(created);
    });

    it('returns the existing order when a retry finds the hold converted', async () => {
      repository.createFromHold.mockResolvedValue({
        ok: false,
        reason: 'hold_not_active',
      });
      repository.findByIdempotencyKey.mockResolvedValue(created);

      await expect(service.create('ana', dto, key)).resolves.toBe(created);
      expect(repository.findByIdempotencyKey.mock.calls[0]).toEqual([
        'ana',
        key,
      ]);
      expect(add.mock.calls).toHaveLength(0);
    });

    it('rejects a reused key for a different hold', async () => {
      repository.createFromHold.mockResolvedValue({
        ok: false,
        reason: 'duplicate_key',
      });
      repository.findByIdempotencyKey.mockResolvedValue({
        ...created,
        holdId: 'hold-2',
      });

      await expect(service.create('ana', dto, key)).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
    });

    it.each([
      ['hold_not_found', NotFoundException],
      ['hold_not_active', ConflictException],
      ['duplicate_key', ConflictException],
    ] as const)('maps %s to %p', async (reason, exception) => {
      repository.findByIdempotencyKey.mockResolvedValue(null);
      repository.createFromHold.mockResolvedValue({ ok: false, reason });

      await expect(service.create('ana', dto, key)).rejects.toBeInstanceOf(
        exception,
      );
    });
  });
});
