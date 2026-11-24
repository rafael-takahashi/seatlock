import type { PostgresDataSourceOptions } from 'typeorm/driver/postgres/PostgresDataSourceOptions.js';

function required(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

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
