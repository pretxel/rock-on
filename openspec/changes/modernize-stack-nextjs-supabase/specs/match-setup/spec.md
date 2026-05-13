## ADDED Requirements

### Requirement: View available tracks for selection
The system SHALL display the full track catalog on the match-setup screen so each player can choose their 3 picks.

#### Scenario: Setup screen loads catalog
- **WHEN** a paired player opens `/select/<matchId>`
- **THEN** the page renders every row in `tracks` with title and author, plus a "Pick" button per row

### Requirement: Pick a track
The system SHALL allow each player to record up to 3 track picks for the current match.

#### Scenario: Successful pick
- **WHEN** a participant in a `selecting`-status match invokes `pickTrack({matchId, trackId})` and has fewer than 3 existing picks for this match
- **THEN** the action inserts `(match_id, picker_id = auth.uid(), track_id, slot = next-available-slot)` into `match_tracks` and returns `{ok: true}`

#### Scenario: Slots fill in order 1,2,3
- **WHEN** a player picks their first/second/third track
- **THEN** the corresponding inserted row's `slot` is 1, then 2, then 3

### Requirement: Three-pick limit per player
The system SHALL prevent any player from recording more than 3 picks per match.

#### Scenario: Attempt 4th pick
- **WHEN** a player who already has 3 `match_tracks` rows for this match invokes `pickTrack` again
- **THEN** the action returns `{ok: false, code: 'TRACKS_EXCEEDED'}` and no row is inserted (UNIQUE on `(match_id, picker_id, slot)` plus the action's count check enforce this)

### Requirement: Remove a pick
The system SHALL allow a player to remove one of their own picks while the match is in `selecting` status.

#### Scenario: Remove own pick
- **WHEN** a player invokes `removePick({matchId, trackId})` for one of their own existing picks while `status = 'selecting'`
- **THEN** the row is deleted and the slots are renumbered so remaining picks occupy slots 1..N contiguously

#### Scenario: Cannot remove after ready
- **WHEN** a player invokes `removePick` after the match has transitioned to `ready` or later
- **THEN** the action returns `{ok: false, code: 'MATCH_LOCKED'}` and the row is unchanged

### Requirement: Cannot pick for opponent
The system SHALL prevent a player from creating or modifying the opponent's picks.

#### Scenario: User A attempts to pick as user B
- **WHEN** user A submits any mutation that would result in a `match_tracks` row with `picker_id != auth.uid()`
- **THEN** the action and RLS both reject the mutation

### Requirement: Opponent picks are hidden until both ready
The system SHALL hide each player's picks from their opponent until both players have made 3 picks.

#### Scenario: One player has 3 picks, other has 1
- **WHEN** the setup screen renders for a player whose opponent has fewer than 3 picks (or whose own picks total fewer than 3)
- **THEN** the player can see only their own `match_tracks` rows; opponent rows are excluded by RLS

#### Scenario: Both players have 3 picks
- **WHEN** both players have 3 `match_tracks` rows and `matches.status` has transitioned to `ready`
- **THEN** both players can read all 6 `match_tracks` rows for the match

### Requirement: Transition to ready
The system SHALL automatically transition the match from `selecting` to `ready` when both players have 3 picks (6 total).

#### Scenario: Sixth pick fires the transition
- **WHEN** a `pickTrack` insert brings the total `match_tracks` for the match to 6
- **THEN** an `AFTER INSERT` trigger updates `matches.status` to `'ready'` and both clients receive the `postgres_changes UPDATE` event

### Requirement: Start the match
The system SHALL allow either player to start the match once `status = 'ready'`, generating round records.

#### Scenario: Start when ready
- **WHEN** either participant invokes `startMatch({matchId})` while `status = 'ready'`
- **THEN** the action transactionally inserts 6 `match_rounds` rows (3 per guesser, each pointing to one of the opponent's `match_tracks`, with `options` = correct title + 2 distractors sampled from `tracks` excluding the correct), sets `matches.status = 'playing'`, and returns `{ok: true}`

#### Scenario: Start before ready
- **WHEN** `startMatch` is invoked while `status != 'ready'`
- **THEN** the action returns `{ok: false, code: 'NOT_READY'}` and nothing is changed

#### Scenario: Concurrent start is idempotent
- **WHEN** both players invoke `startMatch` within the same 100ms window
- **THEN** exactly one transaction inserts the 6 rounds (others see `status = 'playing'` and short-circuit to `{ok: true}`), and no duplicate rounds are created

### Requirement: Leave match
The system SHALL allow either player to abandon a non-finished match.

#### Scenario: Abandon during selecting
- **WHEN** a participant invokes `exitMatch({matchId})` while `status IN ('selecting','ready','playing')`
- **THEN** `matches.status` is set to `'abandoned'`, `finished_at = now()`, and both clients receive the update event
