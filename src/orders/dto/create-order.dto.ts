import { IsUUID } from 'class-validator';

export class CreateOrderDto {
  @IsUUID()
  holdId: string;
}
