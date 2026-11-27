import { MigrationInterface, QueryRunner } from 'typeorm';

export class PaginationIndexes1795800629191 implements MigrationInterface {
  name = 'PaginationIndexes1795800629191';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "events" ALTER COLUMN "startsAt" TYPE TIMESTAMP(3) WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ALTER COLUMN "createdAt" TYPE TIMESTAMP(3) WITH TIME ZONE`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_316194f0aecdfd4864ed38804a" ON "events"  ("startsAt", "id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bb661f58ac53a3760b79315fce" ON "orders"  ("userId", "createdAt", "id") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_bb661f58ac53a3760b79315fce"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_316194f0aecdfd4864ed38804a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ALTER COLUMN "createdAt" TYPE TIMESTAMP(6) WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "events" ALTER COLUMN "startsAt" TYPE TIMESTAMP(6) WITH TIME ZONE`,
    );
  }
}
