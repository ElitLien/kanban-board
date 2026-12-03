import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";
import * as controller from "./comments.controller.js";
import {
  commentParamsSchema,
  createCommentSchema,
  taskIdParamSchema,
  updateCommentSchema,
} from "./comments.schemas.js";

export const nestedCommentRouter = Router({ mergeParams: true });

nestedCommentRouter.use(requireAuth);

nestedCommentRouter.get(
  "/",
  validate({ params: taskIdParamSchema }),
  controller.list,
);

nestedCommentRouter.post(
  "/",
  validate({ params: taskIdParamSchema, body: createCommentSchema }),
  controller.create,
);

nestedCommentRouter.patch(
  "/:commentId",
  validate({ params: commentParamsSchema, body: updateCommentSchema }),
  controller.update,
);

nestedCommentRouter.delete(
  "/:commentId",
  validate({ params: commentParamsSchema }),
  controller.deleteComment,
);
