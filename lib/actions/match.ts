"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const matchIdSchema = z.object({ matchId: z.string().uuid() });
const pickSchema = z.object({ matchId: z.string().uuid(), trackId: z.string().uuid() });

export type MatchActionResult =
  | { ok: true }
  | { ok: false; code: string; message?: string };

async function authedClient() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function pickTrack(input: { matchId: string; trackId: string }): Promise<MatchActionResult> {
  const parsed = pickSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION" };
  const { matchId, trackId } = parsed.data;

  const { supabase, user } = await authedClient();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const { data: match, error: matchErr } = await supabase
    .from("matches")
    .select("id, status, user1_id, user2_id")
    .eq("id", matchId)
    .maybeSingle();
  if (matchErr || !match) return { ok: false, code: "NOT_FOUND" };
  if (![match.user1_id, match.user2_id].includes(user.id))
    return { ok: false, code: "NOT_PARTICIPANT" };
  if (match.status !== "selecting") return { ok: false, code: "MATCH_LOCKED" };

  const { count, error: countErr } = await supabase
    .from("match_tracks")
    .select("id", { count: "exact", head: true })
    .eq("match_id", matchId)
    .eq("picker_id", user.id);
  if (countErr) return { ok: false, code: "DB_ERROR", message: countErr.message };
  if ((count ?? 0) >= 3) return { ok: false, code: "TRACKS_EXCEEDED" };

  const nextSlot = (count ?? 0) + 1;
  const { error: insertErr } = await supabase.from("match_tracks").insert({
    match_id: matchId,
    picker_id: user.id,
    track_id: trackId,
    slot: nextSlot,
  });
  if (insertErr) {
    if (insertErr.code === "23505") return { ok: false, code: "TRACKS_EXCEEDED" };
    return { ok: false, code: "DB_ERROR", message: insertErr.message };
  }

  revalidatePath(`/select/${matchId}`);
  return { ok: true };
}

export async function removePick(input: { matchId: string; trackId: string }): Promise<MatchActionResult> {
  const parsed = pickSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION" };
  const { matchId, trackId } = parsed.data;

  const { supabase, user } = await authedClient();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const { data: match } = await supabase
    .from("matches")
    .select("status")
    .eq("id", matchId)
    .maybeSingle();
  if (!match) return { ok: false, code: "NOT_FOUND" };
  if (match.status !== "selecting") return { ok: false, code: "MATCH_LOCKED" };

  const { error: delErr } = await supabase
    .from("match_tracks")
    .delete()
    .eq("match_id", matchId)
    .eq("picker_id", user.id)
    .eq("track_id", trackId);
  if (delErr) return { ok: false, code: "DB_ERROR", message: delErr.message };

  // Renumber slots so survivors occupy 1..N contiguously.
  const service = createSupabaseServiceClient();
  const { data: remaining } = await service
    .from("match_tracks")
    .select("id, created_at")
    .eq("match_id", matchId)
    .eq("picker_id", user.id)
    .order("created_at", { ascending: true });
  if (remaining) {
    let slot = 1;
    for (const row of remaining) {
      await service.from("match_tracks").update({ slot }).eq("id", row.id);
      slot += 1;
    }
  }

  revalidatePath(`/select/${matchId}`);
  return { ok: true };
}

export async function startMatch(input: { matchId: string }): Promise<MatchActionResult> {
  const parsed = matchIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION" };
  const { matchId } = parsed.data;

  const { user } = await authedClient();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const service = createSupabaseServiceClient();

  const { data: match, error: matchErr } = await service
    .from("matches")
    .select("id, status, user1_id, user2_id")
    .eq("id", matchId)
    .maybeSingle();
  if (matchErr || !match) return { ok: false, code: "NOT_FOUND" };
  if (![match.user1_id, match.user2_id].includes(user.id))
    return { ok: false, code: "NOT_PARTICIPANT" };
  if (match.status === "playing") return { ok: true };
  if (match.status !== "ready") return { ok: false, code: "NOT_READY" };

  const { data: picks } = await service
    .from("match_tracks")
    .select("picker_id, slot, track_id, tracks(title)")
    .eq("match_id", matchId);
  if (!picks || picks.length !== 6) return { ok: false, code: "MISSING_PICKS" };

  const { data: catalog } = await service.from("tracks").select("id, title");
  if (!catalog) return { ok: false, code: "DB_ERROR" };

  // Build 6 rounds: alternate user1-guesses-user2-pick / user2-guesses-user1-pick by slot
  const picksByOwner: Record<string, { trackId: string; title: string; slot: number }[]> = {};
  for (const p of picks) {
    const row = p as {
      picker_id: string;
      slot: number;
      track_id: string;
      tracks: { title: string } | null;
    };
    const list = picksByOwner[row.picker_id] ?? (picksByOwner[row.picker_id] = []);
    list.push({ trackId: row.track_id, title: row.tracks?.title ?? "", slot: row.slot });
  }
  for (const k of Object.keys(picksByOwner)) picksByOwner[k].sort((a, b) => a.slot - b.slot);

  const u1 = match.user1_id;
  const u2 = match.user2_id;

  const rounds: Array<{
    match_id: string;
    round_no: number;
    guesser_id: string;
    track_id: string;
    options: string[];
  }> = [];

  for (let i = 0; i < 3; i++) {
    // user1 guesses user2's pick i
    const u2Pick = picksByOwner[u2][i];
    rounds.push({
      match_id: matchId,
      round_no: rounds.length + 1,
      guesser_id: u1,
      track_id: u2Pick.trackId,
      options: sampleOptions(catalog, u2Pick.title),
    });
    // user2 guesses user1's pick i
    const u1Pick = picksByOwner[u1][i];
    rounds.push({
      match_id: matchId,
      round_no: rounds.length + 1,
      guesser_id: u2,
      track_id: u1Pick.trackId,
      options: sampleOptions(catalog, u1Pick.title),
    });
  }

  const { error: insertErr } = await service.from("match_rounds").insert(rounds);
  if (insertErr) {
    if (insertErr.code === "23505") return { ok: true }; // already started concurrently
    return { ok: false, code: "DB_ERROR", message: insertErr.message };
  }

  const { error: statusErr } = await service
    .from("matches")
    .update({ status: "playing" })
    .eq("id", matchId)
    .eq("status", "ready");
  if (statusErr) return { ok: false, code: "DB_ERROR", message: statusErr.message };

  revalidatePath(`/select/${matchId}`);
  revalidatePath(`/play/${matchId}`);
  return { ok: true };
}

export async function exitMatch(input: { matchId: string }): Promise<MatchActionResult> {
  const parsed = matchIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION" };
  const { matchId } = parsed.data;

  const { user } = await authedClient();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const service = createSupabaseServiceClient();
  const { data: match } = await service
    .from("matches")
    .select("user1_id, user2_id, status")
    .eq("id", matchId)
    .maybeSingle();
  if (!match) return { ok: false, code: "NOT_FOUND" };
  if (![match.user1_id, match.user2_id].includes(user.id))
    return { ok: false, code: "NOT_PARTICIPANT" };
  if (match.status === "finished" || match.status === "abandoned") return { ok: true };

  await service
    .from("matches")
    .update({ status: "abandoned", finished_at: new Date().toISOString() })
    .eq("id", matchId);

  revalidatePath("/");
  return { ok: true };
}

function sampleOptions(catalog: { id: string; title: string }[], correct: string): string[] {
  const distractors = catalog
    .map((t) => t.title)
    .filter((title) => title !== correct);
  shuffle(distractors);
  const two = distractors.slice(0, 2);
  const all = [correct, ...two];
  shuffle(all);
  return all;
}

function shuffle<T>(arr: T[]) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}
