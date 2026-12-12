import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseConfig } from './database.config';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        ...databaseConfig(),
        entities: [__dirname + '/../**/*.entity.{ts,js}'],
        synchronize: false,
      }),
    }),
  ],
})
export class DatabaseModule {}
