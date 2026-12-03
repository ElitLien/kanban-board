import { DataSource, type EntityManager } from "typeorm";
import { env, isProduction } from "../config/env.js";
import { Comment, Project, Session, Task, User, ProjectMember } from "./entities/index.js";

const globalForDb = globalThis as unknown as { appDataSource: DataSource | undefined };

export const AppDataSource =
  globalForDb.appDataSource ??
  new DataSource({
    type: "postgres",
    url: env.POSTGRES_URL,

    entities: [User, Session, Project, Task, Comment, ProjectMember],
    migrations: ["src/migrations/*.ts"],
    migrationsTableName: "migrations",

    synchronize: false,

    logging: isProduction ? ["error"] : ["error", "warn"],

    poolSize: 10,
  });

if (!isProduction) {
  globalForDb.appDataSource = AppDataSource;
}

export async function initializeDb(): Promise<DataSource> {
  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize();

    if (!isProduction && env.NODE_ENV === "development") {
      try {
        const url = new URL(env.POSTGRES_URL);
        console.log(`🗄️  PostgreSQL (TypeORM): ${url.host}${url.pathname}`);
      } catch {
      }
    }
  }

  return AppDataSource;
}

export function withTransaction<T>(fn: (manager: EntityManager) => Promise<T>): Promise<T> {
  return AppDataSource.transaction(fn);
}

export async function disconnectDb(): Promise<void> {
  if (AppDataSource.isInitialized) {
    await AppDataSource.destroy();
  }
}
