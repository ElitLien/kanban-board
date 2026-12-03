import type { Express } from "express";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { AppDataSource } from "../../src/db/data-source.js";
import { Session, User } from "../../src/db/entities/index.js";
import { authGet, createUser, makeApp } from "../helpers/api.js";

let app: Express;

beforeAll(() => {
  app = makeApp();
});

describe("POST /api/auth/register", () => {
  it("creates a user and returns tokens", async () => {
    const res = await request(app).post("/api/auth/register").send({
      email: "new@example.com",
      name: "New User",
      password: "password123",
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      email: "new@example.com",
      name: "New User",
    });
    expect(res.body.accessToken).toBeTypeOf("string");
    expect(res.body.refreshToken).toBeTypeOf("string");
  });

  it("NEVER returns the password hash in the response", async () => {
    const res = await request(app).post("/api/auth/register").send({
      email: "secret@example.com",
      name: "Secret",
      password: "password123",
    });

    const asText = JSON.stringify(res.body);
    expect(asText).not.toContain("passwordHash");
    expect(asText).not.toContain("scrypt$");
    expect(asText).not.toContain("password123");
  });

  it("stores the password in the database ONLY as a hash", async () => {
    await request(app).post("/api/auth/register").send({
      email: "dbcheck@example.com",
      name: "DB Check",
      password: "myPlainPassword",
    });

    const user = await AppDataSource.getRepository(User)
      .createQueryBuilder("u")
      .addSelect("u.passwordHash")
      .where("u.email = :email", { email: "dbcheck@example.com" })
      .getOne();

    expect(user).not.toBeNull();
    expect(user!.passwordHash).not.toBe("myPlainPassword");
    expect(user!.passwordHash).toMatch(/^scrypt\$/);
  });

  it("normalizes email: trims spaces and lowercases", async () => {
    const res = await request(app).post("/api/auth/register").send({
      email: "  MiXeD@ExAmPlE.CoM  ",
      name: "Case",
      password: "password123",
    });

    expect(res.body.user.email).toBe("mixed@example.com");
  });

  it("rejects a duplicate email (409)", async () => {
    const payload = { email: "dup@example.com", name: "First", password: "password123" };

    await request(app).post("/api/auth/register").send(payload);
    const second = await request(app).post("/api/auth/register").send(payload);

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("EMAIL_TAKEN");
  });

  it.each([
    ["invalid email", { email: "not-an-email", name: "Test", password: "password123" }, "email"],
    ["short password", { email: "a@b.com", name: "Test", password: "123" }, "password"],
    ["short name", { email: "a@b.com", name: "A", password: "password123" }, "name"],
    ["no password", { email: "a@b.com", name: "Test" }, "password"],
    ["empty body", {}, "email"],
  ])("rejects: %s", async (_label, payload, expectedField) => {
    const res = await request(app).post("/api/auth/register").send(payload);

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");

    expect(res.body.error.details).toHaveProperty(expectedField);
  });
});

describe("POST /api/auth/login", () => {
  it("allows in with correct data", async () => {
    const user = await createUser(app, { email: "login@example.com", password: "password123" });

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password: "password123" });

    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(user.id);
    expect(res.body.accessToken).toBeTypeOf("string");
  });

  it("gives an IDENTICAL error for a foreign email and a wrong password", async () => {
    await createUser(app, { email: "exists@example.com", password: "password123" });

    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ email: "exists@example.com", password: "wrong-password" });

    const noSuchUser = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: "password123" });

    expect(wrongPassword.status).toBe(401);
    expect(noSuchUser.status).toBe(401);

    expect(wrongPassword.body).toEqual(noSuchUser.body);
  });

  it("email is case-insensitive on login", async () => {
    await createUser(app, { email: "case@example.com", password: "password123" });

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "CASE@EXAMPLE.COM", password: "password123" });

    expect(res.status).toBe(200);
  });
});

describe("GET /api/auth/me", () => {
  it("returns the profile for a valid token", async () => {
    const user = await createUser(app);

    const res = await authGet(app, "/api/auth/me", user.accessToken);

    expect(res.status).toBe(200);
    expect(res.body.email).toBe(user.email);
    expect(res.body._count).toEqual({ projects: 0, assignedTasks: 0 });
  });

  it.each([
    ["without Authorization header", undefined],
    ["with empty Bearer", "Bearer "],

    ["with garbage instead of a token", "Bearer not-a-real-token"],
    ["without Bearer prefix", "just-a-token"],
    ["with a foreign scheme", "Basic dXNlcjpwYXNz"],
  ])("rejects request %s (401)", async (_label, header) => {
    const req = request(app).get("/api/auth/me");
    if (header) req.set("Authorization", header);

    const res = await req;
    expect(res.status).toBe(401);
  });
});

describe("Refresh token lifecycle", () => {
  it("exchanges refresh for a new token pair", async () => {
    const user = await createUser(app);

    const res = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: user.refreshToken });

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTypeOf("string");

    expect(res.body.refreshToken).not.toBe(user.refreshToken);
  });

  it("rotation does not create new rows in sessions", async () => {
    const user = await createUser(app);

    let refreshToken = user.refreshToken;
    for (let i = 0; i < 3; i += 1) {
      const res = await request(app).post("/api/auth/refresh").send({ refreshToken });
      expect(res.status).toBe(200);
      refreshToken = res.body.refreshToken;
    }

    const sessions = await AppDataSource.getRepository(Session).findBy({ userId: user.id });
    expect(sessions).toHaveLength(1);
  });

  it("accepts the previous token right after rotation (a race, not a theft)", async () => {
    const user = await createUser(app);

    const first = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: user.refreshToken });
    expect(first.status).toBe(200);

    const raced = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: user.refreshToken });

    expect(raced.status).toBe(200);
    expect(raced.body.refreshToken).not.toBe(user.refreshToken);
  });

  it("reusing the old token after the window kills the session", async () => {
    const user = await createUser(app);

    const rotated = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: user.refreshToken });
    expect(rotated.status).toBe(200);

    await AppDataSource.getRepository(Session).update(
      { userId: user.id },
      { rotatedAt: new Date(Date.now() - 60_000) },
    );

    const reuse = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: user.refreshToken });

    expect(reuse.status).toBe(401);

    const afterKill = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: rotated.body.refreshToken });

    expect(afterKill.status).toBe(401);
  });

  it("logout revokes the token", async () => {
    const user = await createUser(app);

    const logout = await request(app)
      .post("/api/auth/logout")
      .send({ refreshToken: user.refreshToken });

    expect(logout.status).toBe(204);

    const afterLogout = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: user.refreshToken });

    expect(afterLogout.status).toBe(401);
  });

  it("logout is idempotent — a repeated call is not an error", async () => {
    const user = await createUser(app);

    await request(app).post("/api/auth/logout").send({ refreshToken: user.refreshToken });
    const second = await request(app)
      .post("/api/auth/logout")
      .send({ refreshToken: user.refreshToken });

    expect(second.status).toBe(204);
  });

  it("refresh tokens are stored in the DB only as hashes", async () => {
    const user = await createUser(app);

    const stored = await AppDataSource.getRepository(Session).findBy({ userId: user.id });

    expect(stored).toHaveLength(1);

    expect(stored[0]!.refreshTokenHash).not.toBe(user.refreshToken);
    expect(stored[0]!.refreshTokenHash).toHaveLength(64);
  });
});

describe("General API behavior", () => {
  it("GET /api/health responds without authorization", async () => {
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  it("a non-existent route returns JSON, not HTML", async () => {
    const res = await request(app).get("/api/no-such-route");

    expect(res.status).toBe(404);

    expect(res.body.error.code).toBe("ROUTE_NOT_FOUND");
  });

  it("malformed JSON in the body gives 400, not a server crash", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email": "broken json"');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_JSON");
  });

  it("does not expose the X-Powered-By header", async () => {
    const res = await request(app).get("/api/health");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("sets protective headers from helmet", async () => {
    const res = await request(app).get("/api/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });
});
