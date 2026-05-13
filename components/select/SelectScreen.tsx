"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMatch } from "@/lib/realtime/useMatch";
import { useMatchPresence } from "@/lib/realtime/useMatchPresence";
import { TrackGrid } from "./TrackGrid";
import { MyPicks } from "./MyPicks";
import { ReadyBanner } from "./ReadyBanner";
import { Button } from "@/components/ui/Button";
import { exitMatch } from "@/lib/actions/match";

type Track = { id: string; title: string; author: string };

export function SelectScreen({
  matchId,
  userId,
  catalog,
}: {
  matchId: string;
  userId: string;
  catalog: Track[];
}) {
  const t = useTranslations("select");
  const tPresence = useTranslations("presence");
  const router = useRouter();
  const { match, tracks } = useMatch(matchId);
  const opponentOnline = useMatchPresence(matchId, userId);

  const myPicks = useMemo(() => {
    const byId = new Map(catalog.map((t) => [t.id, t]));
    return tracks
      .filter((p) => p.picker_id === userId)
      .map((p) => {
        const t = byId.get(p.track_id);
        return {
          trackId: p.track_id,
          title: t?.title ?? "",
          author: t?.author ?? "",
          slot: p.slot,
        };
      });
  }, [catalog, tracks, userId]);

  const pickedIds = useMemo(
    () => new Set(myPicks.map((p) => p.trackId)),
    [myPicks],
  );

  const status = match?.status ?? "selecting";
  const canEdit = status === "selecting";

  if (status === "playing") {
    router.push(`/play/${matchId}`);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 px-6 py-10">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
          <p className="text-sm text-(--color-muted-foreground)">{t("subtitle")}</p>
        </div>
        <span className="text-xs text-(--color-muted-foreground)">
          {opponentOnline ? tPresence("opponentOnline") : tPresence("opponentOffline")}
        </span>
      </header>

      <MyPicks matchId={matchId} picks={myPicks} canEdit={canEdit} />

      {status === "ready" && <ReadyBanner matchId={matchId} />}
      {status === "selecting" && myPicks.length === 3 && (
        <p className="rounded-md border border-dashed border-(--color-border) px-3 py-2 text-sm text-(--color-muted-foreground)">
          {t("waitingOpponent")}
        </p>
      )}

      <TrackGrid
        matchId={matchId}
        catalog={catalog}
        pickedIds={pickedIds}
        myPickCount={myPicks.length}
      />

      <div className="flex justify-end">
        <Button
          variant="ghost"
          size="sm"
          onClick={async () => {
            await exitMatch({ matchId });
            router.push("/");
          }}
        >
          {t("exit")}
        </Button>
      </div>
    </main>
  );
}
