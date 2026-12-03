import jwt from "jsonwebtoken";
import { describe, expect, it } from "vitest";
import { UnauthorizedError } from "../../src/errors/AppError.js";
import {
  generateRefreshToken,
  hashRefreshToken,
  refreshTokenExpiry,
  signAccessToken,
  verifyAccessToken,
} from "../../src/utils/tokens.js";

describe("signAccessToken / verifyAccessToken", () => {
  it("signs and reads a token back", () => {
    const token = signAccessToken({ sub: 123, email: "test@example.com", sid: "session-1" });
    const payload = verifyAccessToken(token);

    expect(payload.sub).toBe(123);
    expect(payload.email).toBe("test@example.com");
    expect(payload.sid).toBe("session-1");
  });

  it("rejects a token without the sid claim", () => {
    const noSid = jwt.sign({ sub: "user-123", email: "test@example.com" }, process.env.JWT_ACCESS_SECRET!, {
      issuer: "task-manager-api",
    });

    expect(() => verifyAccessToken(noSid)).toThrow(UnauthorizedError);
  });

  it("the JWT payload is NOT encrypted — important to realize", () => {
    const token = signAccessToken({ sub: 123, email: "test@example.com", sid: "session-1" });

    const payloadPart = token.split(".")[1]!;
    const decoded = JSON.parse(Buffer.from(payloadPart, "base64url").toString());

    expect(decoded.email).toBe("test@example.com");
  });

  it("rejects a token signed with a foreign secret", () => {
    const fake = jwt.sign({ sub: "999", email: "evil@example.com", sid: "s" }, "another-secret", {
      issuer: "task-manager-api",
    });

    expect(() => verifyAccessToken(fake)).toThrow(UnauthorizedError);
  });

  it("rejects an expired token", () => {
    const expired = jwt.sign(
      { sub: "123", email: "test@example.com", sid: "session-1" },
      process.env.JWT_ACCESS_SECRET!,
      { expiresIn: "-1h", issuer: "task-manager-api" },
    );

    expect(() => verifyAccessToken(expired)).toThrow(/expired/);
  });

  it("rejects a token with altered content", () => {
    const token = signAccessToken({ sub: 123, email: "test@example.com", sid: "session-1" });

    const [header, , signature] = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({ sub: "admin", email: "admin@example.com" }),
    ).toString("base64url");

    expect(() => verifyAccessToken(`${header}.${tamperedPayload}.${signature}`)).toThrow(
      UnauthorizedError,
    );
  });

  it("rejects outright garbage instead of a token", () => {
    expect(() => verifyAccessToken("not-a-token")).toThrow(UnauthorizedError);
    expect(() => verifyAccessToken("")).toThrow(UnauthorizedError);
    expect(() => verifyAccessToken("a.b.c")).toThrow(UnauthorizedError);
  });

  it("rejects a token with the none algorithm", () => {
    const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(JSON.stringify({ sub: "admin" })).toString("base64url");

    expect(() => verifyAccessToken(`${header}.${payload}.`)).toThrow(UnauthorizedError);
  });
});

describe("refresh tokens", () => {
  it("generates 128 hex characters (64 bytes)", () => {
    const token = generateRefreshToken();

    expect(token).toHaveLength(128);
    expect(token).toMatch(/^[0-9a-f]+$/);
  });

  it("does not repeat", () => {
    const tokens = new Set(Array.from({ length: 500 }, generateRefreshToken));
    expect(tokens.size).toBe(500);
  });

  it("hashing is deterministic (unlike passwords!)", () => {
    const token = generateRefreshToken();

    expect(hashRefreshToken(token)).toBe(hashRefreshToken(token));
    expect(hashRefreshToken(token)).toHaveLength(64);
  });

  it("different tokens give different hashes", () => {
    expect(hashRefreshToken(generateRefreshToken())).not.toBe(
      hashRefreshToken(generateRefreshToken()),
    );
  });

  it("expiry is in the future", () => {
    const expiry = refreshTokenExpiry();
    expect(expiry.getTime()).toBeGreaterThan(Date.now());
  });
});
