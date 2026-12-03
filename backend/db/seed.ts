import { AppDataSource, disconnectDb, initializeDb } from "../src/db/data-source.js";
import { Project, Task, User } from "../src/db/entities/index.js";
import { hashPassword } from "../src/utils/password.js";

async function insertTask(
  projectId: number,
  task: {
    title: string;
    description?: string | null;
    status?: string;
    priority?: string;
    position?: number;
    assigneeId?: number | null;
    dueDate?: Date | null;
  },
): Promise<void> {
  const taskRepository = AppDataSource.getRepository(Task);

  await taskRepository.insert({
    title: task.title,
    description: task.description ?? null,
    status: task.status ?? "todo",
    priority: task.priority ?? "medium",
    position: task.position ?? 1000,
    projectId,
    assigneeId: task.assigneeId ?? null,
    dueDate: task.dueDate ?? null,
  });
}

async function main(): Promise<void> {
  await initializeDb();
  console.log("🌱 Seeding the database with test data...\n");

  const users = AppDataSource.getRepository(User);
  const projects = AppDataSource.getRepository(Project);

  await AppDataSource.query("TRUNCATE comments, tasks, sessions, projects, users CASCADE");

  const passwordHash = await hashPassword("password123");

  const alice = await users.save(
    users.create({ email: "alice@example.com", name: "Alice Kovalenko", passwordHash }),
  );
  const bob = await users.save(
    users.create({ email: "bob@example.com", name: "Bob Melnyk", passwordHash }),
  );

  const website = await projects.save(
    projects.create({
      name: "Website redesign",
      description: "Updating the homepage and the catalog",
      ownerId: alice.id,
    }),
  );

  await insertTask(website.id, {
    title: "Gather requirements from the client",
    description: "Compile a list of pages that need reworking",
    status: "done",
    priority: "high",
    position: 1000,
    assigneeId: alice.id,
  });
  await insertTask(website.id, {
    title: "Draw mockups in Figma",
    status: "in_progress",
    priority: "high",
    position: 1000,
    assigneeId: alice.id,
    dueDate: new Date("2026-08-15"),
  });
  await insertTask(website.id, {
    title: "Build the homepage",
    status: "todo",
    priority: "medium",
    position: 1000,
    assigneeId: bob.id,
    dueDate: new Date("2026-09-01"),
  });
  await insertTask(website.id, {
    title: "Set up analytics",
    status: "todo",
    priority: "low",
    position: 2000,
  });

  const api = await projects.save(
    projects.create({
      name: "Mobile app",
      description: "MVP for iOS and Android",
      ownerId: alice.id,
    }),
  );

  await insertTask(api.id, { title: "Choose the stack", status: "done", priority: "high", position: 1000 });
  await insertTask(api.id, { title: "Design the API", status: "in_progress", priority: "high", position: 1000 });
  await insertTask(api.id, { title: "Authorization screen", status: "todo", priority: "medium", position: 1000 });

  const bobProject = await projects.save(
    projects.create({
      name: "Bob's private project",
      description: "Alice should NOT see it — verify that!",
      ownerId: bob.id,
    }),
  );
  await insertTask(bobProject.id, { title: "Secret task", status: "todo", priority: "low", position: 1000 });

  console.log("✅ Done!\n");
  console.log("┌─────────────────────────────────────────────────────┐");
  console.log("│  TEST ACCOUNTS (password for both: password123)      │");
  console.log("├─────────────────────────────────────────────────────┤");
  console.log("│  alice@example.com  — 2 projects, 7 tasks            │");
  console.log("│  bob@example.com    — 1 project,  1 task             │");
  console.log("└─────────────────────────────────────────────────────┘\n");
  console.log(`   Project "${website.name}": 4 tasks`);
  console.log(`   Project "${api.name}": 3 tasks`);
  console.log(`   Bob's project (id: ${bobProject.id})\n`);
  console.log("💡 Try: log in as Alice and request Bob's project —");
  console.log("   you should get 404. This is a data-isolation check.\n");
}

main()
  .catch((error) => {
    console.error("❌ Seed error:", error);

    process.exit(1);
  })
  .finally(() => void disconnectDb());
