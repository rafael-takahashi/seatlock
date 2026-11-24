import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { databaseConfig } from './database.config';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

export default new DataSource({
  ...databaseConfig(),
  entities: [__dirname + '/../**/*.entity.{ts,js}'],
  migrations: [__dirname + '/migrations/*.{ts,js}'],
});
