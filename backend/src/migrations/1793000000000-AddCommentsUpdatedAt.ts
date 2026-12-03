import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddCommentsUpdatedAt1793000000000 implements MigrationInterface {
  name = "AddCommentsUpdatedAt1793000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "comments" ADD COLUMN IF NOT EXISTS "updated_at" timestamptz NOT NULL DEFAULT now()`,
    );

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
      BEGIN
        NEW.updated_at := now();
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);

    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trg_comments_updated_at ON "comments"`,
    );
    await queryRunner.query(`
      CREATE TRIGGER trg_comments_updated_at
        BEFORE UPDATE ON "comments"
        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trg_comments_updated_at ON "comments"`,
    );
    await queryRunner.query(
      `ALTER TABLE "comments" DROP COLUMN IF EXISTS "updated_at"`,
    );
  }
}
