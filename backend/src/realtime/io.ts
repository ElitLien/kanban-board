import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { getProjectById } from "../modules/projects/project.service.js";
import { verifyAccessToken } from "../utils/tokens.js";
import { logger } from "../lib/logger.js";
import { realtimeBus } from "./events.js";

interface ServerToClientEvents {
  "task-moved": (task: unknown) => void;
  "task-created": (task: unknown) => void;
  "task-updated": (task: unknown) => void;
  "task-deleted": (task: unknown) => void;
}

interface ClientToServerEvents {
  "join-project": (
    projectId: string,
    ack: (res: { ok: boolean; error?: string }) => void,
  ) => void;
}

interface SocketData {
  user: { id: number; email: string; sessionId: string };
}

export function setupSocketIO(httpServer: HttpServer, corsOrigin: string[]) {
  const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(
    httpServer,
    {
      cors: {
        origin: corsOrigin,
        credentials: true
      },
    },
  );

  io.use((socket, next) => {
    const token = socket.handshake.auth.token as string | undefined;
    try {
      const payload = verifyAccessToken(token ?? "");

      socket.data.user = {
        id: payload.sub,
        email: payload.email,
        sessionId: payload.sid
      };

      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });

  realtimeBus.on("task-moved", ({ projectId, task }) => {
    io.to(`project:${projectId}`).emit("task-moved", task);
  });
  realtimeBus.on("task-created", ({ projectId, task }) => {
    io.to(`project:${projectId}`).emit("task-created", task);
  });
  realtimeBus.on("task-updated", ({ projectId, task }) => {
    io.to(`project:${projectId}`).emit("task-updated", task);
  });
  realtimeBus.on("task-deleted", ({ projectId, task }) => {
    io.to(`project:${projectId}`).emit("task-deleted", task);
  });

  io.on("connection", (socket) => {
    const log = logger.child({ socketId: socket.id, userId: socket.data.user.id })
    log.info("socket connected");

    socket.on("join-project", async (projectIdRaw, ack) => {
      try {
        const projectId = Number(projectIdRaw);

        if (!Number.isInteger(projectId) || projectId <= 0) {
          return ack({ ok: false, error: "bad project id" });
        }

        await getProjectById(socket.data.user.id, projectId);
        await socket.join(`project:${projectId}`);
        ack({ ok: true });
      } catch {
        ack({ ok: false, error: "forbidden" });
      }
    });

    socket.on("disconnect", (reason) => log.info({ reason }, "socket disconnected"));
  });

  return io;
}
