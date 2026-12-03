import { readFileSync } from "node:fs";
import { DataSource } from "typeorm";
import { deriveTestDatabaseUrl } from "./db-url.js";

export default async function setup(): Promise<void> {
  const devUrl =
    process.env.POSTGRES_URL ?? "postgresql://postgres:postgres@localhost:5432/postgres";

  const testUrl = new URL(deriveTestDatabaseUrl(devUrl));
  const dbName = decodeURIComponent(testUrl.pathname.replace(/^\//, ""));

  const adminUrl = new URL(testUrl.toString());
  adminUrl.pathname = "/postgres";

  const admin = new DataSource({ type: "postgres", url: adminUrl.toString() });
  await admin.initialize();
  try {
    const rows = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
    if (rows.length === 0) {
      await admin.query(`CREATE DATABASE "${dbName.replace(/"/g, '""')}"`);
    }
  } finally {
    await admin.destroy();
  }

  const db = new DataSource({ type: "postgres", url: testUrl.toString() });
  await db.initialize();
  try {
    await db.query(`
      DROP TABLE IF EXISTS comments CASCADE;
      DROP TABLE IF EXISTS tasks CASCADE;
      DROP TABLE IF EXISTS project_members CASCADE;
      DROP TABLE IF EXISTS sessions CASCADE;
      DROP TABLE IF EXISTS refresh_tokens CASCADE;
      DROP TABLE IF EXISTS projects CASCADE;
      DROP TABLE IF EXISTS users CASCADE;
      DROP TABLE IF EXISTS migrations CASCADE;
      DROP TYPE IF EXISTS project_members_role_enum;
    `);

    await db.query(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  } finally {
    await db.destroy();
  }
}
