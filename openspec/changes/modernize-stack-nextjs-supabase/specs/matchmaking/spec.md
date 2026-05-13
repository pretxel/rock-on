## ADDED Requirements

### Requirement: Enqueue for matchmaking
The system SHALL allow an authenticated user to enqueue themselves to be paired with another waiting user.

#### Scenario: First user enqueues
- **WHEN** an authenticated user invokes the `enqueueForMatch` Server Action and `match_queue` is empty
- **THEN** the action inserts `(user_id, enqueued_at = now())` into `match_queue`, calls `pair_waiting_users()` which finds no pair, and returns `{status: 'waiting'}`

#### Scenario: Second user enqueues and triggers pairing
- **WHEN** a second authenticated user invokes `enqueueForMatch` while another user is already waiting
- **THEN** `pair_waiting_users()` locks both rows with `FOR UPDATE SKIP LOCKED`, inserts a new `matches` row with `user1_id` = oldest waiter, `user2_id` = newest waiter, `status = 'selecting'`, deletes both rows from `match_queue`, and the action returns `{status: 'matched', matchId}`

#### Scenario: Re-enqueue while already queued is idempotent
- **WHEN** a user who already has a row in `match_queue` calls `enqueueForMatch` again
- **THEN** the action does not insert a duplicate (UNIQUE on `user_id` enforces this) and returns `{status: 'waiting'}`

#### Scenario: User in an active match cannot enqueue
- **WHEN** a user who is `user1_id` or `user2_id` on a `matches` row with `status IN ('selecting','ready','playing')` calls `enqueueForMatch`
- **THEN** the action returns `{status: 'already_in_match', matchId}` and does not modify `match_queue`

### Requirement: Cancel matchmaking
The system SHALL allow an enqueued user to leave the queue.

#### Scenario: Cancel while waiting
- **WHEN** a user with a row in `match_queue` invokes `cancelEnqueue`
- **THEN** the row is deleted and the action returns `{status: 'cancelled'}`

#### Scenario: Cancel when not queued is a no-op
- **WHEN** a user without a row in `match_queue` invokes `cancelEnqueue`
- **THEN** the action returns `{status: 'not_queued'}` without error

### Requirement: Concurrent pairing safety
The system SHALL guarantee that no user is paired into two simultaneous matches.

#### Scenario: Three users enqueue concurrently
- **WHEN** users A, B, C all call `enqueueForMatch` within the same 100ms window
- **THEN** exactly one pair `{A,B}` (the two oldest) is paired into one match, C remains in the queue, and no user appears on two `matches` rows

#### Scenario: Same user enqueues from two tabs
- **WHEN** the same user invokes `enqueueForMatch` from two tabs simultaneously
- **THEN** only one `match_queue` row exists for that user (UNIQUE constraint) and no self-match is created

### Requirement: Pairing backstop
The system SHALL run a periodic safety-net pairing job in addition to the synchronous pairing inside `enqueueForMatch`.

#### Scenario: Cron pairs orphaned queue entries
- **WHEN** the `pg_cron` job runs every 10 seconds (or, on tiers without `pg_cron`, this requirement is waived)
- **THEN** it calls `pair_waiting_users()` and pairs any two oldest waiters that synchronous calls missed

### Requirement: Match-found notification
The system SHALL deliver a real-time event to both paired users so their UIs can navigate to the match-setup screen.

#### Scenario: Both players receive the new match
- **WHEN** `pair_waiting_users()` inserts a `matches` row
- **THEN** both players' clients receive a `postgres_changes INSERT` event on `matches` filtered by participation, and their UI navigates to `/select/<matchId>` without manual refresh

### Requirement: Online lobby count
The system SHALL display a live count of currently-online authenticated users on the lobby page.

#### Scenario: User opens the lobby
- **WHEN** a signed-in user opens `/`
- **THEN** the client joins the `lobby:presence` Realtime channel and the displayed count equals the number of presence states currently tracked

#### Scenario: User closes the lobby
- **WHEN** a user navigates away or closes the tab
- **THEN** within 30 seconds the count on remaining clients decreases by 1
