import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { Event } from '../../src/events/event.entity';
import { Seat } from '../../src/events/seat.entity';
import { User } from '../../src/users/user.entity';
import { testDataSource } from './test-database';

const POOL_SIZE = 10;

export async function connectWarm(): Promise<DataSource> {
  const dataSource = testDataSource();
  await dataSource.initialize();
  await Promise.all(
    Array.from({ length: POOL_SIZE }, () =>
      dataSource.query('SELECT pg_sleep(0.1)'),
    ),
  );
  return dataSource;
}

export async function resetData(dataSource: DataSource): Promise<void> {
  await dataSource.query('TRUNCATE users, events CASCADE');
}

export async function createEventWithSeats(
  dataSource: DataSource,
  count: number,
): Promise<{ event: Event; seats: Seat[] }> {
  const event = await dataSource.getRepository(Event).save({
    name: 'Concurrency',
    venue: 'Arena',
    startsAt: new Date('2027-01-01T20:00:00Z'),
  });
  const seats = await dataSource.getRepository(Seat).save(
    Array.from({ length: count }, (_, i) => ({
      eventId: event.id,
      row: 'A',
      number: i + 1,
      priceCents: 1000,
    })),
  );
  return { event, seats };
}

export function createUsers(
  dataSource: DataSource,
  count: number,
): Promise<User[]> {
  return dataSource.getRepository(User).save(
    Array.from({ length: count }, () => ({
      email: `${randomUUID()}@example.com`,
      passwordHash: 'unused',
    })),
  );
}
