import { AppDataSource, disconnectDb, initializeDb } from "../src/db/data-source.js";

async function main(): Promise<void> {
  await initializeDb();
  console.log("👥 Member backfill: making project owners into owners...\n");

  const inserted: Array<{ id: number; project_id: number; user_id: number; role: string }> =
    await AppDataSource.query(`
      INSERT INTO project_members (project_id, user_id, role)
      SELECT p.id, p.owner_id, 'owner'
      FROM projects p
      WHERE NOT EXISTS (
        SELECT 1 FROM project_members m
        WHERE m.project_id = p.id AND m.user_id = p.owner_id
      )
      RETURNING id, project_id, user_id, role
    `);

  const [{ projects }] = await AppDataSource.query(
    `SELECT count(*)::int AS projects FROM projects`,
  );
  const [{ members }] = await AppDataSource.query(
    `SELECT count(*)::int AS members FROM project_members`,
  );

  console.log(`✅ New records added: ${inserted.length}`);
  for (const row of inserted) {
    console.log(`   project_id=${row.project_id}  user_id=${row.user_id}  role=${row.role}`);
  }
  console.log(`\n📊 Total: projects ${projects}, rows in project_members ${members}`);

  if (inserted.length === 0) {
    console.log("\n💡 Nothing added — every project's owner is already a member.");
  }
}

main()
  .catch((error) => {
    console.error("❌ Backfill error:", error);
    process.exit(1);
  })
  .finally(() => void disconnectDb());
