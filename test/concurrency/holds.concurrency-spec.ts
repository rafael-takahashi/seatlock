import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { Event } from '../../src/events/event.entity';
import { Seat } from '../../src/events/seat.entity';
import { TypeOrmHoldsRepository } from '../../src/holds/typeorm-holds.repository';
import { User } from '../../src/users/user.entity';
import { testDataSource } from './test-database';

const PARALLEL_HOLDS = 50;
const POOL_SIZE = 10;

describe('Holds under concurrency', () => {
  let dataSource: DataSource;
  let repository: TypeOrmHoldsRepository;

  beforeAll(async () => {
    dataSource = testDataSource();
    await dataSource.initialize();
    await Promise.all(
      Array.from({ length: POOL_SIZE }, () =>
        dataSource.query('SELECT pg_sleep(0.1)'),
      ),
    );
    repository = new TypeOrmHoldsRepository(dataSource);
  });

  beforeEach(async () => {
    await dataSource.query('TRUNCATE users, events CASCADE');
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  it(`lets exactly 1 of ${PARALLEL_HOLDS} parallel holds take the last seat`, async () => {
    const event = await dataSource.getRepository(Event).save({
      name: 'Last seat',
      venue: 'Arena',
      startsAt: new Date('2027-01-01T20:00:00Z'),
    });
    const seat = await dataSource.getRepository(Seat).save({
      eventId: event.id,
      row: 'A',
      number: 1,
      priceCents: 1000,
    });
    const users = await dataSource.getRepository(User).save(
      Array.from({ length: PARALLEL_HOLDS }, () => ({
        email: `${randomUUID()}@example.com`,
        passwordHash: 'unused',
      })),
    );
    const expiresAt = new Date(Date.now() + 60_000);

    const results = await Promise.all(
      users.map((user) =>
        repository.holdSeats({
          userId: user.id,
          eventId: event.id,
          seatIds: [seat.id],
          expiresAt,
        }),
      ),
    );

    const succeeded = results.filter((result) => result.ok).length;
    const holdRows: { count: number }[] = await dataSource.query(
      'SELECT count(*)::int AS count FROM hold_seats WHERE "seatId" = $1',
      [seat.id],
    );
    console.log(
      `succeeded=${succeeded} hold_seats=${holdRows[0].count} of ${PARALLEL_HOLDS}`,
    );

    expect(succeeded).toBe(1);
    expect(holdRows[0].count).toBe(1);
  });
});
