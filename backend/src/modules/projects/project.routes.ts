import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { validate } from "../../middleware/validate.middleware.js";
import * as controller from "./project.controller.js";
import {
  createProjectMemberSchema,
  createProjectSchema,
  listProjectsQuerySchema,
  projectIdParamSchema,
  projectMemberParamsSchema,
  updateProjectMemberSchema,
  updateProjectSchema,
} from "./project.schemas.js";

export const projectRouter = Router();

projectRouter.use(requireAuth);

projectRouter.get(
  "/",
  validate({ query: listProjectsQuerySchema }),
  controller.list,
);

projectRouter.post(
  "/",
  validate({ body: createProjectSchema }),
  controller.create,
);

projectRouter.get(
  "/:id",
  validate({ params: projectIdParamSchema }),
  controller.getById,
);

projectRouter.patch(
  "/:id",
  validate({ params: projectIdParamSchema, body: updateProjectSchema }),
  controller.update,
);

projectRouter.delete(
  "/:id",
  validate({ params: projectIdParamSchema }),
  controller.remove,
);

projectRouter.get(
  "/:id/members",
  validate({ params: projectIdParamSchema }),
  controller.projectMembersList,
);

projectRouter.post(
  "/:id/members",
  validate({ params: projectIdParamSchema, body: createProjectMemberSchema }),
  controller.createProjectMember,
);

projectRouter.patch(
  "/:id/members/:userId",
  validate({ params: projectMemberParamsSchema, body: updateProjectMemberSchema }),
  controller.updateProjectMemberRole,
);

projectRouter.delete(
  "/:id/members/:userId",
  validate({ params: projectMemberParamsSchema }),
  controller.removeProjectMember,
);
