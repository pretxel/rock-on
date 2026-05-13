import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PlayScreen } from "@/components/play/PlayScreen";

export default async function PlayPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/sign-in?next=/play/${matchId}`);

  const { data: match } = await supabase
    .from("matches")
    .select("id, status, user1_id, user2_id")
    .eq("id", matchId)
    .maybeSingle();
  if (!match) notFound();
  if (![match.user1_id, match.user2_id].includes(user.id)) redirect("/");
  if (match.status === "selecting" || match.status === "ready") redirect(`/select/${matchId}`);

  const { data: tracks } = await supabase.from("tracks").select("id, url");
  const trackUrls = Object.fromEntries((tracks ?? []).map((t) => [t.id, t.url]));

  return <PlayScreen matchId={matchId} userId={user.id} trackUrls={trackUrls} />;
}
