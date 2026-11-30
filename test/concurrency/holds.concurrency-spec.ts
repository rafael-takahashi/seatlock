import { randomInt, randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { Event } from '../../src/events/event.entity';
import { Seat } from '../../src/events/seat.entity';
import { HoldsRepository } from '../../src/holds/holds.repository';
import { OptimisticHoldsRepository } from '../../src/holds/optimistic-holds.repository';
import { PessimisticHoldsRepository } from '../../src/holds/pessimistic-holds.repository';
import { User } from '../../src/users/user.entity';
import { testDataSource } from './test-database';

const PARALLEL_HOLDS = 50;
const POOL_SIZE = 10;

describe.each([
  ['pessimistic', PessimisticHoldsRepository],
  ['optimistic', OptimisticHoldsRepository],
])('%s holds under concurrency', (strategy, Repository) => {
  let dataSource: DataSource;
  let repository: HoldsRepository;

  beforeAll(async () => {
    dataSource = testDataSource();
    await dataSource.initialize();
    await Promise.all(
      Array.from({ length: POOL_SIZE }, () =>
        dataSource.query('SELECT pg_sleep(0.1)'),
      ),
    );
    repository = new Repository(dataSource);
  });

  beforeEach(async () => {
    await dataSource.query('TRUNCATE users, events CASCADE');
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  async function createEventWithSeats(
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

  function createUsers(count: number): Promise<User[]> {
    return dataSource.getRepository(User).save(
      Array.from({ length: count }, () => ({
        email: `${randomUUID()}@example.com`,
        passwordHash: 'unused',
      })),
    );
  }

  function shuffledSample<T>(items: T[], size: number): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, size);
  }

  async function maxHoldsPerSeat(eventId: string): Promise<number> {
    const rows: { max: number | null }[] = await dataSource.query(
      `SELECT max(holds)::int AS max FROM (
         SELECT count(*) AS holds FROM hold_seats hs
         JOIN seats s ON s.id = hs."seatId"
         WHERE s."eventId" = $1
         GROUP BY hs."seatId"
       ) per_seat`,
      [eventId],
    );
    return rows[0].max ?? 0;
  }

  it(`lets exactly 1 of ${PARALLEL_HOLDS} parallel holds take the last seat`, async () => {
    const {
      event,
      seats: [seat],
    } = await createEventWithSeats(1);
    const users = await createUsers(PARALLEL_HOLDS);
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
    console.log(
      `${strategy} last seat: succeeded=${succeeded} of ${PARALLEL_HOLDS}`,
    );
    expect(succeeded).toBe(1);
    expect(await maxHoldsPerSeat(event.id)).toBe(1);
  });

  it(`never deadlocks when ${PARALLEL_HOLDS} holds lock overlapping seats in different orders`, async () => {
    const { event, seats } = await createEventWithSeats(20);
    const users = await createUsers(PARALLEL_HOLDS);
    const seatIds = seats.map((seat) => seat.id);
    const expiresAt = new Date(Date.now() + 60_000);

    const results = await Promise.allSettled(
      users.map((user) =>
        repository.holdSeats({
          userId: user.id,
          eventId: event.id,
          seatIds: shuffledSample(seatIds, randomInt(2, 9)),
          expiresAt,
        }),
      ),
    );

    const errors = results
      .filter((result) => result.status === 'rejected')
      .map((result) => String(result.reason));
    console.log(
      `${strategy} overlapping seats: errors=${errors.length} of ${PARALLEL_HOLDS}`,
      errors.slice(0, 3),
    );
    expect(errors).toEqual([]);
    expect(await maxHoldsPerSeat(event.id)).toBe(1);
  });
});
