import { AppDataSource } from "../../db/data-source.js";
import { Comment, ProjectMember, Task } from "../../db/entities/index.js";
import type { ProjectMemberRoleType } from "../../db/entities/project-member.entity.js";
import { ForbiddenError, NotFoundError } from "../../errors/AppError.js";
import type { CreateCommentInput, UpdateCommentInput } from "./comments.schemas.js";

const projectMemberRepository = AppDataSource.getRepository(ProjectMember);
const taskRepository = AppDataSource.getRepository(Task);

const READ_ROLES: ProjectMemberRoleType[] = ["owner", "editor", "viewer"];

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

const commentRepository = AppDataSource.getRepository(Comment);

export async function listComments(userId: number, taskId: number) {
  const comments = await commentRepository
    .createQueryBuilder("c")
    .leftJoinAndSelect("c.author", "a")
    .innerJoin("c.task", "t")
    .innerJoin("t.project", "p")
    .innerJoin(
      ProjectMember,
      "pm",
      "pm.projectId = p.id AND pm.userId = :userId",
      { userId },
    )
    .where("c.taskId = :taskId", { taskId })
    .orderBy("c.id", "ASC")
    .getMany();

  return comments.map(toComment);
}

function toComment(c: Comment) {
  return {
    id: c.id,
    body: c.body,
    taskId: c.taskId,
    authorId: c.authorId,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    author: c.author
      ? { id: c.author.id, name: c.author.name, email: c.author.email }
      : null,
  };
}

async function reloadComment(id: number): Promise<Comment> {
  const comment = await commentRepository.findOne({
    where: { id },
    relations: { author: true },
  });
  if (!comment) {
    throw new NotFoundError("Comment");
  }
  return comment;
}

export async function createComment(userId: number, taskId: number, input: CreateCommentInput) {
  const task = await taskRepository.findOne({ where: { id: taskId }, select: { projectId: true } });
  if (!task) throw new NotFoundError("Task");
  await assertProjectAccess(userId, task.projectId, READ_ROLES);

  const comment = commentRepository.create({
    body: input.body,
    taskId,
    authorId: userId,
  });
  await commentRepository.save(comment);

  return toComment(await reloadComment(comment.id));
}

export async function updateComment(
  userId: number,
  taskId: number,
  commentId: number,
  input: UpdateCommentInput,
) {
  const comment = await commentRepository.findOne({
    where: { id: commentId },
    relations: { task: true, author: true },
  });
  if (!comment || comment.taskId !== taskId) {
    throw new NotFoundError("Comment");
  }

  await assertProjectAccess(userId, comment.task.projectId, READ_ROLES);
  if (comment.authorId !== userId) {
    throw new ForbiddenError("You can only edit your own comment");
  }

  comment.body = input.body;

  await commentRepository.save(comment);

  return toComment(comment);
}

export async function deleteComment(userId: number, taskId: number, commentId: number): Promise<void> {
  const comment = await commentRepository.findOne({
    where: { id: commentId },
    relations: { task: true },
  });
  if (!comment || comment.taskId !== taskId) {
    throw new NotFoundError("Comment");
  }

  await assertProjectAccess(userId, comment.task.projectId, READ_ROLES);

  await commentRepository.delete({ id: commentId });
}
