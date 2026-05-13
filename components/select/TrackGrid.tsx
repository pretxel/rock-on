"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { pickTrack } from "@/lib/actions/match";
import { Button } from "@/components/ui/Button";

type TrackRow = { id: string; title: string; author: string };

export function TrackGrid({
  matchId,
  catalog,
  pickedIds,
  myPickCount,
}: {
  matchId: string;
  catalog: TrackRow[];
  pickedIds: Set<string>;
  myPickCount: number;
}) {
  const t = useTranslations("select");
  const [pending, startTransition] = useTransition();
  const atLimit = myPickCount >= 3;

  const onPick = (trackId: string) => {
    startTransition(async () => {
      await pickTrack({ matchId, trackId });
    });
  };

  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {catalog.map((track) => {
        const picked = pickedIds.has(track.id);
        return (
          <li
            key={track.id}
            className="flex items-center justify-between gap-3 rounded-md border border-(--color-border) bg-(--color-card) px-3 py-2"
          >
            <div className="min-w-0">
              <p className="truncate font-medium">{track.title}</p>
              <p className="truncate text-sm text-(--color-muted-foreground)">
                {track.author}
              </p>
            </div>
            <Button
              size="sm"
              variant={picked ? "secondary" : "primary"}
              disabled={pending || picked || (atLimit && !picked)}
              onClick={() => onPick(track.id)}
            >
              {picked ? "✓" : t("pick")}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
