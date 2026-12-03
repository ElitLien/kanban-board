import { AppDataSource, disconnectDb, initializeDb } from "../src/db/data-source.js";
import { Comment, Project, Task } from "../src/db/entities/index.js";

const BODIES = [
  "Started working on this — keeping you posted 👍",
  "Need to clarify the requirements with the team.",
  "Looks good, just needs testing.",
  "Added details to the task description.",
  "Done, ready for review ✅",
  "Have a question about the implementation — let's discuss on the call.",
];

async function main(): Promise<void> {
  await initializeDb();

  const tasks = await AppDataSource.getRepository(Task).find({ order: { id: "ASC" } });
  const projects = await AppDataSource.getRepository(Project).find();
  const commentRepo = AppDataSource.getRepository(Comment);

  const ownerByProject = new Map(projects.map((p) => [p.id, p.ownerId]));

  console.log(`🌱 Adding comments to ${tasks.length} tasks...\n`);

  let total = 0;
  for (const task of tasks) {
    const authorId = ownerByProject.get(task.projectId);
    if (authorId === undefined) continue;

    const rows = [
      { body: BODIES[task.id % BODIES.length], taskId: task.id, authorId },
      { body: BODIES[(task.id + 3) % BODIES.length], taskId: task.id, authorId },
    ];

    await commentRepo.insert(rows);
    total += rows.length;
  }

  console.log(`✅ Done. Inserted ${total} comments.`);
}

main()
  .catch((error) => {
    console.error("❌ Error:", error);
    process.exit(1);
  })
  .finally(() => void disconnectDb());
