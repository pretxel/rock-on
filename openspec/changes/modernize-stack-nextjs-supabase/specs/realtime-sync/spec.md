## ADDED Requirements

### Requirement: Subscribe to match state via postgres_changes
The system SHALL push authoritative match-state changes to both participating clients using Supabase Realtime postgres_changes subscriptions.

#### Scenario: Subscribe on entering match-setup
- **WHEN** a participant opens `/select/<matchId>` or `/play/<matchId>`
- **THEN** the client subscribes to a channel `match:<matchId>` listening to `INSERT,UPDATE,DELETE` on `matches`, `match_tracks`, and `match_rounds` filtered by `match_id=eq.<matchId>`

#### Scenario: Unsubscribe on leave
- **WHEN** the participant navigates away
- **THEN** the client unsubscribes from the channel and removes its hook subscription

### Requirement: Initial snapshot on subscribe
The system SHALL ensure clients fetch a current snapshot at subscribe time so they don't miss events that happened before the subscription was established.

#### Scenario: Subscribe-then-select pattern
- **WHEN** a client subscribes to a match channel
- **THEN** the client immediately performs a `select * from matches/match_tracks/match_rounds where match_id=...` query after subscribe-acknowledgement, and merges the snapshot into local state

### Requirement: State updates apply without reload
The system SHALL apply all `INSERT`, `UPDATE`, and `DELETE` events on subscribed tables to local state automatically.

#### Scenario: Opponent picks a track
- **WHEN** the opponent invokes `pickTrack` and `matches.status` later transitions to `ready`
- **THEN** both clients' UIs reflect the new pick and the new status without page reload

#### Scenario: Guess is submitted
- **WHEN** the current round's `correct`, `chosen_title`, and `answered_at` are written
- **THEN** both clients' UIs update within 1 second of the database write under normal network conditions

### Requirement: Broadcast channel for ephemeral events
The system SHALL provide a Supabase Broadcast channel per match for ephemeral high-frequency events not persisted in the database.

#### Scenario: Round timer ticks
- **WHEN** the guesser's local round timer ticks each second
- **THEN** the guesser's client may broadcast `{event: 'tick', remaining: number}` on `match:<matchId>:bcast` so the opponent's UI shows the same countdown; missed ticks do not affect correctness

#### Scenario: Buzz/typing indicator (optional UX)
- **WHEN** the guesser hovers over an option
- **THEN** the client may broadcast a low-priority `{event: 'hover', option: string}` event; this is purely cosmetic

### Requirement: Match presence channel
The system SHALL track per-match presence so each player can see whether their opponent's tab is currently open.

#### Scenario: Opponent connects
- **WHEN** a participant opens `/select/<matchId>` or `/play/<matchId>`
- **THEN** the client tracks itself on `match:<matchId>:presence` with `{user_id, joined_at}` and the other client renders an "opponent online" indicator

#### Scenario: Opponent disconnects
- **WHEN** a participant closes the tab or loses connection for more than 30 seconds
- **THEN** the other client renders "opponent offline" and the indicator turns gray

### Requirement: RLS-aware realtime
The system SHALL ensure Realtime events respect RLS so a non-participant never receives events for a match they don't belong to.

#### Scenario: Third party subscribes
- **WHEN** an authenticated non-participant attempts to subscribe to `match:<matchId>` postgres_changes
- **THEN** they receive no events because RLS on the source tables filters out non-participant rows

### Requirement: Robust reconnection
The system SHALL recover state when a Realtime connection drops and reconnects.

#### Scenario: Network drop
- **WHEN** the WebSocket disconnects (e.g., laptop sleep) and reconnects within 60 seconds
- **THEN** the client re-fetches a snapshot for the current match and resumes receiving live events

#### Scenario: Long drop while a round is timing out
- **WHEN** a client is disconnected during a round and reconnects after the 10-second deadline
- **THEN** the client fetches the latest snapshot, sees the round was timed out server-side (`correct = false`, `answered_at` set), and renders the next round
