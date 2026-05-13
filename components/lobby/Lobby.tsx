"use client";

import { useTranslations } from "next-intl";
import { FindMatchButton } from "./FindMatchButton";
import { useLobbyPresence } from "@/lib/realtime/useLobbyPresence";
import { useMatchAnnouncement } from "@/lib/realtime/useMatchAnnouncement";
import { Button } from "@/components/ui/Button";
import { signOutAction } from "@/lib/actions/auth";

export function Lobby({ userId }: { userId: string }) {
  const t = useTranslations("lobby");
  const tCommon = useTranslations("common");
  const onlineCount = useLobbyPresence(userId);
  useMatchAnnouncement(userId);

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-12 px-6 py-12">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">{tCommon("appName")}</h1>
        <form action={signOutAction}>
          <Button variant="ghost" size="sm" type="submit">
            {tCommon("signOut")}
          </Button>
        </form>
      </div>

      <section className="flex flex-1 flex-col items-center justify-center gap-8 text-center">
        <h2 className="text-2xl font-semibold">{t("title")}</h2>
        <p className="text-(--color-muted-foreground)">
          {t("onlineCount", { count: onlineCount })}
        </p>
        <FindMatchButton />
      </section>
    </main>
  );
}
