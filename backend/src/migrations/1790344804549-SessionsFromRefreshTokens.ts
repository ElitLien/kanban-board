import type { MigrationInterface, QueryRunner } from "typeorm";

export class SessionsFromRefreshTokens1790344804549 implements MigrationInterface {
	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`ALTER TABLE "refresh_tokens" RENAME TO "sessions"`);
		await queryRunner.query(
			`ALTER TABLE "sessions" RENAME COLUMN "token_hash" TO "refresh_token_hash"`,
		);

		await queryRunner.query(
			`ALTER TABLE "sessions" RENAME CONSTRAINT "refresh_tokens_pkey" TO "sessions_pkey"`,
		);
		await queryRunner.query(
			`ALTER TABLE "sessions" RENAME CONSTRAINT "refresh_tokens_token_hash_key" TO "sessions_refresh_token_hash_key"`,
		);
		await queryRunner.query(
			`ALTER TABLE "sessions" RENAME CONSTRAINT "refresh_tokens_user_id_fkey" TO "sessions_user_id_fkey"`,
		);
		await queryRunner.query(
			`ALTER INDEX "idx_refresh_tokens_user_id" RENAME TO "idx_sessions_user_id"`,
		);

		await queryRunner.query(`ALTER TABLE "sessions" ADD "previous_token_hash" text`);
		await queryRunner.query(
			`ALTER TABLE "sessions" ADD CONSTRAINT "sessions_previous_token_hash_key" UNIQUE ("previous_token_hash")`,
		);
		await queryRunner.query(`ALTER TABLE "sessions" ADD "rotated_at" TIMESTAMPTZ`);
		await queryRunner.query(`ALTER TABLE "sessions" ADD "user_agent" text`);
		await queryRunner.query(`ALTER TABLE "sessions" ADD "ip" inet`);

		await queryRunner.query(
			`ALTER TABLE "sessions" ADD "last_used_at" TIMESTAMPTZ NOT NULL DEFAULT now()`,
		);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "last_used_at"`);
		await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "ip"`);
		await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "user_agent"`);
		await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "rotated_at"`);
		await queryRunner.query(
			`ALTER TABLE "sessions" DROP CONSTRAINT "sessions_previous_token_hash_key"`,
		);
		await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "previous_token_hash"`);

		await queryRunner.query(
			`ALTER INDEX "idx_sessions_user_id" RENAME TO "idx_refresh_tokens_user_id"`,
		);
		await queryRunner.query(
			`ALTER TABLE "sessions" RENAME CONSTRAINT "sessions_user_id_fkey" TO "refresh_tokens_user_id_fkey"`,
		);
		await queryRunner.query(
			`ALTER TABLE "sessions" RENAME CONSTRAINT "sessions_refresh_token_hash_key" TO "refresh_tokens_token_hash_key"`,
		);
		await queryRunner.query(
			`ALTER TABLE "sessions" RENAME CONSTRAINT "sessions_pkey" TO "refresh_tokens_pkey"`,
		);
		await queryRunner.query(
			`ALTER TABLE "sessions" RENAME COLUMN "refresh_token_hash" TO "token_hash"`,
		);
		await queryRunner.query(`ALTER TABLE "sessions" RENAME TO "refresh_tokens"`);
	}
}
