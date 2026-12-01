import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1795550399472 implements MigrationInterface {
  name = 'InitialSchema1795550399472';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(
      `CREATE TYPE "public"."seat_status" AS ENUM('available', 'held', 'sold')`,
    );
    await queryRunner.query(
      `CREATE TABLE "seats" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "eventId" uuid NOT NULL, "row" character varying NOT NULL, "number" integer NOT NULL, "priceCents" integer NOT NULL, "status" "public"."seat_status" NOT NULL DEFAULT 'available', "version" integer NOT NULL, CONSTRAINT "UQ_513f886d9352c280f8039c97e64" UNIQUE ("eventId", "row", "number"), CONSTRAINT "PK_3fbc74bb4638600c506dcb777a7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "events" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "description" text, "venue" character varying NOT NULL, "startsAt" TIMESTAMP WITH TIME ZONE NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_40731c7151fe4be3116e45ddf73" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."user_role" AS ENUM('admin', 'user')`,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" character varying NOT NULL, "passwordHash" character varying NOT NULL, "role" "public"."user_role" NOT NULL DEFAULT 'user', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."order_status" AS ENUM('pending', 'confirmed', 'cancelled')`,
    );
    await queryRunner.query(
      `CREATE TABLE "orders" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "eventId" uuid NOT NULL, "totalCents" integer NOT NULL, "status" "public"."order_status" NOT NULL DEFAULT 'pending', "idempotencyKey" character varying, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_1881ab845832ad82c4e45f5fe3b" UNIQUE ("idempotencyKey"), CONSTRAINT "PK_710e2d4957aa5878dfe94e4ac2f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."hold_status" AS ENUM('active', 'expired', 'converted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "holds" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "eventId" uuid NOT NULL, "status" "public"."hold_status" NOT NULL DEFAULT 'active', "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a8a21700a256e0267fb43f4f7ae" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_32c586c52aac18e4132f556b01" ON "holds"  ("expiresAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "order_seats" ("orderId" uuid NOT NULL, "seatId" uuid NOT NULL, CONSTRAINT "PK_9acc7e04810ff676f517ffaf7e9" PRIMARY KEY ("orderId", "seatId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_65d4ce598895fa287a40d49ca6" ON "order_seats"  ("orderId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_95c231b395f2129b06e5cdc2be" ON "order_seats"  ("seatId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "hold_seats" ("holdId" uuid NOT NULL, "seatId" uuid NOT NULL, CONSTRAINT "PK_29a28e462aa1c86e5f134859096" PRIMARY KEY ("holdId", "seatId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f3df1cd343c16d2bdeabb6415f" ON "hold_seats"  ("holdId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cd22b29c9d3c22a1df6f9f8bb6" ON "hold_seats"  ("seatId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "seats" ADD CONSTRAINT "FK_6210375248736d2a49320300506" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ADD CONSTRAINT "FK_151b79a83ba240b0cb31b2302d1" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ADD CONSTRAINT "FK_80f390b083014fd69ec40b8c38c" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "holds" ADD CONSTRAINT "FK_32d2a27575351fad3c1c5f9b57c" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "holds" ADD CONSTRAINT "FK_c45ceebe99c27c78d4313f72b5a" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_seats" ADD CONSTRAINT "FK_65d4ce598895fa287a40d49ca60" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_seats" ADD CONSTRAINT "FK_95c231b395f2129b06e5cdc2beb" FOREIGN KEY ("seatId") REFERENCES "seats"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "hold_seats" ADD CONSTRAINT "FK_f3df1cd343c16d2bdeabb6415f0" FOREIGN KEY ("holdId") REFERENCES "holds"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "hold_seats" ADD CONSTRAINT "FK_cd22b29c9d3c22a1df6f9f8bb65" FOREIGN KEY ("seatId") REFERENCES "seats"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "hold_seats" DROP CONSTRAINT "FK_cd22b29c9d3c22a1df6f9f8bb65"`,
    );
    await queryRunner.query(
      `ALTER TABLE "hold_seats" DROP CONSTRAINT "FK_f3df1cd343c16d2bdeabb6415f0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_seats" DROP CONSTRAINT "FK_95c231b395f2129b06e5cdc2beb"`,
    );
    await queryRunner.query(
      `ALTER TABLE "order_seats" DROP CONSTRAINT "FK_65d4ce598895fa287a40d49ca60"`,
    );
    await queryRunner.query(
      `ALTER TABLE "holds" DROP CONSTRAINT "FK_c45ceebe99c27c78d4313f72b5a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "holds" DROP CONSTRAINT "FK_32d2a27575351fad3c1c5f9b57c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP CONSTRAINT "FK_80f390b083014fd69ec40b8c38c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" DROP CONSTRAINT "FK_151b79a83ba240b0cb31b2302d1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "seats" DROP CONSTRAINT "FK_6210375248736d2a49320300506"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_cd22b29c9d3c22a1df6f9f8bb6"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_f3df1cd343c16d2bdeabb6415f"`,
    );
    await queryRunner.query(`DROP TABLE "hold_seats"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_95c231b395f2129b06e5cdc2be"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_65d4ce598895fa287a40d49ca6"`,
    );
    await queryRunner.query(`DROP TABLE "order_seats"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_32c586c52aac18e4132f556b01"`,
    );
    await queryRunner.query(`DROP TABLE "holds"`);
    await queryRunner.query(`DROP TYPE "public"."hold_status"`);
    await queryRunner.query(`DROP TABLE "orders"`);
    await queryRunner.query(`DROP TYPE "public"."order_status"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "public"."user_role"`);
    await queryRunner.query(`DROP TABLE "events"`);
    await queryRunner.query(`DROP TABLE "seats"`);
    await queryRunner.query(`DROP TYPE "public"."seat_status"`);
  }
}
