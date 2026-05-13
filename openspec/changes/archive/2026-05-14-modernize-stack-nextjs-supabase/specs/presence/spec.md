## ADDED Requirements

### Requirement: Global online count
The system SHALL display the number of currently-online authenticated users on the lobby page.

#### Scenario: Lobby opens
- **WHEN** an authenticated user opens `/`
- **THEN** the client joins the `lobby:presence` Realtime channel, tracks itself with `{user_id}`, and the displayed online count equals `presenceState().size`

#### Scenario: Counts converge across clients
- **WHEN** N distinct authenticated tabs are connected to `lobby:presence`
- **THEN** all of them display the same count of N (within 1 second of any join/leave)

### Requirement: Self is included in the count
The system SHALL include the local client in the online count.

#### Scenario: Single user
- **WHEN** only one user is online
- **THEN** the displayed count is 1

### Requirement: Disconnect grace period
The system SHALL remove a user from the count within 30 seconds of disconnection.

#### Scenario: Tab close
- **WHEN** a tab closes
- **THEN** within 30 seconds remaining clients see the count decrease by 1

### Requirement: Unauthenticated visitors are not counted
The system SHALL only count authenticated users in the lobby presence count.

#### Scenario: Anonymous visitor
- **WHEN** an anonymous visitor opens `/`
- **THEN** the client does NOT join `lobby:presence` and does not affect the count
