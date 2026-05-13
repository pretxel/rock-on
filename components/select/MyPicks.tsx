"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { removePick } from "@/lib/actions/match";
import { Button } from "@/components/ui/Button";

type Pick = { trackId: string; title: string; author: string; slot: number };

export function MyPicks({
  matchId,
  picks,
  canEdit,
}: {
  matchId: string;
  picks: Pick[];
  canEdit: boolean;
}) {
  const t = useTranslations("select");
  const [pending, startTransition] = useTransition();
  const sorted = [...picks].sort((a, b) => a.slot - b.slot);
  const slots = [0, 1, 2];

  const onRemove = (trackId: string) => {
    startTransition(async () => {
      await removePick({ matchId, trackId });
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-(--color-muted-foreground)">{t("myPicks")}</h3>
      <ul className="flex flex-col gap-2">
        {slots.map((i) => {
          const pick = sorted[i];
          if (!pick) {
            return (
              <li
                key={i}
                className="flex items-center justify-between rounded-md border border-dashed border-(--color-border) px-3 py-2 text-(--color-muted-foreground)"
              >
                <span>—</span>
                <span className="text-sm">{i + 1}/3</span>
              </li>
            );
          }
          return (
            <li
              key={pick.trackId}
              className="flex items-center justify-between gap-3 rounded-md border border-(--color-border) bg-(--color-card) px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{pick.title}</p>
                <p className="truncate text-sm text-(--color-muted-foreground)">{pick.author}</p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                disabled={pending || !canEdit}
                onClick={() => onRemove(pick.trackId)}
              >
                {t("remove")}
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
