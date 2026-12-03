import { z } from "zod";

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name cannot be empty")
    .max(100, "Name is too long (max 100 characters)"),

  description: z.string().trim().max(1000).nullable().optional(),
});

export const updateProjectSchema = createProjectSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "You must provide at least one field to update" },
);

export const listProjectsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(20),

  search: z.string().trim().min(1).max(100).optional(),

  sortBy: z.enum(["createdAt", "updatedAt", "name"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export const projectIdParamSchema = z.object({
  id: z.coerce.number().int().positive("Invalid project ID"),
});

export const createProjectMemberSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Invalid email"),

  role: z.enum(["owner", "editor", "viewer"]),
});

export const updateProjectMemberSchema = z.object({
  role: z.enum(["owner", "editor", "viewer"]),
});

export const projectMemberParamsSchema = z.object({
  id: z.coerce.number().int().positive("Invalid project ID"),
  userId: z.coerce.number().int().positive("Invalid user ID"),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;
export type ProjectIdParam = z.infer<typeof projectIdParamSchema>;
export type CreateProjectMemberSchema = z.infer<typeof createProjectMemberSchema>;
export type UpdateProjectMemberInput = z.infer<typeof updateProjectMemberSchema>;
export type ProjectMemberParams = z.infer<typeof projectMemberParamsSchema>;
