import { z } from "zod";

export const emailSchema = z.string().email("auth.signUp.invalidEmail");
export const passwordSchema = z.string().min(8, "auth.signUp.passwordTooShort");

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "auth.signUp.passwordTooShort"),
});

export const signUpSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export const magicLinkSchema = z.object({
  email: emailSchema,
});

export const resetRequestSchema = z.object({
  email: emailSchema,
});

export const resetCompleteSchema = z.object({
  password: passwordSchema,
});

export type ActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; code: string; message?: string };
