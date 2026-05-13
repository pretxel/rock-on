"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function useMatchAnnouncement(userId: string) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`match-announce:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "matches",
          filter: `user1_id=eq.${userId}`,
        },
        (payload) => {
          const id = (payload.new as { id?: string } | null)?.id;
          if (id) router.push(`/select/${id}`);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "matches",
          filter: `user2_id=eq.${userId}`,
        },
        (payload) => {
          const id = (payload.new as { id?: string } | null)?.id;
          if (id) router.push(`/select/${id}`);
        },
      );

    channel.subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [router, userId]);
}
