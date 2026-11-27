import { NotFoundException } from '@nestjs/common';
import { decodeCursor, encodeCursor } from '../common/pagination/pagination';
import { Order } from './order.entity';
import { OrdersRepository } from './orders.repository';
import { OrdersService } from './orders.service';

describe('OrdersService', () => {
  let repository: jest.Mocked<OrdersRepository>;
  let service: OrdersService;

  const order = { id: 'order-1', userId: 'ana' } as Order;

  beforeEach(() => {
    repository = { findPageByUser: jest.fn(), findByIdForUser: jest.fn() };
    service = new OrdersService(repository);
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
});
