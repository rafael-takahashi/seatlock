import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RefreshToken } from './refresh-token.entity';
import {
  NewRefreshToken,
  RefreshTokensRepository,
} from './refresh-tokens.repository';

@Injectable()
export class TypeOrmRefreshTokensRepository extends RefreshTokensRepository {
  constructor(
    @InjectRepository(RefreshToken)
    private readonly tokens: Repository<RefreshToken>,
  ) {
    super();
  }

  async create(token: NewRefreshToken): Promise<void> {
    await this.tokens.insert(token);
  }
}
