import { User } from './user.entity';

export interface NewUser {
  email: string;
  passwordHash: string;
}

export abstract class UsersRepository {
  abstract findById(id: string): Promise<User | null>;
  abstract findByEmail(email: string): Promise<User | null>;
  abstract createIfEmailFree(user: NewUser): Promise<boolean>;
}
