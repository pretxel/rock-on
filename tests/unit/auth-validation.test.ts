import { describe, expect, it } from "vitest";
import {
  emailSchema,
  magicLinkSchema,
  passwordSchema,
  resetCompleteSchema,
  resetRequestSchema,
  signInSchema,
  signUpSchema,
} from "@/lib/validation/auth";

describe("emailSchema", () => {
  it("rejects empty string", () => {
    expect(emailSchema.safeParse("").success).toBe(false);
  });

  it("rejects malformed email", () => {
    expect(emailSchema.safeParse("not-an-email").success).toBe(false);
  });

  it("accepts a valid email", () => {
    expect(emailSchema.safeParse("a@b.co").success).toBe(true);
  });
});

describe("passwordSchema", () => {
  it("rejects passwords shorter than 8 characters", () => {
    expect(passwordSchema.safeParse("short").success).toBe(false);
  });

  it("accepts an 8-character password", () => {
    expect(passwordSchema.safeParse("abcd1234").success).toBe(true);
  });
});

describe("signInSchema", () => {
  it("rejects when email is malformed", () => {
    expect(
      signInSchema.safeParse({ email: "no-at", password: "x" }).success,
    ).toBe(false);
  });

  it("accepts any non-empty password (sign-in is permissive)", () => {
    expect(
      signInSchema.safeParse({ email: "a@b.co", password: "x" }).success,
    ).toBe(true);
  });
});

describe("signUpSchema", () => {
  it("rejects when password too short", () => {
    expect(
      signUpSchema.safeParse({ email: "a@b.co", password: "short" }).success,
    ).toBe(false);
  });

  it("accepts a valid pair", () => {
    expect(
      signUpSchema.safeParse({ email: "a@b.co", password: "longenough" }).success,
    ).toBe(true);
  });
});

describe("magicLinkSchema / resetRequestSchema", () => {
  it("both schemas reject invalid email", () => {
    expect(magicLinkSchema.safeParse({ email: "" }).success).toBe(false);
    expect(resetRequestSchema.safeParse({ email: "x" }).success).toBe(false);
  });
});

describe("resetCompleteSchema", () => {
  it("rejects when password too short", () => {
    expect(resetCompleteSchema.safeParse({ password: "1234567" }).success).toBe(false);
  });
});
