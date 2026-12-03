import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddTasksKeysetIndex1791309025907 implements MigrationInterface {
	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`CREATE INDEX IF NOT EXISTS "idx_tasks_project_position_id" ON "tasks" ("project_id", "position", "id")`,
		);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP INDEX IF EXISTS "idx_tasks_project_position_id"`);
	}
}
