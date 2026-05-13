import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestUser, deleteTestUser, liveDbAvailable, resetDb, serviceClient } from "./setup";

const enabled = liveDbAvailable();
const d = enabled ? describe : describe.skip;

d("match_rounds finalize trigger", () => {
  let userA: Awaited<ReturnType<typeof createTestUser>>;
  let userB: Awaited<ReturnType<typeof createTestUser>>;
  let matchId: string;

  beforeAll(async () => {
    await resetDb();
    userA = await createTestUser();
    userB = await createTestUser();

    const service = serviceClient();
    const { data: match } = await service
      .from("matches")
      .insert({ user1_id: userA.id, user2_id: userB.id, status: "playing" })
      .select("id")
      .single();
    if (!match) throw new Error("no match");
    matchId = match.id;

    const { data: tracks } = await service.from("tracks").select("id, title").limit(6);
    if (!tracks || tracks.length < 6) throw new Error("not enough tracks");

    const rounds: Array<{
      match_id: string;
      round_no: number;
      guesser_id: string;
      track_id: string;
      options: string[];
    }> = [];
    for (let i = 0; i < 6; i++) {
      rounds.push({
        match_id: matchId,
        round_no: i + 1,
        guesser_id: i % 2 === 0 ? userA.id : userB.id,
        track_id: tracks[i].id,
        options: [tracks[i].title, "decoy-1", "decoy-2"],
      });
    }
    const { error } = await service.from("match_rounds").insert(rounds);
    if (error) throw error;
  });

  afterAll(async () => {
    if (userA) await deleteTestUser(userA.id);
    if (userB) await deleteTestUser(userB.id);
  });

  it("answering all 6 rounds flips status to finished and computes scores", async () => {
    const service = serviceClient();
    const { data: rounds } = await service
      .from("match_rounds")
      .select("id, guesser_id")
      .eq("match_id", matchId)
      .order("round_no");
    if (!rounds) throw new Error("no rounds");

    // User A is the guesser on rounds 1, 3, 5 (round_no 1, 3, 5) -> set 2 correct
    // User B is the guesser on rounds 2, 4, 6 -> set 1 correct
    let aCorrect = 0;
    let bCorrect = 0;
    for (let i = 0; i < rounds.length; i++) {
      const isA = rounds[i].guesser_id === userA.id;
      const correct = isA ? aCorrect++ < 2 : bCorrect++ < 1;
      await service
        .from("match_rounds")
        .update({
          correct,
          chosen_title: correct ? "stub" : "wrong",
          answered_at: new Date().toISOString(),
        })
        .eq("id", rounds[i].id);
    }

    const { data: match } = await service
      .from("matches")
      .select("status, user1_score, user2_score, finished_at")
      .eq("id", matchId)
      .single();
    expect(match?.status).toBe("finished");
    expect(match?.finished_at).toBeTruthy();
    expect(match?.user1_score).toBe(2);
    expect(match?.user2_score).toBe(1);
  });
});
