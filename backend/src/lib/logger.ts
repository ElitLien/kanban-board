import pino from "pino";
import { isProduction, isTest } from "../config/env.js";

export const logger = pino({
  level: isTest ? "silent" : isProduction ? "info" : "debug",

  transport: isProduction || isTest ? undefined : { target: "pino-pretty" },

  redact: [
    "req.headers.authorization",
    "req.headers.cookie",
    "password",
    "passwordHash",
    "refreshToken",

    "refreshTokenHash",
    "previousTokenHash",
    "*.password",
    "*.passwordHash",
    "*.refreshToken",
    "*.refreshTokenHash",
    "*.previousTokenHash",
  ],
});
