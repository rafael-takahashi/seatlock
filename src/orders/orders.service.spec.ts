import { NotFoundException } from '@nestjs/common';
import { Order } from './order.entity';
import { OrdersRepository } from './orders.repository';
import { OrdersService } from './orders.service';

describe('OrdersService', () => {
  let repository: jest.Mocked<OrdersRepository>;
  let service: OrdersService;

  const order = { id: 'order-1', userId: 'ana' } as Order;

  beforeEach(() => {
    repository = { findByUser: jest.fn(), findByIdForUser: jest.fn() };
    service = new OrdersService(repository);
  });

  it('lists only the orders of the requesting user', async () => {
    repository.findByUser.mockResolvedValue([order]);

    await expect(service.findMine('ana')).resolves.toEqual([order]);
    expect(repository.findByUser.mock.calls[0][0]).toBe('ana');
  });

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
