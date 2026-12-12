import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RefreshToken } from './refresh-token.entity';
import { RefreshTokensRepository } from './refresh-tokens.repository';
import { TypeOrmRefreshTokensRepository } from './typeorm-refresh-tokens.repository';

@Module({
  imports: [TypeOrmModule.forFeature([RefreshToken])],
  providers: [
    {
      provide: RefreshTokensRepository,
      useClass: TypeOrmRefreshTokensRepository,
    },
  ],
  exports: [RefreshTokensRepository],
})
export class RefreshTokensModule {}
