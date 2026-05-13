import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Lobby } from "@/components/lobby/Lobby";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const t = await getTranslations("common");
    return (
      <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-center justify-center gap-8 px-6 text-center">
        <h1 className="text-5xl font-bold tracking-tight">{t("appName")}</h1>
        <p className="text-lg text-(--color-muted-foreground)">{t("tagline")}</p>
        <a
          href="/sign-in"
          className="rounded-md bg-(--color-primary) px-6 py-3 font-semibold text-(--color-primary-foreground) transition hover:opacity-90"
        >
          {t("signIn")}
        </a>
      </main>
    );
  }

  const { data: activeMatch } = await supabase
    .from("matches")
    .select("id, status")
    .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
    .in("status", ["selecting", "ready", "playing"])
    .limit(1)
    .maybeSingle();

  if (activeMatch) {
    if (activeMatch.status === "playing") redirect(`/play/${activeMatch.id}`);
    redirect(`/select/${activeMatch.id}`);
  }

  return <Lobby userId={user.id} />;
}
