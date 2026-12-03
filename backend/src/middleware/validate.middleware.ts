import type { NextFunction, Request, RequestHandler, Response } from "express";
import { z, type ZodType } from "zod";
import { ValidationError } from "../errors/AppError.js";

interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

export function validate(schemas: ValidationSchemas): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }

      if (schemas.params) {
        req.validatedParams = schemas.params.parse(req.params);
      }

      if (schemas.query) {
        req.validatedQuery = schemas.query.parse(req.query);
      }

      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const fieldErrors: Record<string, string> = {};
        for (const issue of error.issues) {
          const path = issue.path.join(".") || "_root";

          fieldErrors[path] ??= issue.message;
        }

        throw new ValidationError("Check that the fields are filled in correctly", fieldErrors);
      }
      throw error;
    }
  };
}

export function getQuery<T>(req: Request): T {
  return req.validatedQuery as T;
}

export function getParams<T>(req: Request): T {
  return req.validatedParams as T;
}
