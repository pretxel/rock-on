"use client";

import { useTranslations } from "next-intl";

export function Scoreboard({
  you,
  opponent,
}: {
  you: number;
  opponent: number;
}) {
  const t = useTranslations("play");
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-md border border-(--color-border) bg-(--color-card) p-4 text-center">
        <p className="text-xs uppercase tracking-wider text-(--color-muted-foreground)">
          {t("you")}
        </p>
        <p className="text-3xl font-bold">{you}</p>
      </div>
      <div className="rounded-md border border-(--color-border) bg-(--color-card) p-4 text-center">
        <p className="text-xs uppercase tracking-wider text-(--color-muted-foreground)">
          {t("opponent")}
        </p>
        <p className="text-3xl font-bold">{opponent}</p>
      </div>
    </div>
  );
}
