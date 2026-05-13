"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

const ROUND_DURATION_MS = 10_000;
const ROUND_GRACE_MS = 1_000;

const markStartedSchema = z.object({ roundId: z.string().uuid() });
const submitGuessSchema = z.object({
  roundId: z.string().uuid(),
  chosenTitle: z.string().min(1),
});
const timeoutSchema = z.object({ roundId: z.string().uuid() });

export type RoundActionResult =
  | { ok: true; correct?: boolean; timedOut?: boolean }
  | { ok: false; code: string; message?: string };

async function loadRound(matchId: string, roundId: string) {
  const service = createSupabaseServiceClient();
  return service
    .from("match_rounds")
    .select("id, match_id, guesser_id, track_id, options, started_at, answered_at")
    .eq("id", roundId)
    .eq("match_id", matchId)
    .maybeSingle();
}

export async function markRoundStarted(input: { roundId: string }): Promise<RoundActionResult> {
  const parsed = markStartedSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: "VALIDATION" };

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const service = createSupabaseServiceClient();
  const { error } = await service
    .from("match_rounds")
    .update({ started_at: new Date().toISOString() })
    .eq("id", parsed.data.roundId)
    .is("started_at", null);
  if (error) return { ok: false, code: "DB_ERROR", message: error.message };
  return { ok: true };
}

export async function submitGuess(input: {
  matchId: string;
  roundId: string;
  chosenTitle: string;
}): Promise<RoundActionResult> {
  const parsed = submitGuessSchema.safeParse({
    roundId: input.roundId,
    chosenTitle: input.chosenTitle,
  });
  if (!parsed.success) return { ok: false, code: "VALIDATION" };

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const { data: round } = await loadRound(input.matchId, input.roundId);
  if (!round) return { ok: false, code: "NOT_FOUND" };
  if (round.guesser_id !== user.id) return { ok: false, code: "NOT_YOUR_TURN" };
  if (round.answered_at) return { ok: false, code: "ALREADY_ANSWERED" };

  const options = Array.isArray(round.options) ? (round.options as string[]) : [];
  if (!options.includes(parsed.data.chosenTitle)) return { ok: false, code: "INVALID_OPTION" };

  if (round.started_at) {
    const elapsed = Date.now() - new Date(round.started_at).getTime();
    if (elapsed > ROUND_DURATION_MS + ROUND_GRACE_MS) {
      const service = createSupabaseServiceClient();
      await service
        .from("match_rounds")
        .update({ correct: false, chosen_title: null, answered_at: new Date().toISOString() })
        .eq("id", round.id)
        .is("answered_at", null);
      revalidatePath(`/play/${input.matchId}`);
      return { ok: false, code: "TIMEOUT" };
    }
  }

  // Fetch the correct title via the track relation.
  const service = createSupabaseServiceClient();
  const { data: track } = await service
    .from("tracks")
    .select("title")
    .eq("id", round.track_id)
    .maybeSingle();
  const correct = track?.title === parsed.data.chosenTitle;

  const { error: updErr } = await service
    .from("match_rounds")
    .update({
      chosen_title: parsed.data.chosenTitle,
      correct,
      answered_at: new Date().toISOString(),
    })
    .eq("id", round.id)
    .is("answered_at", null);
  if (updErr) return { ok: false, code: "DB_ERROR", message: updErr.message };

  revalidatePath(`/play/${input.matchId}`);
  return { ok: true, correct };
}

export async function timeoutRound(input: {
  matchId: string;
  roundId: string;
}): Promise<RoundActionResult> {
  const parsed = timeoutSchema.safeParse({ roundId: input.roundId });
  if (!parsed.success) return { ok: false, code: "VALIDATION" };

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, code: "UNAUTHORIZED" };

  const { data: round } = await loadRound(input.matchId, input.roundId);
  if (!round) return { ok: false, code: "NOT_FOUND" };
  if (round.answered_at) return { ok: true, timedOut: false };

  if (round.started_at) {
    const elapsed = Date.now() - new Date(round.started_at).getTime();
    if (elapsed < ROUND_DURATION_MS) return { ok: false, code: "NOT_YET_TIMED_OUT" };
  }

  const service = createSupabaseServiceClient();
  await service
    .from("match_rounds")
    .update({ correct: false, chosen_title: null, answered_at: new Date().toISOString() })
    .eq("id", round.id)
    .is("answered_at", null);

  revalidatePath(`/play/${input.matchId}`);
  return { ok: true, timedOut: true };
}
