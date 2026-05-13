## ADDED Requirements

### Requirement: Seeded track catalog
The system SHALL provide a read-only catalog of SoundCloud tracks, each with `title`, `author`, and `url`, seeded into Postgres via a migration.

#### Scenario: Migration seeds tracks
- **WHEN** the `0002_seed_tracks.sql` migration runs on an empty database
- **THEN** the `tracks` table contains every entry from the legacy `imports/api/tracks/fixtures.js` list, preserving title, author, and url

#### Scenario: Idempotent seed
- **WHEN** the seed migration runs against a database that already contains those rows (matched by `url`)
- **THEN** no duplicate rows are inserted and the migration succeeds

### Requirement: Public read access for tracks
The system SHALL allow any authenticated user to read every row of `tracks`.

#### Scenario: Authenticated client reads catalog
- **WHEN** a signed-in client calls `supabase.from('tracks').select('*')`
- **THEN** the call returns all track rows with no RLS denial

#### Scenario: Anonymous client reads catalog
- **WHEN** an unauthenticated client calls `supabase.from('tracks').select('*')`
- **THEN** the call returns zero rows (RLS denies the anon role)

### Requirement: Client-side write protection
The system SHALL prevent any non-service-role write to `tracks`.

#### Scenario: Authenticated user attempts insert
- **WHEN** a signed-in client calls `supabase.from('tracks').insert(...)`
- **THEN** the request is rejected by RLS and no row is created

### Requirement: Track URL validity
The system SHALL store SoundCloud track URLs that are loadable by the SoundCloud Widget.

#### Scenario: All seeded URLs load in widget
- **WHEN** a Playwright E2E test mounts the SoundCloud Widget for each seeded track URL
- **THEN** the widget reaches a `ready` state for every row within 5 seconds
