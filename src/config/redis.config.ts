import { required } from './env';

export interface RedisConfig {
  host: string;
  port: number;
}

export function redisConfig(): RedisConfig {
  return {
    host: required('REDIS_HOST'),
    port: Number(required('REDIS_PORT')),
  };
}
