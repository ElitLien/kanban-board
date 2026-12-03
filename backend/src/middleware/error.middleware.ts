import type { NextFunction, Request, Response } from "express";
import { QueryFailedError } from "typeorm";
import { AppError } from "../errors/AppError.js";
import { isProduction } from "../config/env.js";
import { logger } from "../lib/logger.js";
interface PostgresDriverError extends Error {
  code?: string;
  constraint?: string;
  column?: string;
}
interface ErrorResponseBody {
  error: {
    message: string;
    code: string;
    details?: unknown;
    stack?: string;
  };
}
export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof AppError) {
    logError(req, error, error.statusCode);
    const body: ErrorResponseBody = {
      error: {
        message: error.message,
        code: error.code,
        ...(error.details !== undefined && { details: error.details }),
      },
    };
    res.status(error.statusCode).json(body);
    return;
  }
  if (error instanceof QueryFailedError) {
    const mapped = mapDatabaseError(error.driverError as PostgresDriverError);
    logError(req, error, mapped.status);
    res.status(mapped.status).json({
      error: { message: mapped.message, code: mapped.code },
    });
    return;
  }
  if (error instanceof SyntaxError && "body" in error) {
    res.status(400).json({
      error: { message: "Request body is not valid JSON", code: "INVALID_JSON" },
    });
    return;
  }
  logError(req, error, 500);
  const body: ErrorResponseBody = {
    error: {
      message: "Internal server error",
      code: "INTERNAL_ERROR",
    },
  };
  if (!isProduction && error instanceof Error) {
    body.error.stack = error.stack;
    body.error.message = error.message;
  }
  res.status(500).json(body);
}
function mapDatabaseError(error: PostgresDriverError): {
  status: number;
  message: string;
  code: string;
} {
  switch (error.code) {
    case "23505": {
      const target = error.constraint ?? "field";
      return {
        status: 409,
        message: `The value for "${target}" is already taken`,
        code: "DUPLICATE_VALUE",
      };
    }
    case "23503":
      return {
        status: 400,
        message: "Reference to a non-existent record",
        code: "FOREIGN_KEY_VIOLATION",
      };
    case "23502":
      return {
        status: 400,
        message: `Field "${error.column ?? "?"}" cannot be empty`,
        code: "NOT_NULL_VIOLATION",
      };
    case "22P02":
      return { status: 400, message: "Invalid value format", code: "INVALID_INPUT" };
    default:
      return { status: 500, message: "Database error", code: "DATABASE_ERROR" };
  }
}
function logError(req: Request, error: unknown, status: number): void {
  const log = req.log ?? logger;

  const context = {
    err: error,
    method: req.method,
    url: req.originalUrl,
    status,
  };

  if (status < 500) {
    log.warn(context, "Request rejected");
    return;
  }

  log.error(context, "Request failed with a server error");
}
