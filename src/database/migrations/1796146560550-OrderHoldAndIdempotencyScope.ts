import { MigrationInterface, QueryRunner } from 'typeorm';

export class OrderHoldAndIdempotencyScope1796146560550 implements MigrationInterface {
  name = 'OrderHoldAndIdempotencyScope1796146560550';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "orders" ADD "holdId" uuid NOT NULL`);
    await queryRunner.query(
      `ALTER TABLE "orders" ADD CONSTRAINT "UQ_e76ef48a3013e636075a63bf39d" UNIQUE ("holdId")`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP CONSTRAINT "UQ_1881ab845832ad82c4e45f5fe3b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ALTER COLUMN "idempotencyKey" TYPE character varying(255)`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ALTER COLUMN "idempotencyKey" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ADD CONSTRAINT "UQ_dd369f541be59ba280e886423f4" UNIQUE ("userId", "idempotencyKey")`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ADD CONSTRAINT "FK_e76ef48a3013e636075a63bf39d" FOREIGN KEY ("holdId") REFERENCES "holds"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "orders" DROP CONSTRAINT "FK_e76ef48a3013e636075a63bf39d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP CONSTRAINT "UQ_dd369f541be59ba280e886423f4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ALTER COLUMN "idempotencyKey" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ALTER COLUMN "idempotencyKey" TYPE character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ADD CONSTRAINT "UQ_1881ab845832ad82c4e45f5fe3b" UNIQUE ("idempotencyKey")`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP CONSTRAINT "UQ_e76ef48a3013e636075a63bf39d"`,
    );
    await queryRunner.query(`ALTER TABLE "orders" DROP COLUMN "holdId"`);
  }
}
