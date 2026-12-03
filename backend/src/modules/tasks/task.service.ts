import type { SelectQueryBuilder } from "typeorm";
import { AppDataSource } from "../../db/data-source.js";
import { ProjectMember, Task, User } from "../../db/entities/index.js";
import { BadRequestError, ForbiddenError, NotFoundError } from "../../errors/AppError.js";
import type {
  CreateTaskInput,
  ListTasksQuery,
  MoveTaskInput,
  UpdateTaskInput,
} from "./task.schemas.js";
import type { ProjectMemberRoleType } from "../../db/entities/project-member.entity.js";
import { realtimeBus } from "../../realtime/events.js";

const taskRepository = AppDataSource.getRepository(Task);
const projectMemberRepository = AppDataSource.getRepository(ProjectMember);
const userRepository = AppDataSource.getRepository(User);

function taskQuery(): SelectQueryBuilder<Task> {
  return taskRepository
    .createQueryBuilder("t")
    .innerJoin("t.project", "p")
    .leftJoinAndSelect("t.assignee", "a");
}

function toTask(task: Task) {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    position: task.position,
    projectId: task.projectId,
    assigneeId: task.assigneeId,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,

    assignee: task.assignee
      ? { id: task.assignee.id, name: task.assignee.name, email: task.assignee.email }
      : null,
  };
}

const TASK_SORT_COLUMNS = {
  createdAt: "t.createdAt",
  dueDate: "t.dueDate",
  priority: "t.priority",
  position: "t.position",
  title: "t.title",
} as const;

const READ_ROLES: ProjectMemberRoleType[] = ["owner", "editor", "viewer"];
const EDIT_ROLES: ProjectMemberRoleType[] = ["owner", "editor"];

async function assertProjectAccess(
  userId: number,
  projectId: number,
  roles: ProjectMemberRoleType[]
): Promise<ProjectMemberRoleType> {
  const membership = await projectMemberRepository.findOne({
    where: { projectId, userId },
  });

  if (!membership) {
    throw new NotFoundError("Project");
  }
  if (!roles.includes(membership.role)) {
    throw new ForbiddenError("You don't have enough permissions in this project for this action");
  }

  return membership.role;
}

async function reloadTask(taskId: number) {
  const task = await taskRepository.findOne({
    where: { id: taskId },
    relations: { assignee: true },
  });

  return toTask(task!);
}

export async function listTasks(userId: number, projectId: number, query: ListTasksQuery) {
  await assertProjectAccess(userId, projectId, READ_ROLES);

  const { page, limit, status, priority, assigneeId, search, dueBefore, sortBy, sortOrder } = query;
  const offset = (page - 1) * limit;

  const buildQuery = (): SelectQueryBuilder<Task> => {
    const qb = taskQuery()
      .where("t.projectId = :projectId", { projectId });

    if (status) qb.andWhere("t.status = :status", { status });
    if (priority) qb.andWhere("t.priority = :priority", { priority });
    if (search) qb.andWhere("t.title ILIKE :search", { search: `%${search}%` });
    if (dueBefore) qb.andWhere("t.dueDate <= :dueBefore", { dueBefore });
    if (assigneeId) qb.andWhere("t.assigneeId = :assigneeId", { assigneeId: assigneeId === "me" ? userId : assigneeId });

    return qb;
  };

  const orderColumn = TASK_SORT_COLUMNS[sortBy];
  const orderExpression =
    sortBy === "priority" || sortBy === "title" ? `${orderColumn} COLLATE "C"` : orderColumn;
  const direction = sortOrder === "asc" ? "ASC" : "DESC";

  const [tasks, total] = await Promise.all([
    buildQuery().orderBy(orderExpression, direction).offset(offset).limit(limit).getMany(),
    buildQuery().getCount(),
  ]);

  const totalPages = Math.ceil(total / limit);

  return {
    data: tasks.map(toTask),
    meta: { page, limit, total, totalPages, hasNext: page < totalPages, hasPrev: page > 1 },
  };
}

export async function getTaskById(userId: number, taskId: number) {
  const task = await taskQuery()
    .where("t.id = :taskId", { taskId })
    .innerJoin(
      ProjectMember,
      "pm",
      `pm.projectId = p.id AND pm.userId = :userId`,
      { userId },
    )
    .getOne();

  if (!task) {
    throw new NotFoundError("Task");
  }

  return toTask(task);
}

export async function createTask(userId: number, projectId: number, input: CreateTaskInput) {
  await assertProjectAccess(userId, projectId, EDIT_ROLES);

  if (input.assigneeId) {
    await assertUserExists(input.assigneeId);
  }

  const maxRow = await taskRepository
    .createQueryBuilder("t")
    .select("MAX(t.position)", "max")
    .where("t.projectId = :projectId", { projectId })
    .andWhere("t.status = :status", { status: input.status })
    .getRawOne<{ max: number | null }>();

  const position = (maxRow?.max ?? 0) + 1000;

  const task = taskRepository.create({
    title: input.title,
    description: input.description ?? null,
    status: input.status,
    priority: input.priority,
    dueDate: input.dueDate ?? null,
    assigneeId: input.assigneeId ?? null,

    projectId,
    position,
  });

  await taskRepository.save(task);

  const taskCall = await reloadTask(task.id);

  realtimeBus.emit("task-created", { projectId: task.projectId, task: taskCall });

  return taskCall;
}

export async function updateTask(userId: number, taskId: number, input: UpdateTaskInput) {
  const existing = await taskRepository.findOne({
    where: { id: taskId },
    select: { projectId: true },
  });
  if (!existing) {
    throw new NotFoundError("Task");
  }

  await assertProjectAccess(userId, existing.projectId, EDIT_ROLES);

  if (input.assigneeId) {
    await assertUserExists(input.assigneeId);
  }

  const patch: Partial<
    Pick<Task, "title" | "description" | "status" | "priority" | "dueDate" | "assigneeId">
  > = {};

  if (input.title !== undefined) patch.title = input.title;
  if (input.description !== undefined) patch.description = input.description ?? null;
  if (input.status !== undefined) patch.status = input.status;
  if (input.priority !== undefined) patch.priority = input.priority;
  if (input.dueDate !== undefined) patch.dueDate = input.dueDate ?? null;
  if (input.assigneeId !== undefined) patch.assigneeId = input.assigneeId ?? null;

  if (Object.keys(patch).length > 0) {
    await taskRepository.update({ id: taskId }, patch);
  }

  const task = await reloadTask(taskId);

  realtimeBus.emit("task-updated", { projectId: task.projectId, task });

  return task;
}

export async function moveTask(userId: number, taskId: number, input: MoveTaskInput) {
  const existing = await taskRepository.findOne({
    where: { id: taskId },
    select: { projectId: true },
  });
  if (!existing) {
    throw new NotFoundError("Task");
  }

  await assertProjectAccess(userId, existing.projectId, READ_ROLES);

  await taskRepository.update(
    { id: taskId },
    { status: input.status, position: input.position },
  );

  const task = await reloadTask(taskId);
  realtimeBus.emit("task-moved", { projectId: existing.projectId, task });
  return task;
}

export async function deleteTask(userId: number, taskId: number): Promise<void> {
  const existing = await taskRepository.findOne({
    where: { id: taskId },
    select: { projectId: true },
  });
  if (!existing) {
    throw new NotFoundError("Task");
  }

  await assertProjectAccess(userId, existing.projectId, EDIT_ROLES);
  const task = await reloadTask(taskId);

  await taskRepository.delete({ id: taskId });

  realtimeBus.emit("task-deleted", { projectId: task.projectId, task });
}

async function assertUserExists(userId: number): Promise<void> {
  const exists = await userRepository.existsBy({ id: userId });

  if (!exists) {
    throw new BadRequestError("The specified assignee does not exist");
  }
}
