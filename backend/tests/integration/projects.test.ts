import type { Express } from "express";
import { beforeAll, describe, expect, it } from "vitest";
import {
  authDelete,
  authGet,
  authPatch,
  authPost,
  createProject,
  createUser,
  makeApp,
  type TestUser,
} from "../helpers/api.js";

let app: Express;

beforeAll(() => {
  app = makeApp();
});

describe("Project CRUD", () => {
  it("creates a project (201) and links it to the author", async () => {
    const user = await createUser(app);

    const res = await authPost(app, "/api/projects", user.accessToken, {
      name: "My project",
      description: "Description",
    });

    expect(res.status).toBe(201);
    expect(res.body.name).toBe("My project");
    expect(res.body.ownerId).toBe(user.id);
    expect(res.body.taskCount).toBe(0);

    expect(res.headers.location).toBe(`/api/projects/${res.body.id}`);
  });

  it("ignores ownerId sent by the client", async () => {
    const attacker = await createUser(app);
    const victim = await createUser(app);

    const res = await authPost(app, "/api/projects", attacker.accessToken, {
      name: "Forgery",
      ownerId: victim.id,
    });

    expect(res.status).toBe(201);

    expect(res.body.ownerId).toBe(attacker.id);
  });

  it("reads its own project", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken, { name: "Reading" });

    const res = await authGet(app, `/api/projects/${project.id}`, user.accessToken);

    expect(res.status).toBe(200);
    expect(res.body.name).toBe("Reading");
  });

  it("partially updates a project (PATCH)", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken, {
      name: "Old name",
      description: "Old description",
    });

    const res = await authPatch(app, `/api/projects/${project.id}`, user.accessToken, {
      name: "New name",
    });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe("New name");

    expect(res.body.description).toBe("Old description");
  });

  it("rejects an empty PATCH (422)", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);

    const res = await authPatch(app, `/api/projects/${project.id}`, user.accessToken, {});

    expect(res.status).toBe(422);
  });

  it("deletes a project (204), after which it can't be found", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);

    const del = await authDelete(app, `/api/projects/${project.id}`, user.accessToken);
    expect(del.status).toBe(204);

    const after = await authGet(app, `/api/projects/${project.id}`, user.accessToken);
    expect(after.status).toBe(404);
  });

  it("returns 404 for a non-existent id", async () => {
    const user = await createUser(app);

    const res = await authGet(app, "/api/projects/999999", user.accessToken);

    expect(res.status).toBe(404);
  });

  it.each(["not-a-number", "0", "-5", "1.5", "5abc"])(
    "returns 422 for an invalid id: %s",
    async (badId) => {
      const user = await createUser(app);

      const res = await authGet(app, `/api/projects/${badId}`, user.accessToken);

      expect(res.status).toBe(422);
    },
  );
});

describe("🔒 Data isolation between users", () => {
  let alice: TestUser;
  let bob: TestUser;
  let bobProject: { id: number; name: string };

  beforeAll(async () => {
  });

  async function setupTwoUsers() {
    alice = await createUser(app, { email: "alice-iso@example.com" });
    bob = await createUser(app, { email: "bob-iso@example.com" });
    bobProject = await createProject(app, bob.accessToken, { name: "Bob's Private" });
  }

  it("another user's project is not visible in the list", async () => {
    await setupTwoUsers();
    await createProject(app, alice.accessToken, { name: "Alice's Project" });

    const res = await authGet(app, "/api/projects", alice.accessToken);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe("Alice's Project");

    expect(JSON.stringify(res.body)).not.toContain("Bob's Private");
  });

  it("another user's project can't be read via a direct link (404)", async () => {
    await setupTwoUsers();

    const res = await authGet(app, `/api/projects/${bobProject.id}`, alice.accessToken);

    expect(res.status).toBe(404);
  });

  it("another user's project can't be modified (404)", async () => {
    await setupTwoUsers();

    const res = await authPatch(app, `/api/projects/${bobProject.id}`, alice.accessToken, {
      name: "Hijacked",
    });

    expect(res.status).toBe(404);

    const check = await authGet(app, `/api/projects/${bobProject.id}`, bob.accessToken);
    expect(check.body.name).toBe("Bob's Private");
  });

  it("another user's project can't be deleted (404), and it stays intact", async () => {
    await setupTwoUsers();

    const res = await authDelete(app, `/api/projects/${bobProject.id}`, alice.accessToken);
    expect(res.status).toBe(404);

    const check = await authGet(app, `/api/projects/${bobProject.id}`, bob.accessToken);
    expect(check.status).toBe(200);
  });
});

describe("Project list", () => {
  async function seedProjects(token: string, names: string[]) {
    for (const name of names) {
      await createProject(app, token, { name });

      await new Promise((r) => setTimeout(r, 5));
    }
  }

  it("splits the result into pages", async () => {
    const user = await createUser(app);
    await seedProjects(user.accessToken, ["A", "B", "C", "D", "E"]);

    const page1 = await authGet(app, "/api/projects?page=1&limit=2", user.accessToken);

    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.meta).toMatchObject({
      page: 1,
      limit: 2,
      total: 5,
      totalPages: 3,
      hasNext: true,
      hasPrev: false,
    });
  });

  it("the last page is marked hasNext: false", async () => {
    const user = await createUser(app);
    await seedProjects(user.accessToken, ["A", "B", "C", "D", "E"]);

    const last = await authGet(app, "/api/projects?page=3&limit=2", user.accessToken);

    expect(last.body.data).toHaveLength(1);
    expect(last.body.meta.hasNext).toBe(false);
    expect(last.body.meta.hasPrev).toBe(true);
  });

  it("a page beyond the data returns an empty array, not an error", async () => {
    const user = await createUser(app);
    await createProject(app, user.accessToken);

    const res = await authGet(app, "/api/projects?page=99", user.accessToken);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it("applies the default limit when none is provided", async () => {
    const user = await createUser(app);
    await createProject(app, user.accessToken);

    const res = await authGet(app, "/api/projects", user.accessToken);

    expect(res.body.meta.limit).toBe(20);
  });

  it("does not allow an excessive limit (422)", async () => {
    const user = await createUser(app);

    const res = await authGet(app, "/api/projects?limit=100000", user.accessToken);

    expect(res.status).toBe(422);
  });

  it("searches by part of the name", async () => {
    const user = await createUser(app);
    await seedProjects(user.accessToken, ["Website redesign", "Mobile app", "Backend API"]);

    const res = await authGet(app, "/api/projects?search=site", user.accessToken);

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe("Website redesign");
  });

  it("sorts by name ascending", async () => {
    const user = await createUser(app);
    await seedProjects(user.accessToken, ["ವ", "Beta", "Alpha"]);

    const res = await authGet(app, "/api/projects?sortBy=name&sortOrder=asc", user.accessToken);

    const names = res.body.data.map((p: { name: string }) => p.name);
    expect(names[0]).toBe("Alpha");
  });

  it("rejects sorting by a field outside the whitelist (422)", async () => {
    const user = await createUser(app);

    const res = await authGet(app, "/api/projects?sortBy=passwordHash", user.accessToken);

    expect(res.status).toBe(422);
  });

  it("requires authorization (401)", async () => {
    const res = await authGet(app, "/api/projects", "invalid-token");
    expect(res.status).toBe(401);
  });
});

describe("Cascade delete", () => {
  it("deleting a project deletes its tasks", async () => {
    const user = await createUser(app);
    const project = await createProject(app, user.accessToken);

    const task = await authPost(app, `/api/projects/${project.id}/tasks`, user.accessToken, {
      title: "A task that will disappear",
    });

    await authDelete(app, `/api/projects/${project.id}`, user.accessToken);

    const orphan = await authGet(app, `/api/tasks/${task.body.id}`, user.accessToken);
    expect(orphan.status).toBe(404);
  });
});
