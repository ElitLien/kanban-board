import { randomUUID } from "node:crypto";
import { IsNull, LessThan } from "typeorm";
import { AppDataSource } from "../../db/data-source.js";
import { ProjectMember, Session, Task, User } from "../../db/entities/index.js";
import { ConflictError, NotFoundError, UnauthorizedError } from "../../errors/AppError.js";
import { hashPassword, verifyPassword } from "../../utils/password.js";
import {
  generateRefreshToken,
  hashRefreshToken,
  refreshTokenExpiry,
  signAccessToken,
} from "../../utils/tokens.js";
import type { LoginInput, RegisterInput } from "./auth.schemas.js";

const userRepository = AppDataSource.getRepository(User);
const sessionRepository = AppDataSource.getRepository(Session);
const projectMemberRepository = AppDataSource.getRepository(ProjectMember);
const taskRepository = AppDataSource.getRepository(Task);

export interface AuthResult {
  user: { id: number; email: string; name: string };
  accessToken: string;
  refreshToken: string;
}

export interface SessionContext {
  userAgent: string | null;
  ip: string | null;
}

const REFRESH_REUSE_GRACE_MS = 10_000;

export async function register(
  input: RegisterInput,
  context: SessionContext,
): Promise<AuthResult> {
  const emailTaken = await userRepository.existsBy({ email: input.email });

  if (emailTaken) {
    throw new ConflictError("A user with this email already exists", "EMAIL_TAKEN");
  }

  const passwordHash = await hashPassword(input.password);

  const user = userRepository.create({
    email: input.email,
    name: input.name,
    passwordHash,
  });

  await userRepository.save(user);

  return issueTokens({ id: user.id, email: user.email, name: user.name }, context);
}

export async function login(input: LoginInput, context: SessionContext): Promise<AuthResult> {
  const user = await userRepository
    .createQueryBuilder("u")
    .addSelect("u.passwordHash")
    .where("u.email = :email", { email: input.email })
    .getOne();

  const invalidCredentials = new UnauthorizedError("Invalid email or password");

  if (!user) {
    await hashPassword(input.password);
    throw invalidCredentials;
  }

  const isValid = await verifyPassword(input.password, user.passwordHash);
  if (!isValid) {
    throw invalidCredentials;
  }

  return issueTokens({ id: user.id, email: user.email, name: user.name }, context);
}

export async function refresh(rawToken: string, context: SessionContext): Promise<AuthResult> {
  const tokenHash = hashRefreshToken(rawToken);

  let session = await sessionRepository.findOne({
    where: { refreshTokenHash: tokenHash },
    relations: { user: true },
  });

  if (!session) {
    const rotated = await sessionRepository.findOne({
      where: { previousTokenHash: tokenHash },
      relations: { user: true },
    });

    if (!rotated) {
      throw new UnauthorizedError("Refresh token is invalid or expired");
    }

    const rotatedAgo = rotated.rotatedAt ? Date.now() - rotated.rotatedAt.getTime() : Infinity;

    if (rotated.revokedAt || rotatedAgo > REFRESH_REUSE_GRACE_MS) {
      await sessionRepository.update(
        { id: rotated.id, revokedAt: IsNull() },
        { revokedAt: new Date() },
      );

      throw new UnauthorizedError("Session ended: refresh token was reused");
    }

    session = rotated;
  }

  if (session.revokedAt || session.expiresAt < new Date()) {
    throw new UnauthorizedError("Refresh token is invalid or expired");
  }

  const newRefreshToken = generateRefreshToken();

  const rotation = await sessionRepository.update(
    { id: session.id, refreshTokenHash: session.refreshTokenHash, revokedAt: IsNull() },
    {
      refreshTokenHash: hashRefreshToken(newRefreshToken),

      previousTokenHash: session.refreshTokenHash,
      rotatedAt: new Date(),
      lastUsedAt: new Date(),

      userAgent: context.userAgent ?? session.userAgent,
      ip: context.ip ?? session.ip,
    },
  );

  if (rotation.affected === 0) {
    throw new UnauthorizedError("Refresh token is invalid or expired");
  }

  return {
    user: { id: session.user.id, email: session.user.email, name: session.user.name },
    accessToken: signAccessToken({
      sub: session.userId,
      email: session.user.email,

      sid: session.id,
    }),
    refreshToken: newRefreshToken,
  };
}

export async function logout(rawToken: string): Promise<void> {
  const tokenHash = hashRefreshToken(rawToken);
  const revokedAt = new Date();

  await Promise.all([
    sessionRepository.update({ refreshTokenHash: tokenHash, revokedAt: IsNull() }, { revokedAt }),
    sessionRepository.update({ previousTokenHash: tokenHash, revokedAt: IsNull() }, { revokedAt }),
  ]);
}

export async function deleteExpiredSessions(olderThanDays = 30): Promise<number> {
  const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);

  const result = await sessionRepository.delete({ expiresAt: LessThan(cutoff) });

  return result.affected ?? 0;
}

export async function getProfile(userId: number) {
  const [user, projects, assignedTasks] = await Promise.all([
    userRepository.findOne({ where: { id: userId } }),

    projectMemberRepository.countBy({ userId }),
    taskRepository.countBy({ assigneeId: userId }),
  ]);

  if (!user) {
    throw new NotFoundError("User");
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt,
    _count: { projects, assignedTasks },
  };
}

async function issueTokens(
  user: { id: number; email: string; name: string },
  context: SessionContext,
): Promise<AuthResult> {
  const refreshToken = generateRefreshToken();

  const sessionId = randomUUID();

  await sessionRepository.insert({
    id: sessionId,

    refreshTokenHash: hashRefreshToken(refreshToken),
    userId: user.id,
    expiresAt: refreshTokenExpiry(),
    userAgent: context.userAgent,
    ip: context.ip,
  });

  return {
    user,
    accessToken: signAccessToken({ sub: user.id, email: user.email, sid: sessionId }),
    refreshToken,
  };
}
