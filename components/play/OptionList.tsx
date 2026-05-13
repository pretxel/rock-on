"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { submitGuess } from "@/lib/actions/round";

export function OptionList({
  matchId,
  roundId,
  options,
  disabled,
  onResult,
}: {
  matchId: string;
  roundId: string;
  options: string[];
  disabled: boolean;
  onResult?: (correct: boolean) => void;
}) {
  const t = useTranslations("play");
  const [pending, startTransition] = useTransition();

  const onClick = (chosen: string) => {
    startTransition(async () => {
      const result = await submitGuess({ matchId, roundId, chosenTitle: chosen });
      if (result.ok) onResult?.(!!result.correct);
    });
  };

  return (
    <div className="grid gap-2">
      {options.map((opt) => (
        <Button
          key={opt}
          variant="secondary"
          size="lg"
          disabled={pending || disabled}
          onClick={() => onClick(opt)}
        >
          {opt}
        </Button>
      ))}
      <span className="sr-only">{t("submit")}</span>
    </div>
  );
}
