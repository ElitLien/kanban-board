import { Router } from "express";
import { authRouter } from "../modules/auth/auth.routes.js";
import { projectRouter } from "../modules/projects/project.routes.js";
import { nestedTaskRouter, taskRouter } from "../modules/tasks/task.routes.js";
import { nestedCommentRouter } from "../modules/comments/comments.routes.js";

export const apiRouter = Router();

apiRouter.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

projectRouter.use("/:projectId/tasks", nestedTaskRouter);

taskRouter.use("/:taskId/comments", nestedCommentRouter);

apiRouter.use("/auth", authRouter);
apiRouter.use("/projects", projectRouter);
apiRouter.use("/tasks", taskRouter);
