import { TEST_DATABASE, testDataSource } from './test-database';

export default async function globalSetup(): Promise<void> {
  const admin = testDataSource('postgres');
  await admin.initialize();
  const existing: unknown[] = await admin.query(
    'SELECT 1 FROM pg_database WHERE datname = $1',
    [TEST_DATABASE],
  );
  if (existing.length === 0) {
    await admin.query(`CREATE DATABASE ${TEST_DATABASE}`);
  }
  await admin.destroy();

  const test = testDataSource();
  await test.initialize();
  await test.runMigrations();
  await test.destroy();
}
