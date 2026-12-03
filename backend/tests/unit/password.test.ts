import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../../src/utils/password.js";

describe("hashPassword", () => {
  it("returns a string in the format scrypt$salt$hash", async () => {
    const hash = await hashPassword("myPassword123");

    const parts = hash.split("$");
    expect(parts).toHaveLength(3);
    expect(parts[0]).toBe("scrypt");

    expect(parts[1]).toHaveLength(32);

    expect(parts[2]).toHaveLength(128);
  });

  it("never contains the password itself", async () => {
    const password = "SuperSecret42";
    const hash = await hashPassword(password);

    expect(hash).not.toContain(password);
  });

  it("gives DIFFERENT hashes for identical passwords (salt at work)", async () => {
    const a = await hashPassword("samePassword");
    const b = await hashPassword("samePassword");

    expect(a).not.toBe(b);
  });
});

describe("verifyPassword", () => {
  it("accepts the correct password", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    await expect(verifyPassword("correct-horse-battery-staple", hash)).resolves.toBe(true);
  });

  it("rejects the wrong password", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    await expect(verifyPassword("wrong-password", hash)).resolves.toBe(false);
  });

  it("is case-sensitive", async () => {
    const hash = await hashPassword("Password123");
    await expect(verifyPassword("password123", hash)).resolves.toBe(false);
  });

  it("does not crash on a corrupted hash from the DB", async () => {
    await expect(verifyPassword("any", "this-is-not-a-hash")).resolves.toBe(false);
    await expect(verifyPassword("any", "")).resolves.toBe(false);
    await expect(verifyPassword("any", "scrypt$only-two-parts")).resolves.toBe(false);
  });

  it("works with unicode and emoji", async () => {
    const password = "Password-Hedgehog-🦔-2026";
    const hash = await hashPassword(password);

    await expect(verifyPassword(password, hash)).resolves.toBe(true);
    await expect(verifyPassword("Password-Hedgehog-🦔-2025", hash)).resolves.toBe(false);
  });

  it("works with a very long password (schema limit — 200 characters)", async () => {
    const password = "a".repeat(200);
    const hash = await hashPassword(password);

    await expect(verifyPassword(password, hash)).resolves.toBe(true);
    await expect(verifyPassword("a".repeat(199), hash)).resolves.toBe(false);
  });
});
