"use client";

import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";

type Match = Tables<"matches">;
type MatchTrack = Tables<"match_tracks">;
type MatchRound = Tables<"match_rounds">;

export interface MatchState {
  match: Match | null;
  tracks: MatchTrack[];
  rounds: MatchRound[];
}

export function useMatch(matchId: string): MatchState {
  const [state, setState] = useState<MatchState>({ match: null, tracks: [], rounds: [] });

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let cancelled = false;

    async function snapshot() {
      const [matchRes, tracksRes, roundsRes] = await Promise.all([
        supabase.from("matches").select("*").eq("id", matchId).maybeSingle(),
        supabase.from("match_tracks").select("*").eq("match_id", matchId),
        supabase.from("match_rounds").select("*").eq("match_id", matchId).order("round_no"),
      ]);
      if (cancelled) return;
      setState({
        match: matchRes.data ?? null,
        tracks: tracksRes.data ?? [],
        rounds: roundsRes.data ?? [],
      });
    }

    const channel = supabase
      .channel(`match:${matchId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "matches", filter: `id=eq.${matchId}` },
        () => void snapshot(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "match_tracks", filter: `match_id=eq.${matchId}` },
        () => void snapshot(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "match_rounds", filter: `match_id=eq.${matchId}` },
        () => void snapshot(),
      );

    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") void snapshot();
    });

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [matchId]);

  return state;
}
