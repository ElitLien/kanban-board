import type { Request, Response } from "express";
import { getUserId } from "../../middleware/auth.middleware.js";
import { getParams, getQuery } from "../../middleware/validate.middleware.js";
import * as taskService from "./task.service.js";
import type {
  CreateTaskInput,
  ListTasksQuery,
  MoveTaskInput,
  ProjectIdParam,
  TaskIdParam,
  UpdateTaskInput,
} from "./task.schemas.js";

export async function list(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const { projectId } = getParams<ProjectIdParam>(req);
  const query = getQuery<ListTasksQuery>(req);

  const result = await taskService.listTasks(userId, projectId, query);
  res.status(200).json(result);
}

export async function create(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const { projectId } = getParams<ProjectIdParam>(req);

  const task = await taskService.createTask(userId, projectId, req.body as CreateTaskInput);
  res.status(201).location(`/api/tasks/${task.id}`).json(task);
}

export async function getById(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const { id } = getParams<TaskIdParam>(req);

  const task = await taskService.getTaskById(userId, id);
  res.status(200).json(task);
}

export async function update(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const { id } = getParams<TaskIdParam>(req);

  const task = await taskService.updateTask(userId, id, req.body as UpdateTaskInput);
  res.status(200).json(task);
}

export async function move(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const { id } = getParams<TaskIdParam>(req);

  const task = await taskService.moveTask(userId, id, req.body as MoveTaskInput);
  res.status(200).json(task);
}

export async function remove(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const { id } = getParams<TaskIdParam>(req);

  await taskService.deleteTask(userId, id);
  res.status(204).send();
}
