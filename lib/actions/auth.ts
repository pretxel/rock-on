"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  type ActionResult,
  magicLinkSchema,
  resetCompleteSchema,
  resetRequestSchema,
  signInSchema,
  signUpSchema,
} from "@/lib/validation/auth";

function siteUrl() {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

function parse<T>(schema: { safeParse: (v: unknown) => { success: boolean; data?: T; error?: { issues: Array<{ message: string }> } } }, payload: unknown): ActionResult<T> {
  const result = schema.safeParse(payload);
  if (!result.success) {
    return { ok: false, code: "VALIDATION", message: result.error?.issues[0]?.message };
  }
  return { ok: true, data: result.data };
}

export async function signInAction(_: ActionResult | undefined, formData: FormData): Promise<ActionResult> {
  const payload = {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  };
  const parsed = parse(signInSchema, payload);
  if (!parsed.ok) return parsed;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(payload);
  if (error) return { ok: false, code: "INVALID_CREDENTIALS", message: "auth.signIn.invalid" };

  revalidatePath("/", "layout");
  redirect(String(formData.get("next") || "/"));
}

export async function signUpAction(_: ActionResult | undefined, formData: FormData): Promise<ActionResult> {
  const payload = {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  };
  const parsed = parse(signUpSchema, payload);
  if (!parsed.ok) return parsed;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({
    email: payload.email,
    password: payload.password,
    options: { emailRedirectTo: `${siteUrl()}/auth/callback` },
  });
  if (error) return { ok: false, code: "SIGNUP_FAILED", message: "auth.signUp.duplicate" };

  revalidatePath("/", "layout");
  redirect("/");
}

export async function sendMagicLinkAction(_: ActionResult | undefined, formData: FormData): Promise<ActionResult> {
  const payload = { email: String(formData.get("email") ?? "") };
  const parsed = parse(magicLinkSchema, payload);
  if (!parsed.ok) return parsed;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: payload.email,
    options: { emailRedirectTo: `${siteUrl()}/auth/callback` },
  });
  if (error) return { ok: false, code: "MAGIC_LINK_FAILED" };
  return { ok: true };
}

export async function requestResetAction(_: ActionResult | undefined, formData: FormData): Promise<ActionResult> {
  const payload = { email: String(formData.get("email") ?? "") };
  const parsed = parse(resetRequestSchema, payload);
  if (!parsed.ok) return parsed;

  const supabase = await createSupabaseServerClient();
  await supabase.auth.resetPasswordForEmail(payload.email, {
    redirectTo: `${siteUrl()}/reset-password/confirm`,
  });
  return { ok: true };
}

export async function completeResetAction(_: ActionResult | undefined, formData: FormData): Promise<ActionResult> {
  const payload = { password: String(formData.get("password") ?? "") };
  const parsed = parse(resetCompleteSchema, payload);
  if (!parsed.ok) return parsed;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const { error } = await supabase.auth.updateUser({ password: payload.password });
  if (error) return { ok: false, code: "UPDATE_FAILED" };

  redirect("/");
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/sign-in");
}
