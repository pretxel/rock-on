import { notFound, redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SelectScreen } from "@/components/select/SelectScreen";

export default async function SelectPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/sign-in?next=/select/${matchId}`);

  const { data: match } = await supabase
    .from("matches")
    .select("id, status, user1_id, user2_id")
    .eq("id", matchId)
    .maybeSingle();
  if (!match) notFound();
  if (![match.user1_id, match.user2_id].includes(user.id)) redirect("/");
  if (match.status === "playing") redirect(`/play/${matchId}`);

  const { data: catalog } = await supabase
    .from("tracks")
    .select("id, title, author")
    .order("title");

  return <SelectScreen matchId={matchId} userId={user.id} catalog={catalog ?? []} />;
}
