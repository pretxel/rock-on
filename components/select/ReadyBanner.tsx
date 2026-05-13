"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { startMatch } from "@/lib/actions/match";
import { Button } from "@/components/ui/Button";

export function ReadyBanner({ matchId }: { matchId: string }) {
  const t = useTranslations("select");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const onStart = () => {
    startTransition(async () => {
      const result = await startMatch({ matchId });
      if (result.ok) router.push(`/play/${matchId}`);
    });
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-(--color-primary) bg-(--color-primary)/10 px-4 py-3">
      <p className="font-medium">{t("bothReady")}</p>
      <Button disabled={pending} onClick={onStart}>
        {t("start")}
      </Button>
    </div>
  );
}
