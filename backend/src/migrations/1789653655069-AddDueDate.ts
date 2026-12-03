import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddDueDate1789653655069 implements MigrationInterface {
	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`ALTER TABLE "tasks" ADD "fixed_date" TIMESTAMPTZ`);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`ALTER TABLE "tasks" DROP COLUMN "fixed_date"`);
	}
}
