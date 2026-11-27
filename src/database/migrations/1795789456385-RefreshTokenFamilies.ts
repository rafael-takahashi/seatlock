import { MigrationInterface, QueryRunner } from 'typeorm';

export class RefreshTokenFamilies1795789456385 implements MigrationInterface {
  name = 'RefreshTokenFamilies1795789456385';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" ADD "familyId" uuid NOT NULL`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."refresh_token_revoked_reason" AS ENUM('rotated', 'logout', 'reuse_detected')`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" ADD "revokedReason" "public"."refresh_token_revoked_reason"`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_40e9a8b923a1b3fb4429a5c624" ON "refresh_tokens"  ("familyId") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_40e9a8b923a1b3fb4429a5c624"`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" DROP COLUMN "revokedReason"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."refresh_token_revoked_reason"`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" DROP COLUMN "familyId"`,
    );
  }
}
