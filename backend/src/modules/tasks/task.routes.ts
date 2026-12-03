import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";
import * as controller from "./task.controller.js";
import {
  createTaskSchema,
  listTasksQuerySchema,
  moveTaskSchema,
  projectIdParamSchema,
  taskIdParamSchema,
  updateTaskSchema,
} from "./task.schemas.js";

export const nestedTaskRouter = Router({ mergeParams: true });

nestedTaskRouter.use(requireAuth);

nestedTaskRouter.get(
  "/",
  validate({ params: projectIdParamSchema, query: listTasksQuerySchema }),
  controller.list,
);

nestedTaskRouter.post(
  "/",
  validate({ params: projectIdParamSchema, body: createTaskSchema }),
  controller.create,
);

export const taskRouter = Router();

taskRouter.use(requireAuth);

taskRouter.get("/:id", validate({ params: taskIdParamSchema }), controller.getById);

taskRouter.patch(
  "/:id",
  validate({ params: taskIdParamSchema, body: updateTaskSchema }),
  controller.update,
);

taskRouter.patch(
  "/:id/move",
  validate({ params: taskIdParamSchema, body: moveTaskSchema }),
  controller.move,
);

taskRouter.delete("/:id", validate({ params: taskIdParamSchema }), controller.remove);
