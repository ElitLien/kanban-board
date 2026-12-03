import { AppDataSource, disconnectDb, initializeDb } from "../src/db/data-source.js";
import { Project, Task } from "../src/db/entities/index.js";

const TASK_TEMPLATE: Array<{
  title: string;
  description: string;
  status: string;
  priority: string;
  position: number;
  dueOffsetDays: number | null;
}> = [
  { title: "Gather requirements", description: "Compile a list of the project's goals and constraints", status: "done", priority: "medium", position: 1000, dueOffsetDays: null },
  { title: "Set up the repository and CI", description: "Base structure, linter, pipeline", status: "done", priority: "low", position: 2000, dueOffsetDays: null },
  { title: "Design the interface", description: "Mockups of the key screens in Figma", status: "in_progress", priority: "high", position: 1000, dueOffsetDays: 5 },
  { title: "Implement the core functionality", description: "Application logic and API integration", status: "in_progress", priority: "medium", position: 2000, dueOffsetDays: 10 },
  { title: "Write tests", description: "Cover the key scenarios with unit and e2e tests", status: "todo", priority: "medium", position: 1000, dueOffsetDays: 14 },
  { title: "Prepare for release", description: "Final check, documentation, deployment", status: "todo", priority: "high", position: 2000, dueOffsetDays: 21 },
];

async function main(): Promise<void> {
  await initializeDb();

  const projects = await AppDataSource.getRepository(Project).find({ order: { id: "ASC" } });
  const taskRepo = AppDataSource.getRepository(Task);

  console.log(`🌱 Adding tasks to ${projects.length} project(s)...\n`);

  const now = Date.now();
  let totalInserted = 0;

  for (const project of projects) {
    const rows = TASK_TEMPLATE.map((t) => ({
      title: t.title,
      description: t.description,
      status: t.status,
      priority: t.priority,
      position: t.position,
      projectId: project.id,

      assigneeId: project.ownerId,
      dueDate: t.dueOffsetDays === null ? null : new Date(now + t.dueOffsetDays * 86_400_000),
    }));

    await taskRepo.insert(rows);
    totalInserted += rows.length;
    console.log(`  • "${project.name}" (id ${project.id}) → +${rows.length} tasks`);
  }

  console.log(`\n✅ Done. Inserted ${totalInserted} tasks in ${projects.length} project(s).`);
  console.log("   Each project received 2 tasks with statuses todo / in_progress / done.");
}

main()
  .catch((error) => {
    console.error("❌ Error:", error);
    process.exit(1);
  })
  .finally(() => void disconnectDb());
