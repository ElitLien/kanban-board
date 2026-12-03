import type { Request, Response } from "express";
import { getUserId } from "../../middleware/auth.middleware.js";
import { getParams } from "../../middleware/validate.middleware.js";
import * as commentsService from "./comments.service.js";
import type { CommentParams, CreateCommentInput, TaskIdParam, UpdateCommentInput } from "./comments.schemas.js";

export async function list(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const { taskId } = getParams<TaskIdParam>(req);

  const result = await commentsService.listComments(userId, taskId);
  res.status(200).json(result);
}

export async function create(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const { taskId } = getParams<TaskIdParam>(req);

  const comment = await commentsService.createComment(userId, taskId, req.body as CreateCommentInput);
  res.status(201).location(`/api/comments/${comment.id}`).json(comment);
}

export async function update(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const { taskId, commentId } = getParams<CommentParams>(req);

  const comment = await commentsService.updateComment(
    userId,
    taskId,
    commentId,
    req.body as UpdateCommentInput,
  );
  res.status(200).json(comment);
}

export async function deleteComment(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const { taskId, commentId } = getParams<CommentParams>(req);

  await commentsService.deleteComment(userId, taskId, commentId);
  res.status(204).send();
}
