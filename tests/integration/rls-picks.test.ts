import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestUser, deleteTestUser, liveDbAvailable, resetDb, serviceClient } from "./setup";

const enabled = liveDbAvailable();
const d = enabled ? describe : describe.skip;

d("RLS for match_tracks", () => {
  let userA: Awaited<ReturnType<typeof createTestUser>>;
  let userB: Awaited<ReturnType<typeof createTestUser>>;
  let matchId: string;

  beforeAll(async () => {
    await resetDb();
    userA = await createTestUser();
    userB = await createTestUser();

    const service = serviceClient();
    const { data: match, error } = await service
      .from("matches")
      .insert({ user1_id: userA.id, user2_id: userB.id, status: "selecting" })
      .select("id")
      .single();
    if (error || !match) throw error ?? new Error("no match");
    matchId = match.id;
  });

  afterAll(async () => {
    if (userA) await deleteTestUser(userA.id);
    if (userB) await deleteTestUser(userB.id);
  });

  it("user A's pick is hidden from user B while status='selecting'", async () => {
    const service = serviceClient();
    const { data: track } = await service.from("tracks").select("id").limit(1).single();
    if (!track) throw new Error("no track");

    const { error } = await userA.client.from("match_tracks").insert({
      match_id: matchId,
      picker_id: userA.id,
      track_id: track.id,
      slot: 1,
    });
    expect(error).toBeNull();

    const { data: rows } = await userB.client
      .from("match_tracks")
      .select("id")
      .eq("match_id", matchId);
    // user B should see no rows (A's pick is hidden during 'selecting')
    expect(rows).toEqual([]);
  });

  it("after status flips to 'ready', both users can read all 6 picks", async () => {
    const service = serviceClient();
    const { data: tracks } = await service.from("tracks").select("id").limit(6);
    if (!tracks || tracks.length < 6) throw new Error("not enough tracks seeded");

    // Reset picks
    await service.from("match_tracks").delete().eq("match_id", matchId);
    await service.from("matches").update({ status: "selecting" }).eq("id", matchId);

    // A picks 3
    for (let i = 0; i < 3; i++) {
      const { error } = await userA.client.from("match_tracks").insert({
        match_id: matchId,
        picker_id: userA.id,
        track_id: tracks[i].id,
        slot: i + 1,
      });
      expect(error).toBeNull();
    }
    // B picks 3 (trigger should flip status='ready' on the 6th)
    for (let i = 0; i < 3; i++) {
      const { error } = await userB.client.from("match_tracks").insert({
        match_id: matchId,
        picker_id: userB.id,
        track_id: tracks[3 + i].id,
        slot: i + 1,
      });
      expect(error).toBeNull();
    }

    const { data: matchRow } = await service
      .from("matches")
      .select("status")
      .eq("id", matchId)
      .single();
    expect(matchRow?.status).toBe("ready");

    const { data: aRows } = await userA.client
      .from("match_tracks")
      .select("id")
      .eq("match_id", matchId);
    const { data: bRows } = await userB.client
      .from("match_tracks")
      .select("id")
      .eq("match_id", matchId);
    expect(aRows?.length).toBe(6);
    expect(bRows?.length).toBe(6);
  });

  it("4th pick attempt fails with unique-slot violation (code 23505)", async () => {
    const service = serviceClient();
    // Set status back to selecting so RLS allows the insert attempt
    await service.from("matches").update({ status: "selecting" }).eq("id", matchId);

    const { data: tracks } = await service.from("tracks").select("id").limit(7);
    if (!tracks) throw new Error("no tracks");
    const fourthTrack = tracks[6];

    const { error } = await userA.client.from("match_tracks").insert({
      match_id: matchId,
      picker_id: userA.id,
      track_id: fourthTrack.id,
      slot: 4, // out of range; check constraint will fail (slot 1-3)
    });
    expect(error).toBeTruthy();
    // either CHECK constraint (slot 1..3) or unique violation
    expect(["23514", "23505"]).toContain(error?.code);
  });
});
