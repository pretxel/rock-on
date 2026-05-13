import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestUser, deleteTestUser, liveDbAvailable, resetDb, serviceClient } from "./setup";

const enabled = liveDbAvailable();
const d = enabled ? describe : describe.skip;

d("pair_waiting_users() concurrency", () => {
  const users: Awaited<ReturnType<typeof createTestUser>>[] = [];

  beforeAll(async () => {
    await resetDb();
    for (let i = 0; i < 3; i++) {
      users.push(await createTestUser());
    }
  });

  afterAll(async () => {
    for (const u of users) await deleteTestUser(u.id);
  });

  it("3 concurrent enqueues produce exactly one pair; third remains in queue", async () => {
    const service = serviceClient();

    // All three enqueue at once
    const enqueueResults = await Promise.all(
      users.map((u) => u.client.from("match_queue").insert({ user_id: u.id })),
    );
    for (const r of enqueueResults) expect(r.error).toBeNull();

    // Two concurrent calls to pair_waiting_users — only one should produce a match
    const pairResults = await Promise.all([
      service.rpc("pair_waiting_users"),
      service.rpc("pair_waiting_users"),
    ]);
    const matchIds = pairResults.map((r) => r.data).filter((v) => typeof v === "string");
    expect(matchIds.length).toBe(1);

    // Exactly one match row exists
    const { data: matches } = await service.from("matches").select("id, user1_id, user2_id");
    expect(matches?.length).toBe(1);

    // One user remains in the queue
    const { data: queue } = await service.from("match_queue").select("user_id");
    expect(queue?.length).toBe(1);

    // Two of the three users got paired; the remaining one is still queued.
    const matchedIds = new Set([matches![0].user1_id, matches![0].user2_id]);
    const remaining = queue![0].user_id;
    const allUserIds = users.map((u) => u.id);
    expect(matchedIds.size).toBe(2);
    expect(allUserIds).toContain(remaining);
    expect(matchedIds.has(remaining)).toBe(false);
  });
});
