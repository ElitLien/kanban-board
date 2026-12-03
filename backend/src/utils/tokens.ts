import { createHash, randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { UnauthorizedError } from "../errors/AppError.js";

export interface AccessTokenPayload {
  sub: number;
  email: string;

  sid: string;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(
    { sub: String(payload.sub), email: payload.email, sid: payload.sid },
    env.JWT_ACCESS_SECRET,
    {
      expiresIn: env.JWT_ACCESS_TTL as jwt.SignOptions["expiresIn"],
      issuer: "task-manager-api",
    },
  );
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      issuer: "task-manager-api",
    });

    if (typeof decoded === "string" || !decoded.sub || typeof decoded.sid !== "string") {
      throw new UnauthorizedError("Invalid token");
    }

    const sub = Number(decoded.sub);

    if (!Number.isInteger(sub) || sub <= 0) {
      throw new UnauthorizedError("Invalid token");
    }

    return {
      sub,
      email: (decoded as jwt.JwtPayload).email as string,
      sid: decoded.sid,
    };
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new UnauthorizedError("Token has expired");
    }
    if (error instanceof UnauthorizedError) throw error;
    throw new UnauthorizedError("Invalid token");
  }
}

export function generateRefreshToken(): string {
  return randomBytes(64).toString("hex");
}

export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function refreshTokenExpiry(): Date {
  const date = new Date();
  date.setDate(date.getDate() + env.JWT_REFRESH_TTL_DAYS);
  return date;
}
