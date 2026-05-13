"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export type EnqueueResult =
  | { status: "waiting" }
  | { status: "matched"; matchId: string }
  | { status: "already_in_match"; matchId: string }
  | { status: "unauthorized" }
  | { status: "error"; message: string };

export async function enqueueForMatch(): Promise<EnqueueResult> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "unauthorized" };

  // Already in an active match?
  const { data: existing } = await supabase
    .from("matches")
    .select("id")
    .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
    .in("status", ["selecting", "ready", "playing"])
    .limit(1)
    .maybeSingle();
  if (existing) return { status: "already_in_match", matchId: existing.id };

  const { error: insertError } = await supabase
    .from("match_queue")
    .upsert({ user_id: user.id }, { onConflict: "user_id", ignoreDuplicates: true });
  if (insertError) return { status: "error", message: insertError.message };

  const { data: matchId, error: rpcError } = await supabase.rpc("pair_waiting_users");
  if (rpcError) return { status: "error", message: rpcError.message };

  if (typeof matchId === "string") {
    return { status: "matched", matchId };
  }

  // Pair may have happened in a concurrent call — check if we already have an active match.
  const { data: justMatched } = await supabase
    .from("matches")
    .select("id")
    .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
    .in("status", ["selecting", "ready", "playing"])
    .limit(1)
    .maybeSingle();
  if (justMatched) return { status: "matched", matchId: justMatched.id };

  return { status: "waiting" };
}

export async function cancelEnqueue(): Promise<{ status: "cancelled" | "not_queued" | "unauthorized" }> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "unauthorized" };

  const { error } = await supabase.from("match_queue").delete().eq("user_id", user.id);
  if (error) return { status: "not_queued" };
  return { status: "cancelled" };
}
