"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useMatch } from "@/lib/realtime/useMatch";
import { useMatchPresence } from "@/lib/realtime/useMatchPresence";
import { markRoundStarted, timeoutRound } from "@/lib/actions/round";
import { Button } from "@/components/ui/Button";
import { WidgetHost } from "./WidgetHost";
import { OptionList } from "./OptionList";
import { Timer } from "./Timer";
import { Scoreboard } from "./Scoreboard";

type TrackMap = Record<string, string>;

export function PlayScreen({
  matchId,
  userId,
  trackUrls,
}: {
  matchId: string;
  userId: string;
  trackUrls: TrackMap;
}) {
  const t = useTranslations("play");
  const tPresence = useTranslations("presence");
  const tCommon = useTranslations("common");
  const { match, rounds } = useMatch(matchId);
  const opponentOnline = useMatchPresence(matchId, userId);
  const [acknowledged, setAcknowledged] = useState(false);

  const currentRound = useMemo(
    () => rounds.find((r) => !r.answered_at) ?? null,
    [rounds],
  );

  const isMyTurn = currentRound?.guesser_id === userId;
  const myScore = rounds.filter((r) => r.guesser_id === userId && r.correct).length;
  const oppScore = rounds.filter((r) => r.guesser_id !== userId && r.correct).length;

  useEffect(() => {
    if (!currentRound) return;
    if (!isMyTurn) return;
    if (!acknowledged) return;
    if (currentRound.started_at) return;
    void markRoundStarted({ roundId: currentRound.id });
  }, [currentRound, isMyTurn, acknowledged]);

  const onTimeout = () => {
    if (!currentRound) return;
    void timeoutRound({ matchId, roundId: currentRound.id });
  };

  if (match?.status === "finished") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
        <h1 className="text-3xl font-bold">{t("scoreboard")}</h1>
        <Scoreboard you={myScore} opponent={oppScore} />
        <Link href="/">
          <Button>{t("playAgain")}</Button>
        </Link>
      </main>
    );
  }

  if (!currentRound) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6">
        <p className="text-(--color-muted-foreground)">{tCommon("loading")}</p>
      </main>
    );
  }

  const total = rounds.length || 6;
  const currentNo = currentRound.round_no;
  const url = trackUrls[currentRound.track_id];

  if (isMyTurn && !acknowledged) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-6 text-center">
        <p className="text-(--color-muted-foreground)">{t("round", { current: currentNo, total })}</p>
        <h1 className="text-3xl font-bold">{t("yourTurn")}</h1>
        <Button size="lg" onClick={() => setAcknowledged(true)}>
          {t("tap")}
        </Button>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-6 py-10">
      <header className="flex items-center justify-between text-sm">
        <span>{t("round", { current: currentNo, total })}</span>
        <span className="text-(--color-muted-foreground)">
          {opponentOnline ? tPresence("opponentOnline") : tPresence("opponentOffline")}
        </span>
      </header>

      <Scoreboard you={myScore} opponent={oppScore} />

      {isMyTurn ? (
        <>
          {url && (
            <WidgetHost
              key={currentRound.id}
              trackUrl={url}
              active={acknowledged}
            />
          )}
          <Timer startedAt={currentRound.started_at} onExpire={onTimeout} />
          <OptionList
            matchId={matchId}
            roundId={currentRound.id}
            options={(currentRound.options as string[]) ?? []}
            disabled={!currentRound.started_at}
          />
        </>
      ) : (
        <p className="text-center text-(--color-muted-foreground)">{t("opponentTurn")}</p>
      )}
    </main>
  );
}
