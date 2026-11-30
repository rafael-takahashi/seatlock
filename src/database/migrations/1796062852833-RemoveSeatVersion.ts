import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveSeatVersion1796062852833 implements MigrationInterface {
  name = 'RemoveSeatVersion1796062852833';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "seats" DROP COLUMN "version"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "seats" ADD "version" integer NOT NULL DEFAULT 1`,
    );
    await queryRunner.query(
      `ALTER TABLE "seats" ALTER COLUMN "version" DROP DEFAULT`,
    );
  }
}
