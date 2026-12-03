import type { Request, Response } from "express";
import { getUserId } from "../../middleware/auth.middleware.js";
import * as authService from "./auth.service.js";

function sessionContext(req: Request): authService.SessionContext {
  const userAgent = req.headers["user-agent"];

  return {
    userAgent: userAgent ? userAgent.slice(0, 255) : null,
    ip: req.ip ?? null,
  };
}

export async function register(req: Request, res: Response): Promise<void> {
  const result = await authService.register(req.body, sessionContext(req));
  res.status(201).json(result);
}

export async function login(req: Request, res: Response): Promise<void> {
  const result = await authService.login(req.body, sessionContext(req));
  res.status(200).json(result);
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const { refreshToken } = req.body;
  const result = await authService.refresh(refreshToken, sessionContext(req));
  res.status(200).json(result);
}

export async function logout(req: Request, res: Response): Promise<void> {
  const { refreshToken } = req.body;
  await authService.logout(refreshToken);
  res.status(204).send();
}

export async function me(req: Request, res: Response): Promise<void> {
  const userId = getUserId(req);
  const profile = await authService.getProfile(userId);
  res.status(200).json(profile);
}
