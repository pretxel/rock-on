"use client";

import { useEffect, useRef } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";

export interface BroadcastHandle {
  send(event: string, payload: Record<string, unknown>): void;
}

export function useMatchBroadcast(
  matchId: string,
  handlers: Record<string, (payload: Record<string, unknown>) => void> = {},
): BroadcastHandle {
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const channel = supabase.channel(`match:${matchId}:bcast`, {
      config: { broadcast: { self: false, ack: false } },
    });

    for (const [event, handler] of Object.entries(handlers)) {
      channel.on("broadcast", { event }, ({ payload }) => handler(payload));
    }

    channel.subscribe();
    channelRef.current = channel;

    return () => {
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId]);

  return {
    send(event, payload) {
      channelRef.current?.send({ type: "broadcast", event, payload });
    },
  };
}
