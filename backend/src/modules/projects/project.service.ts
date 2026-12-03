import type { SelectQueryBuilder } from "typeorm";
import { AppDataSource, withTransaction } from "../../db/data-source.js";
import { Project, ProjectMember, Task, User } from "../../db/entities/index.js";
import type { ProjectMemberRoleType } from "../../db/entities/project-member.entity.js";
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from "../../errors/AppError.js";
import type {
  CreateProjectInput,
  CreateProjectMemberSchema,
  ListProjectsQuery,
  UpdateProjectInput,
  UpdateProjectMemberInput,
} from "./project.schemas.js";

const projectRepository = AppDataSource.getRepository(Project);
const taskRepository = AppDataSource.getRepository(Task);
const projectMemberRepository = AppDataSource.getRepository(ProjectMember);
const userRepository = AppDataSource.getRepository(User);

const PROJECT_SORT_COLUMNS = {
  createdAt: "p.createdAt",
  updatedAt: "p.updatedAt",
  name: "p.name",
} as const;

function withTaskCounts(qb: SelectQueryBuilder<Project>): SelectQueryBuilder<Project> {
  return qb
    .addSelect(
      (sub) => sub.select("COUNT(*)::int").from(Task, "t").where("t.projectId = p.id"),
      "taskCount",
    )
    .addSelect(
      (sub) =>
        sub
          .select("COUNT(*)::int")
          .from(Task, "t")
          .where("t.projectId = p.id")
          .andWhere("t.status = 'done'"),
      "doneCount",
    );
}

function filteredProjects(userId: number, search?: string): SelectQueryBuilder<Project> {
  const qb = projectRepository
    .createQueryBuilder("p")
    .innerJoin(
      ProjectMember,
      "pm",
      "pm.projectId = p.id AND pm.userId = :userId",
      { userId },
    );

  if (search) {
    qb.andWhere("p.name ILIKE :search", { search: `%${search}%` });
  }

  return qb;
}

export async function listProjects(userId: number, query: ListProjectsQuery) {
  const { page, limit, search, sortBy, sortOrder } = query;

  const offset = (page - 1) * limit;
  const orderColumn = PROJECT_SORT_COLUMNS[sortBy];
  const orderExpression = sortBy === "name" ? `${orderColumn} COLLATE "C"` : orderColumn;
  const direction = sortOrder === "asc" ? "ASC" : "DESC";

  const [{ entities, raw }, total] = await Promise.all([
    withTaskCounts(filteredProjects(userId, search))
      .orderBy(orderExpression, direction)
      .offset(offset)
      .limit(limit)
      .getRawAndEntities<{ taskCount: number; doneCount: number }>(),
    filteredProjects(userId, search).getCount(),
  ]);

  const data = entities.map((project, index) => {
    project.taskCount = raw[index]?.taskCount ?? 0;
    project.doneCount = raw[index]?.doneCount ?? 0;
    return project;
  });

  const totalPages = Math.ceil(total / limit);

  return {
    data,
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  };
}

const READ_ROLES: ProjectMemberRoleType[] = ["owner", "editor", "viewer"];
const EDIT_ROLES: ProjectMemberRoleType[] = ["owner", "editor"];
const OWNER_ONLY: ProjectMemberRoleType[] = ["owner"];

async function assertProjectAccess(
  userId: number,
  projectId: number,
  roles: ProjectMemberRoleType[],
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

export async function getProjectById(userId: number, projectId: number) {
  const { entities, raw } = await withTaskCounts(
    projectRepository
      .createQueryBuilder("p")
      .where("p.id = :projectId", { projectId })
      .leftJoinAndSelect("p.owner", "owner")
      .innerJoin(
        ProjectMember,
        "pm",
        "pm.projectId = p.id AND pm.userId = :userId",
        { userId },
      ),
  ).getRawAndEntities<{ taskCount: number; doneCount: number }>();

  const project = entities[0];

  if (!project) {
    throw new NotFoundError("Project");
  }

  project.taskCount = raw[0]?.taskCount ?? 0;
  project.doneCount = raw[0]?.doneCount ?? 0;

  return project;
}

export async function createProject(userId: number, input: CreateProjectInput) {
  const project = await withTransaction(async (manager) => {
    const created = await manager.save(
      manager.create(Project, {
        name: input.name,
        description: input.description ?? null,
        ownerId: userId,
      }),
    );

    await manager.save(
      manager.create(ProjectMember, {
        projectId: created.id,
        userId,
        role: "owner",
      }),
    );

    return created;
  });

  project.taskCount = 0;
  project.doneCount = 0;

  return project;
}

export async function updateProject(
  userId: number,
  projectId: number,
  input: UpdateProjectInput,
) {
  await assertProjectAccess(userId, projectId, EDIT_ROLES);

  const patch: Partial<Pick<Project, "name" | "description">> = {};

  if (input.name !== undefined) patch.name = input.name;
  if (input.description !== undefined) patch.description = input.description ?? null;

  if (Object.keys(patch).length > 0) {
    await projectRepository.update({ id: projectId }, patch);
  }

  return getProjectById(userId, projectId);
}

export async function deleteProject(userId: number, projectId: number): Promise<void> {
  await assertProjectAccess(userId, projectId, OWNER_ONLY);
  await projectRepository.delete({ id: projectId });
}

export async function getProjectMembers(userId: number, projectId: number) {
  await assertProjectAccess(userId, projectId, READ_ROLES);

  return projectMemberRepository.find({
    where: { projectId },
    relations: { user: true },
    order: { createdAt: "ASC" },
  });
}

export async function createProjectMember(
  userId: number,
  projectId: number,
  body: CreateProjectMemberSchema,
) {
  await assertProjectAccess(userId, projectId, OWNER_ONLY);

  const targetUser = await userRepository
    .createQueryBuilder("u")
    .where("LOWER(u.email) = LOWER(:email)", { email: body.email })
    .getOne();
  if (!targetUser) {
    throw new BadRequestError("No user found with this email");
  }

  const alreadyMember = await projectMemberRepository.existsBy({
    projectId,
    userId: targetUser.id,
  });
  if (alreadyMember) {
    throw new ConflictError("User is already a member of the project", "MEMBER_EXISTS");
  }

  const member = projectMemberRepository.create({
    projectId,
    userId: targetUser.id,
    role: body.role,
  });
  await projectMemberRepository.save(member);

  return member;
}

export async function updateProjectMemberRole(
  userId: number,
  projectId: number,
  targetUserId: number,
  input: UpdateProjectMemberInput,
) {
  await assertProjectAccess(userId, projectId, OWNER_ONLY);

  const member = await projectMemberRepository.findOneBy({ projectId, userId: targetUserId });
  if (!member) {
    throw new NotFoundError("Member");
  }

  if (member.role === "owner") {
    throw new BadRequestError("Cannot change the project owner's role");
  }

  member.role = input.role;
  await projectMemberRepository.save(member);

  return member;
}

export async function removeProjectMember(
  userId: number,
  projectId: number,
  targetUserId: number,
): Promise<void> {
  await assertProjectAccess(userId, projectId, OWNER_ONLY);

  const member = await projectMemberRepository.findOneBy({ projectId, userId: targetUserId });
  if (!member) {
    throw new NotFoundError("Member");
  }

  if (member.role === "owner") {
    throw new BadRequestError("Cannot remove the project owner");
  }

  await projectMemberRepository.delete({ projectId, userId: targetUserId });
}
