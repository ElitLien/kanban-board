export interface AuthResult {
  user: { id: number; email: string; name: string };
  accessToken: string;
  refreshToken: string;
}

export interface Profile {
  id: number;
  email: string;
  name: string;
  createdAt: string;
  _count: { projects: number; assignedTasks: number };
}

export interface Credentials {
  email: string;
  password: string;
}

export type RegisterCredentials = Credentials & { name: string }

export interface IListResponse<T> {
  data: T[];
  meta: {
    page: number,
    limit: number,
    total: number,
    totalPages: number,
    hasNext: boolean,
    hasPrev: boolean
  }
}

export interface IProject {
  id: number,
  name: string,
  description: string | null,
  ownerId: number,
  createdAt: string,
  updatedAt: string,
  taskCount: number,
  doneCount: number,

  owner?: { id: number; name: string; email: string }
}

export interface ITask {
  id: number,
  title: string,
  description: string | null,
  status: ETaskStatus,
  priority: ETaskPriority,
  dueDate: string | null,
  position: number,
  projectId: number,
  assigneeId: number | null,
  createdAt: string,
  updatedAt: string,
  assignee: {
    id: number,
    name: string,
    email: string
  } | null
}

export type ETaskStatus = "todo" | "in_progress" | "done";

export type ETaskPriority = "low" | "medium" | "high";

export type ProjectRole = "owner" | "editor" | "viewer";

export interface IProjectMember {
  projectId: number;
  userId: number;
  role: ProjectRole;
  createdAt: string;
  user: { id: number; name: string; email: string };
}

export interface IProjectEditRequest {
  name: string;
  description: string | null;
}

export interface ITaskComment {
  id: number;
  body: string;
  taskId: number;
  task: ITask;
  authorId: number;
  author: { id: number; name: string; email: string };
  createdAt: string
  updatedAt: string;
}
