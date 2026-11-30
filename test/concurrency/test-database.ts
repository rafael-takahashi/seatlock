import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { databaseConfig } from '../../src/database/database.config';

export const TEST_DATABASE = 'seatlock_test';

export function testDataSource(database = TEST_DATABASE): DataSource {
  if (existsSync('.env')) {
    process.loadEnvFile('.env');
  }
  return new DataSource({
    ...databaseConfig(),
    database,
    entities: [__dirname + '/../../src/**/*.entity.{ts,js}'],
    migrations: [__dirname + '/../../src/database/migrations/*.{ts,js}'],
  });
}
