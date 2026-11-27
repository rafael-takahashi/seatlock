import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TypeOrmUsersRepository } from './typeorm-users.repository';
import { User } from './user.entity';
import { UsersRepository } from './users.repository';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  providers: [{ provide: UsersRepository, useClass: TypeOrmUsersRepository }],
  exports: [UsersRepository],
})
export class UsersModule {}
