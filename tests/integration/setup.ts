import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54421";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const service = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

export function serviceClient(): SupabaseClient<Database> {
  if (!service) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  return createClient<Database>(url, service, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function anonClient(): SupabaseClient<Database> {
  if (!anon) throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY required");
  return createClient<Database>(url, anon, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function createTestUser(): Promise<{
  id: string;
  client: SupabaseClient<Database>;
  email: string;
  password: string;
}> {
  const service = serviceClient();
  const stamp = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const email = `test_${stamp}@example.com`;
  const password = "passw0rd-strong";

  const { data, error } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) throw error ?? new Error("createUser returned no user");

  const client = anonClient();
  const { error: signErr } = await client.auth.signInWithPassword({ email, password });
  if (signErr) throw signErr;

  return { id: data.user.id, client, email, password };
}

export async function deleteTestUser(id: string): Promise<void> {
  const service = serviceClient();
  await service.auth.admin.deleteUser(id);
}

export async function resetDb(): Promise<void> {
  const service = serviceClient();
  // Truncate fixtures-mutable tables. tracks stays seeded.
  await service.from("match_rounds").delete().gt("round_no", 0);
  await service.from("match_tracks").delete().gt("slot", 0);
  await service.from("matches").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await service.from("match_queue").delete().neq("user_id", "00000000-0000-0000-0000-000000000000");
}

export function liveDbAvailable(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}
