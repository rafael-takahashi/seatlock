import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { User, UserRole } from '../users/user.entity';
import { UsersRepository } from '../users/users.repository';
import { LoginDto } from './dto/login.dto';
import { SignupDto } from './dto/signup.dto';

export interface PublicUser {
  id: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

const toPublicUser = ({ id, email, role, createdAt }: User): PublicUser => ({
  id,
  email,
  role,
  createdAt,
});

@Injectable()
export class AuthService {
  private readonly dummyHash = argon2.hash('dummy-password');

  constructor(private readonly users: UsersRepository) {}

  async signup(dto: SignupDto): Promise<PublicUser> {
    if (await this.users.findByEmail(dto.email)) {
      throw new ConflictException('Email already registered');
    }
    const passwordHash = await argon2.hash(dto.password);
    const user = await this.users.create({ email: dto.email, passwordHash });
    return toPublicUser(user);
  }

  async login(dto: LoginDto): Promise<PublicUser> {
    const user = await this.users.findByEmail(dto.email);
    const hash = user?.passwordHash ?? (await this.dummyHash);
    const valid = await argon2.verify(hash, dto.password);
    if (!user || !valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return toPublicUser(user);
  }
}
