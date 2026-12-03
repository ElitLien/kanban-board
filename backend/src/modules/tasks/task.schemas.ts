import { z } from "zod";

export const TASK_STATUSES = ["todo", "in_progress", "done"] as const;
export const TASK_PRIORITIES = ["low", "medium", "high"] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, "Task title is required").max(200),

  description: z.string().trim().max(5000).nullable().optional(),

  status: z.enum(TASK_STATUSES).default("todo"),
  priority: z.enum(TASK_PRIORITIES).default("medium"),

  dueDate: z.coerce.date().nullable().optional(),

  assigneeId: z.number().int().positive("Invalid assignee ID").nullable().optional(),
});

export const updateTaskSchema = createTaskSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "You must provide at least one field to update",
  });

export const moveTaskSchema = z.object({
  status: z.enum(TASK_STATUSES),

  position: z.number().finite(),
});

export const listTasksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),

  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),

  assigneeId: z.union([z.literal("me"), z.coerce.number().int().positive()]).optional(),

  search: z.string().trim().min(1).max(100).optional(),

  dueBefore: z.coerce.date().optional(),

  sortBy: z.enum(["createdAt", "dueDate", "priority", "position", "title"]).default("position"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export const taskIdParamSchema = z.object({
  id: z.coerce.number().int().positive("Invalid task ID"),
});

export const projectIdParamSchema = z.object({
  projectId: z.coerce.number().int().positive("Invalid project ID"),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type MoveTaskInput = z.infer<typeof moveTaskSchema>;
export type ListTasksQuery = z.infer<typeof listTasksQuerySchema>;
export type TaskIdParam = z.infer<typeof taskIdParamSchema>;
export type ProjectIdParam = z.infer<typeof projectIdParamSchema>;
