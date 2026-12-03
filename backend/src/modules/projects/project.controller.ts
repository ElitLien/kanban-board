import type { Request, Response } from "express";
import { getUserId } from "../../middleware/auth.middleware.js";
import { getParams, getQuery } from "../../middleware/validate.middleware.js";
import * as projectService from "./project.service.js";
import type {
  CreateProjectInput,
  CreateProjectMemberSchema,
  ListProjectsQuery,
  ProjectIdParam,
  ProjectMemberParams,
  UpdateProjectInput,
  UpdateProjectMemberInput,
} from "./project.schemas.js";

export async function list(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);

  const query = getQuery<ListProjectsQuery>(req);

  const result = await projectService.listProjects(userId, query);
  res.status(200).json(result);
}

export async function getById(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const { id } = getParams<ProjectIdParam>(req);

  const project = await projectService.getProjectById(userId, id);
  res.status(200).json(project);
}

export async function create(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const project = await projectService.createProject(userId, req.body as CreateProjectInput);

  res.status(201).location(`/api/projects/${project.id}`).json(project);
}

export async function update(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const { id } = getParams<ProjectIdParam>(req);

  const project = await projectService.updateProject(userId, id, req.body as UpdateProjectInput);
  res.status(200).json(project);
}

export async function remove(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const { id } = getParams<ProjectIdParam>(req);

  await projectService.deleteProject(userId, id);

  res.status(204).send();
}

export async function projectMembersList(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const { id } = getParams<ProjectIdParam>(req);

  const result = await projectService.getProjectMembers(userId, id);
  res.status(200).json(result);
}

export async function createProjectMember(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const { id } = getParams<ProjectIdParam>(req);

  const projectMember = await projectService.createProjectMember(
    userId,
    id,
    req.body as CreateProjectMemberSchema,
  );

  res
    .status(201)
    .location(`/api/projects/${id}/members/${projectMember.userId}`)
    .json(projectMember);
}

export async function updateProjectMemberRole(req: Request, res: Response): Promise<void> {
  const callerId = getUserId(req);
  const { id, userId } = getParams<ProjectMemberParams>(req);

  const member = await projectService.updateProjectMemberRole(
    callerId,
    id,
    userId,
    req.body as UpdateProjectMemberInput,
  );
  res.status(200).json(member);
}

export async function removeProjectMember(req: Request, res: Response): Promise<void> {
  const callerId = getUserId(req);
  const { id, userId } = getParams<ProjectMemberParams>(req);

  await projectService.removeProjectMember(callerId, id, userId);

  res.status(204).send();
}
