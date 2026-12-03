import { defineConfig } from "vitest/config";
import { deriveTestDatabaseUrl } from "./tests/db-url.js";

try {
  process.loadEnvFile(".env");
} catch {
}

const devUrl = process.env.POSTGRES_URL ?? "postgresql://postgres:postgres@localhost:5432/postgres";
const testDatabaseUrl = deriveTestDatabaseUrl(devUrl);

export default defineConfig({
  test: {
    environment: "node",

    include: ["tests/**/*.test.ts"],
    exclude: ["node_modules", "dist"],

    globalSetup: ["./tests/globalSetup.ts"],

    setupFiles: ["./tests/setup.ts"],

    fileParallelism: false,

    env: {
      NODE_ENV: "test",
      POSTGRES_URL: testDatabaseUrl,
      JWT_ACCESS_SECRET: "test-secret-for-access-tokens-only",
      JWT_REFRESH_SECRET: "test-secret-for-refresh-tokens-only",
      JWT_ACCESS_TTL: "15m",
      JWT_REFRESH_TTL_DAYS: "30",
      PORT: "0",
      CORS_ORIGIN: "http://localhost:5173",
    },

    testTimeout: 20_000,
    hookTimeout: 30_000,

    coverage: {
      provider: "v8",
      reporter: ["text", "html"],

      exclude: ["src/server.ts", "src/config/**", "**/*.d.ts", "db/**"],
    },
  },
});
