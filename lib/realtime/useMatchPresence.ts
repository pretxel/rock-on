"use client";

import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function useMatchPresence(matchId: string, userId: string): boolean {
  const [opponentOnline, setOpponentOnline] = useState(false);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const channel = supabase.channel(`match:${matchId}:presence`, {
      config: { presence: { key: userId } },
    });

    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState() as Record<string, unknown>;
      const peers = Object.keys(state).filter((k) => k !== userId);
      setOpponentOnline(peers.length > 0);
    });

    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track({ user_id: userId, joined_at: new Date().toISOString() });
      }
    });

    return () => {
      void channel.untrack();
      void supabase.removeChannel(channel);
    };
  }, [matchId, userId]);

  return opponentOnline;
}
