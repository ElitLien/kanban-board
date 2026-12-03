import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DataSource } from "typeorm";

const RESET = process.argv.includes("--reset");

const DROP_SQL = `
  DROP TABLE IF EXISTS comments CASCADE;
  DROP TABLE IF EXISTS tasks CASCADE;
  DROP TABLE IF EXISTS sessions CASCADE;
  DROP TABLE IF EXISTS refresh_tokens CASCADE;
  DROP TABLE IF EXISTS projects CASCADE;
  DROP TABLE IF EXISTS users CASCADE;
`;

async function main(): Promise<void> {
  const connectionString = process.env.POSTGRES_URL;
  if (!connectionString) {
    console.error("❌ POSTGRES_URL is not set. Check .env");
    process.exit(1);
  }

  const schemaSql = readFileSync(
    fileURLToPath(new URL("./schema.sql", import.meta.url)),
    "utf8",
  );

  const dataSource = new DataSource({ type: "postgres", url: connectionString });
  await dataSource.initialize();

  try {
    if (RESET) {
      console.log("🧨 Dropping all tables...");
      await dataSource.query(DROP_SQL);
    }

    console.log("📐 Applying the schema from db/schema.sql...");

    await dataSource.query(schemaSql);

    console.log("✅ Done. The database structure is synced with the schema.");
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error) => {
  console.error("❌ Error applying the schema:", error);

  process.exit(1);
});
