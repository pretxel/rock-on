"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { cancelEnqueue, enqueueForMatch } from "@/lib/actions/queue";
import { Button } from "@/components/ui/Button";

type QueueState = "idle" | "waiting";

export function FindMatchButton() {
  const t = useTranslations("lobby");
  const [state, setState] = useState<QueueState>("idle");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const onFind = () => {
    startTransition(async () => {
      const result = await enqueueForMatch();
      if (result.status === "matched" || result.status === "already_in_match") {
        router.push(`/select/${result.matchId}`);
        return;
      }
      if (result.status === "waiting") {
        setState("waiting");
        return;
      }
      // Unauthorized falls back to sign-in.
      router.push("/sign-in");
    });
  };

  const onCancel = () => {
    startTransition(async () => {
      await cancelEnqueue();
      setState("idle");
    });
  };

  if (state === "waiting") {
    return (
      <div className="flex flex-col items-center gap-3">
        <p className="text-(--color-muted-foreground)">{t("searching")}</p>
        <Button variant="secondary" disabled={pending} onClick={onCancel}>
          {t("cancelSearch")}
        </Button>
      </div>
    );
  }

  return (
    <Button size="lg" disabled={pending} onClick={onFind}>
      {t("findMatch")}
    </Button>
  );
}
