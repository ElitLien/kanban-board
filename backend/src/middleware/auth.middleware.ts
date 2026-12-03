import type { NextFunction, Request, Response } from "express";
import { TooManyRequestsError, UnauthorizedError } from "../errors/AppError.js";
import { verifyAccessToken } from "../utils/tokens.js";

type TLoginTriesValues = {
  ip: string | undefined,
  count: number,
  firstTime: number
}

const loginValTries: TLoginTriesValues[] = [];

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;

  if (!header?.startsWith("Bearer ")) {
    throw new UnauthorizedError("Missing Authorization header");
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    throw new UnauthorizedError("Empty token");
  }

  const payload = verifyAccessToken(token);

  req.user = { id: payload.sub, email: payload.email, sessionId: payload.sid };

  next();
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;

  if (header?.startsWith("Bearer ")) {
    try {
      const payload = verifyAccessToken(header.slice("Bearer ".length).trim());
      req.user = { id: payload.sub, email: payload.email, sessionId: payload.sid };
    } catch {
    }
  }

  next();
}

const LOGIN_MAX_TRIES = 5;
const LOGIN_WINDOW_MS = 60_000;

export function loginTries(req: Request, _res: Response, next: NextFunction): void {
  const now = Date.now();
  const record = loginValTries.find((el) => el.ip === req.ip);

  if (!record || now - record.firstTime > LOGIN_WINDOW_MS) {
    if (record) {
      record.count = 1;
      record.firstTime = now;
    } else {
      loginValTries.push({ ip: req.ip, count: 1, firstTime: now });
    }
    return next();
  }

  if (record.count >= LOGIN_MAX_TRIES) {
    throw new TooManyRequestsError();
  }

  record.count++;
  next();
}

export function resetLoginTries(): void {
  loginValTries.length = 0;
}

export function getUserId(req: Request): number {
  if (!req.user) {
    throw new UnauthorizedError("Authentication required");
  }
  return req.user.id;
}

export function getSessionId(req: Request): string {
  if (!req.user) {
    throw new UnauthorizedError("Authentication required");
  }
  return req.user.sessionId;
}
