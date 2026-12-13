import { MigrationInterface, QueryRunner } from 'typeorm';

export class OrderConfirmation1797165236578 implements MigrationInterface {
  name = 'OrderConfirmation1797165236578';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "orders" ADD "confirmationSentAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ADD "confirmationFailedAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ADD "confirmationAttempts" integer NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ADD "confirmationError" text`,
    );
    await queryRunner.query(
      `UPDATE "orders" SET "confirmationSentAt" = "createdAt"`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_43da26cb5ce86ce28e985d592c" ON "orders" ("createdAt") WHERE "confirmationSentAt" IS NULL AND "confirmationFailedAt" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_43da26cb5ce86ce28e985d592c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP COLUMN "confirmationError"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP COLUMN "confirmationAttempts"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP COLUMN "confirmationFailedAt"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP COLUMN "confirmationSentAt"`,
    );
  }
}
