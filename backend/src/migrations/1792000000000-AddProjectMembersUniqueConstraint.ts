import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddProjectMembersUniqueConstraint1792000000000 implements MigrationInterface {
  name = "AddProjectMembersUniqueConstraint1792000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "project_members" ADD CONSTRAINT "uq_project_members_project_user" UNIQUE ("project_id", "user_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "project_members" DROP CONSTRAINT "uq_project_members_project_user"`,
    );
  }
}
