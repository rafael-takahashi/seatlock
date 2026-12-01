import { MigrationInterface, QueryRunner } from 'typeorm';

const TABLES = [
  'users',
  'refresh_tokens',
  'events',
  'seats',
  'holds',
  'orders',
];

export class UuidV7PrimaryKeys1796149273525 implements MigrationInterface {
  name = 'UuidV7PrimaryKeys1796149273525';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of TABLES) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "id" SET DEFAULT uuidv7()`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of TABLES) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "id" SET DEFAULT uuid_generate_v4()`,
      );
    }
  }
}
