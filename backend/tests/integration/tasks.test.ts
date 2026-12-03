import type { Express } from "express";
import { beforeAll, describe, expect, it } from "vitest";
import {
  authDelete,
  authGet,
  authPatch,
  authPost,
  createProject,
  createTask,
  createUser,
  makeApp,
} from "../helpers/api.js";

let app: Express;

beforeAll(() => {
  app = makeApp();
});

describe("Task creation", () => {
  it("creates a task in a project (201)", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);

    const res = await authPost(app, `/api/projects/${project.id}/tasks`, user.accessToken, {
      title: "Write tests",
      description: "Cover the tasks module",
      priority: "high",
    });

    expect(res.status).toBe(201);
    expect(res.body.title).toBe("Write tests");
    expect(res.body.priority).toBe("high");
    expect(res.body.projectId).toBe(project.id);
  });

  it("applies default values", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);

    const res = await authPost(app, `/api/projects/${project.id}/tasks`, user.accessToken, {
      title: "Minimal task",
    });

    expect(res.body.status).toBe("todo");
    expect(res.body.priority).toBe("medium");
    expect(res.body.assigneeId).toBeNull();
    expect(res.body.dueDate).toBeNull();
  });

  it("new tasks go to the end of the column", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);

    const first = await createTask(app, user.accessToken, project.id, { title: "First" });
    const second = await createTask(app, user.accessToken, project.id, { title: "Second" });

    expect(second.position as number).toBeGreaterThan(first.position as number);
  });

  it("accepts an ISO-format due date and returns it back", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);

    const res = await authPost(app, `/api/projects/${project.id}/tasks`, user.accessToken, {
      title: "With due date",
      dueDate: "2026-12-31T23:59:59.000Z",
    });

    expect(res.status).toBe(201);
    expect(new Date(res.body.dueDate).toISOString()).toBe("2026-12-31T23:59:59.000Z");
  });

  it.each([
    ["empty title", { title: "" }],
    ["no title", { description: "description only" }],
    ["unknown status", { title: "Test", status: "nonexistent" }],
    ["unknown priority", { title: "Test", priority: "urgent!!!" }],
    ["assigneeId is not a number", { title: "Test", assigneeId: "not-a-number" }],
    ["date is not a date", { title: "Test", dueDate: "sometime later" }],
  ])("rejects invalid data: %s (422)", async (_label, payload) => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);

    const res = await authPost(app, `/api/projects/${project.id}/tasks`, user.accessToken, payload);
    expect(res.status).toBe(422);
  });

  it("rejects a non-existent assignee (400)", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);

    const res = await authPost(app, `/api/projects/${project.id}/tasks`, user.accessToken, {
      title: "Task",
      assigneeId: 999999,
    });

    expect(res.status).toBe(400);
  });

  it("does not allow creating a task in another user's project (404)", async () => {
    const alice = await createUser(app, { email: "a-task@example.com" });
    const bob = await createUser(app, { email: "b-task@example.com" });
    const bobProject = await createProject(app, bob.accessToken);

    const res = await authPost(app, `/api/projects/${bobProject.id}/tasks`, alice.accessToken, {
      title: "Uninvited guest",
    });

    expect(res.status).toBe(404);
  });
});

describe("Reading and updating tasks", () => {
  it("reads a task with assignee data", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);
    const task = await createTask(app, user.accessToken, project.id, { assigneeId: user.id });

    const res = await authGet(app, `/api/tasks/${task.id}`, user.accessToken);

    expect(res.status).toBe(200);

    expect(res.body.assignee).toMatchObject({ id: user.id, name: user.name });
  });

  it("updates only the provided fields", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);
    const task = await createTask(app, user.accessToken, project.id, {
      title: "Old name",
      priority: "low",
    });

    const res = await authPatch(app, `/api/tasks/${task.id}`, user.accessToken, {
      status: "done",
    });

    expect(res.body.status).toBe("done");
    expect(res.body.title).toBe("Old name");
    expect(res.body.priority).toBe("low");
  });

  it("allows explicitly clearing the description via null", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);
    const task = await createTask(app, user.accessToken, project.id, { description: "Had a description" });

    const res = await authPatch(app, `/api/tasks/${task.id}`, user.accessToken, {
      description: null,
    });

    expect(res.body.description).toBeNull();
  });

  it("does not allow reading another user's task (404)", async () => {
    const alice = await createUser(app, { email: "a-read@example.com" });
    const bob = await createUser(app, { email: "b-read@example.com" });
    const bobProject = await createProject(app, bob.accessToken);
    const bobTask = await createTask(app, bob.accessToken, bobProject.id, { title: "Secret" });

    const res = await authGet(app, `/api/tasks/${bobTask.id}`, alice.accessToken);
    expect(res.status).toBe(404);
  });

  it("does not allow modifying another user's task (404), data stays intact", async () => {
    const alice = await createUser(app, { email: "a-edit@example.com" });
    const bob = await createUser(app, { email: "b-edit@example.com" });
    const bobProject = await createProject(app, bob.accessToken);
    const bobTask = await createTask(app, bob.accessToken, bobProject.id, { title: "Original" });

    const res = await authPatch(app, `/api/tasks/${bobTask.id}`, alice.accessToken, {
      title: "Broken",
    });
    expect(res.status).toBe(404);

    const check = await authGet(app, `/api/tasks/${bobTask.id}`, bob.accessToken);
    expect(check.body.title).toBe("Original");
  });

  it("deletes a task (204)", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);
    const task = await createTask(app, user.accessToken, project.id);

    expect((await authDelete(app, `/api/tasks/${task.id}`, user.accessToken)).status).toBe(204);
    expect((await authGet(app, `/api/tasks/${task.id}`, user.accessToken)).status).toBe(404);
  });
});

describe("Task list filtering", () => {
  async function seedTasks(token: string) {
    const project = await createProject(token === "" ? app : app, token);

    await createTask(app, token, project.id, {
      title: "Urgent bug",
      status: "todo",
      priority: "high",
      dueDate: "2026-08-01T00:00:00.000Z",
    });
    await createTask(app, token, project.id, {
      title: "Refactoring",
      status: "in_progress",
      priority: "medium",
    });
    await createTask(app, token, project.id, {
      title: "Update documentation",
      status: "done",
      priority: "low",
      dueDate: "2027-01-01T00:00:00.000Z",
    });

    return project;
  }

  it("filters by status", async () => {
    const user = await createUser(app);
    const project = await seedTasks(user.accessToken);

    const res = await authGet(
      app,
      `/api/projects/${project.id}/tasks?status=todo`,
      user.accessToken,
    );

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].title).toBe("Urgent bug");
  });

  it("filters by priority", async () => {
    const user = await createUser(app);
    const project = await seedTasks(user.accessToken);

    const res = await authGet(
      app,
      `/api/projects/${project.id}/tasks?priority=high`,
      user.accessToken,
    );

    expect(res.body.data).toHaveLength(1);
  });

  it("searches by name", async () => {
    const user = await createUser(app);
    const project = await seedTasks(user.accessToken);

    const res = await authGet(
      app,
      `/api/projects/${project.id}/tasks?search=Refactor`,
      user.accessToken,
    );

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].title).toBe("Refactoring");
  });

  it("filters by due date", async () => {
    const user = await createUser(app);
    const project = await seedTasks(user.accessToken);

    const res = await authGet(
      app,
      `/api/projects/${project.id}/tasks?dueBefore=2026-12-31T00:00:00.000Z`,
      user.accessToken,
    );

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].title).toBe("Urgent bug");
  });

  it("assigneeId=me substitutes the current user", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);

    await createTask(app, user.accessToken, project.id, { title: "Mine", assigneeId: user.id });
    await createTask(app, user.accessToken, project.id, { title: "Nobody's" });

    const res = await authGet(
      app,
      `/api/projects/${project.id}/tasks?assigneeId=me`,
      user.accessToken,
    );

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].title).toBe("Mine");
  });

  it("combines several filters at once", async () => {
    const user = await createUser(app);
    const project = await seedTasks(user.accessToken);

    const res = await authGet(
      app,
      `/api/projects/${project.id}/tasks?status=todo&priority=high`,
      user.accessToken,
    );

    expect(res.body.data).toHaveLength(1);
  });

  it("rejects an unknown filter value (422)", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);

    const res = await authGet(
      app,
      `/api/projects/${project.id}/tasks?status=madeup`,
      user.accessToken,
    );

    expect(res.status).toBe(422);
  });
});

describe("Kanban", () => {
  it("moves a task between columns", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);
    const task = await createTask(app, user.accessToken, project.id, { status: "todo" });

    const res = await authPatch(app, `/api/tasks/${task.id}/move`, user.accessToken, {
      status: "in_progress",
      position: 1500,
    });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("in_progress");
    expect(res.body.position).toBe(1500);
  });

  it("fractional positions allow inserting a card between neighbors", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);

    const a = await createTask(app, user.accessToken, project.id, { title: "A" });
    const b = await createTask(app, user.accessToken, project.id, { title: "B" });
    const c = await createTask(app, user.accessToken, project.id, { title: "C" });

    const between = ((a.position as number) + (b.position as number)) / 2;
    await authPatch(app, `/api/tasks/${c.id}/move`, user.accessToken, {
      status: "todo",
      position: between,
    });

    const list = await authGet(
      app,
      `/api/projects/${project.id}/tasks?status=todo&sortBy=position&sortOrder=asc`,
      user.accessToken,
    );
    const titles = list.body.data.map((t: { title: string }) => t.title);

    expect(titles).toEqual(["A", "C", "B"]);
  });

  it("does not allow moving another user's task (404)", async () => {
    const alice = await createUser(app, { email: "a-move@example.com" });
    const bob = await createUser(app, { email: "b-move@example.com" });
    const bobProject = await createProject(app, bob.accessToken);
    const bobTask = await createTask(app, bob.accessToken, bobProject.id);

    const res = await authPatch(app, `/api/tasks/${bobTask.id}/move`, alice.accessToken, {
      status: "done",
      position: 1,
    });

    expect(res.status).toBe(404);
  });

});
