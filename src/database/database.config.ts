import type { PostgresDataSourceOptions } from 'typeorm/driver/postgres/PostgresDataSourceOptions.js';
import { required } from '../config/env';

export function databaseConfig(): PostgresDataSourceOptions {
  return {
    type: 'postgres',
    host: required('DATABASE_HOST'),
    port: Number(required('DATABASE_PORT')),
    username: required('DATABASE_USER'),
    password: required('DATABASE_PASSWORD'),
    database: required('DATABASE_NAME'),
  };
}
