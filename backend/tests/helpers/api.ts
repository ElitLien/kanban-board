import type { Express } from "express";
import request from "supertest";
import { createApp } from "../../src/app.js";

export function makeApp(): Express {
  return createApp();
}

export interface TestUser {
  id: number;
  email: string;
  name: string;
  password: string;
  accessToken: string;
  refreshToken: string;
}

let userCounter = 0;

export async function createUser(
  app: Express,
  overrides: Partial<{ email: string; name: string; password: string }> = {},
): Promise<TestUser> {
  userCounter += 1;

  const payload = {
    email: overrides.email ?? `user${userCounter}@example.com`,
    name: overrides.name ?? `Test User ${userCounter}`,
    password: overrides.password ?? "password123",
  };

  const res = await request(app).post("/api/auth/register").send(payload);

  if (res.status !== 201) {
    throw new Error(`Failed to create test user: ${res.status} ${JSON.stringify(res.body)}`);
  }

  return {
    id: res.body.user.id,
    email: payload.email,
    name: payload.name,
    password: payload.password,
    accessToken: res.body.accessToken,
    refreshToken: res.body.refreshToken,
  };
}

export async function createProject(
  app: Express,
  token: string,
  data: { name?: string; description?: string } = {},
): Promise<{ id: number; name: string }> {
  const res = await request(app)
    .post("/api/projects")
    .set("Authorization", `Bearer ${token}`)
    .send({ name: data.name ?? "Test project", description: data.description });

  if (res.status !== 201) {
    throw new Error(`Failed to create project: ${res.status} ${JSON.stringify(res.body)}`);
  }

  return res.body;
}

export async function createTask(
  app: Express,
  token: string,
  projectId: number,
  data: Record<string, unknown> = {},
): Promise<Record<string, unknown> & { id: number }> {
  const res = await request(app)
    .post(`/api/projects/${projectId}/tasks`)
    .set("Authorization", `Bearer ${token}`)
    .send({ title: "Test task", ...data });

  if (res.status !== 201) {
    throw new Error(`Failed to create task: ${res.status} ${JSON.stringify(res.body)}`);
  }

  return res.body;
}

export const authGet = (app: Express, url: string, token: string) =>
  request(app).get(url).set("Authorization", `Bearer ${token}`);

export const authPost = (app: Express, url: string, token: string, body?: unknown) =>
  request(app).post(url).set("Authorization", `Bearer ${token}`).send(body as object);

export const authPatch = (app: Express, url: string, token: string, body?: unknown) =>
  request(app).patch(url).set("Authorization", `Bearer ${token}`).send(body as object);

export const authDelete = (app: Express, url: string, token: string) =>
  request(app).delete(url).set("Authorization", `Bearer ${token}`);
