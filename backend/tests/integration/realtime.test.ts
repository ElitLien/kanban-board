import type { Server as HttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Express } from "express";
import type { Server as IOServer } from "socket.io";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { io as ioClient, type Socket } from "socket.io-client";
import {
  authDelete,
  authPatch,
  authPost,
  createProject,
  createTask,
  createUser,
  makeApp,
} from "../helpers/api.js";
import { setupSocketIO } from "../../src/realtime/io.js";

let app: Express;
let httpServer: HttpServer;
let io: IOServer;
let port: number;

const openClients: Socket[] = [];

beforeAll(async () => {
  app = makeApp();

  httpServer = await new Promise<HttpServer>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  io = setupSocketIO(httpServer, ["http://localhost:5173"]);
  port = (httpServer.address() as AddressInfo).port;
});

afterEach(() => {
  for (const client of openClients) client.disconnect();
  openClients.length = 0;
});

afterAll(async () => {
  await new Promise<void>((resolve) => io.close(() => resolve()));
});

function connect(token?: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = ioClient(`http://localhost:${port}`, {
      auth: token ? { token } : {},
      transports: ["websocket"],
      reconnection: false,
    });
    openClients.push(socket);
    socket.on("connect", () => resolve(socket));
    socket.on("connect_error", (err) => reject(err));
  });
}

function joinProject(
  socket: Socket,
  projectId: number | string,
): Promise<{ ok: boolean; error?: string }> {
  return new Promise((resolve) => {
    socket.emit("join-project", String(projectId), resolve);
  });
}

function waitForEvent(socket: Socket, event: string, timeoutMs = 3000): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Did not receive event "${event}" within ${timeoutMs} ms`)),
      timeoutMs,
    );
    socket.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe("WebSocket: authentication (io.use)", () => {
  it("a valid token → connection is established", async () => {
    const user = await createUser(app);

    const socket = await connect(user.accessToken);

    expect(socket.connected).toBe(true);
  });

  it("without a token → connect_error 'unauthorized'", async () => {
    await expect(connect()).rejects.toThrow("unauthorized");
  });

  it("garbage instead of a token → connect_error 'unauthorized'", async () => {
    await expect(connect("not-a-real-jwt")).rejects.toThrow("unauthorized");
  });
});

describe("WebSocket: room authorization (join-project)", () => {
  it("a project member joins (ok: true)", async () => {
    const alice = await createUser(app);
    const project = await createProject(app, alice.accessToken);
    const socket = await connect(alice.accessToken);

    const res = await joinProject(socket, project.id);

    expect(res.ok).toBe(true);
  });

  it("🔴 another project is hidden: a non-member gets forbidden", async () => {
    const alice = await createUser(app);
    const project = await createProject(app, alice.accessToken);

    const bob = await createUser(app);
    const socket = await connect(bob.accessToken);

    const res = await joinProject(socket, project.id);

    expect(res.ok).toBe(false);
    expect(res.error).toBe("forbidden");
  });

  it("invalid projectId → 'bad project id' (input validation)", async () => {
    const user = await createUser(app);
    const socket = await connect(user.accessToken);

    const res = await joinProject(socket, "not-a-number");

    expect(res.ok).toBe(false);
    expect(res.error).toBe("bad project id");
  });

  it("a non-existent project → forbidden (isolation relies on the DB, not input)", async () => {
    const user = await createUser(app);
    const socket = await connect(user.accessToken);

    const res = await joinProject(socket, 999_999);

    expect(res.ok).toBe(false);
    expect(res.error).toBe("forbidden");
  });
});

describe("WebSocket: live board (broadcast after mutations)", () => {
  it("🔴 a member in the room receives task-moved; an outsider does not (isolation)", async () => {
    const alice = await createUser(app);
    const project = await createProject(app, alice.accessToken);
    const task = await createTask(app, alice.accessToken, project.id, { status: "todo" });

    const bob = await createUser(app);

    const aliceSocket = await connect(alice.accessToken);
    const bobSocket = await connect(bob.accessToken);

    const joined = await joinProject(aliceSocket, project.id);
    expect(joined.ok).toBe(true);

    let bobReceived: unknown = null;
    bobSocket.on("task-moved", (t) => {
      bobReceived = t;
    });

    const aliceGets = waitForEvent(aliceSocket, "task-moved");

    await authPatch(app, `/api/tasks/${task.id}/move`, alice.accessToken, {
      status: "in_progress",
      position: 1500,
    });

    const received = (await aliceGets) as { id: number; status: string; position: number };
    expect(received.id).toBe(task.id);
    expect(received.status).toBe("in_progress");
    expect(received.position).toBe(1500);

    await delay(150);
    expect(bobReceived).toBeNull();
  });

  it("a member receives task-created with the FULL task object", async () => {
    const alice = await createUser(app);
    const project = await createProject(app, alice.accessToken);
    const socket = await connect(alice.accessToken);
    await joinProject(socket, project.id);

    const gets = waitForEvent(socket, "task-created");

    await authPost(app, `/api/projects/${project.id}/tasks`, alice.accessToken, {
      title: "Live task",
    });

    const created = (await gets) as { title: string } | undefined;

    expect(created).toBeTruthy();
    expect(created?.title).toBe("Live task");
  });

  it("a member receives task-updated", async () => {
    const alice = await createUser(app);
    const project = await createProject(app, alice.accessToken);
    const task = await createTask(app, alice.accessToken, project.id);
    const socket = await connect(alice.accessToken);
    await joinProject(socket, project.id);

    const gets = waitForEvent(socket, "task-updated");

    await authPatch(app, `/api/tasks/${task.id}`, alice.accessToken, {
      title: "Renamed",
    });

    const updated = (await gets) as { id: number; title: string };
    expect(updated.id).toBe(task.id);
    expect(updated.title).toBe("Renamed");
  });

  it("a member receives task-deleted", async () => {
    const alice = await createUser(app);
    const project = await createProject(app, alice.accessToken);
    const task = await createTask(app, alice.accessToken, project.id);
    const socket = await connect(alice.accessToken);
    await joinProject(socket, project.id);

    const gets = waitForEvent(socket, "task-deleted");

    await authDelete(app, `/api/tasks/${task.id}`, alice.accessToken);

    const deleted = (await gets) as { id: number };
    expect(deleted.id).toBe(task.id);
  });
});
