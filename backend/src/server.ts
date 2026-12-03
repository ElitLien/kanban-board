import type { Server } from "node:http";
import { createApp } from "./app.js";
import { env, isProduction } from "./config/env.js";
import { disconnectDb, initializeDb } from "./db/data-source.js";
import { logger } from "./lib/logger.js";
import { setupSocketIO } from "./realtime/io.js";

await initializeDb();

const app = createApp();

const server: Server = app.listen(env.PORT, () => {
  if (!isProduction) {
    console.log(`
╔════════════════════════════════════════════════════════╗
║  🚀 Task Manager API                                   ║
╠════════════════════════════════════════════════════════╣
║  URL:      http://localhost:${String(env.PORT).padEnd(27)}║
║  Health:   http://localhost:${env.PORT}/api/health${" ".repeat(Math.max(0, 15 - String(env.PORT).length))}║
║  Mode:     ${env.NODE_ENV.padEnd(44)}║
║  Node:     ${process.version.padEnd(44)}║
╚════════════════════════════════════════════════════════╝
`);
  }

  logger.info(
    { port: env.PORT, nodeEnv: env.NODE_ENV, node: process.version },
    "HTTP server started",
  );
});

const io = setupSocketIO(
  server,
  env.CORS_ORIGIN.split(",").map((o) => o.trim()),
)

let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info({ signal }, "Received signal, starting graceful shutdown");

  const forceExitTimer = setTimeout(() => {
    logger.fatal({ signal }, "Did not finish within 10 seconds — forcing exit");
    process.exit(1);
  }, 10_000);

  forceExitTimer.unref();

  try {
    await new Promise<void>((resolve, reject) => {
      io.close((err) => (err ? reject(err) : resolve()));
    });
    logger.info("Socket.IO and HTTP server stopped");

    await disconnectDb();
    logger.info("Database connection closed");

    clearTimeout(forceExitTimer);

    logger.flush(() => process.exit(0));
  } catch (error) {
    logger.fatal({ err: error }, "Error during shutdown");
    process.exit(1);
  }
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));

process.on("SIGINT", () => void shutdown("SIGINT"));

process.on("uncaughtException", (error) => {
  logger.fatal({ err: error }, "uncaughtException — process terminating");
  process.exit(1);
});

process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "unhandledRejection — process terminating");
  process.exit(1);
});
