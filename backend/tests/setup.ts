import { afterAll, beforeAll, beforeEach } from "vitest";
import { AppDataSource, disconnectDb, initializeDb } from "../src/db/data-source.js";
import { resetLoginTries } from "../src/middleware/auth.middleware.js";

beforeAll(async () => {
  await initializeDb();
});

beforeEach(async () => {
  await AppDataSource.query("TRUNCATE comments, tasks, sessions, projects, users CASCADE");

  resetLoginTries();
});

afterAll(async () => {
  await disconnectDb();
});
