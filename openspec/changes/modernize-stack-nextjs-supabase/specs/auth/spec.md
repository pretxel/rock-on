## ADDED Requirements

### Requirement: Email/password sign-up
The system SHALL allow a visitor to create an account using an email address and a password.

#### Scenario: Successful sign-up
- **WHEN** a visitor submits a valid email and a password of at least 8 characters
- **THEN** the system creates an `auth.users` row, creates a corresponding `profiles` row with a default `display_name` derived from the email local-part, sends a verification email if email confirmation is enabled, and signs the user in by setting the session cookies

#### Scenario: Duplicate email
- **WHEN** a visitor submits an email that already has an account
- **THEN** the system rejects the sign-up with a user-facing message that does not confirm whether the email is registered, returning HTTP 400 from the Server Action

#### Scenario: Weak password
- **WHEN** a visitor submits a password shorter than 8 characters
- **THEN** the system rejects the form with a validation error before calling Supabase

### Requirement: Email/password sign-in
The system SHALL allow a user with an existing account to sign in using their email and password.

#### Scenario: Successful sign-in
- **WHEN** a user submits valid credentials
- **THEN** the system sets the session cookies via `@supabase/ssr` and redirects to `/` (lobby)

#### Scenario: Invalid credentials
- **WHEN** a user submits an email/password that does not match
- **THEN** the system shows a generic "invalid credentials" error without revealing which field was wrong

### Requirement: Magic-link sign-in
The system SHALL allow a user to request a magic link sent to their email as an alternative to password sign-in.

#### Scenario: Magic-link request
- **WHEN** a user submits their email on the "send magic link" form
- **THEN** the system calls `supabase.auth.signInWithOtp({email, options: {emailRedirectTo: SITE_URL/auth/callback}})` and shows a "check your inbox" confirmation regardless of whether the email is registered

#### Scenario: Magic-link callback
- **WHEN** the user clicks the link in their email and lands on `/auth/callback?code=...`
- **THEN** the route handler exchanges the code for a session, sets cookies, and redirects to `/`

### Requirement: Password reset
The system SHALL allow a user to reset their password via an emailed reset link.

#### Scenario: Request reset
- **WHEN** a user submits their email on the reset-password request form
- **THEN** the system calls `supabase.auth.resetPasswordForEmail` and shows a generic confirmation

#### Scenario: Complete reset
- **WHEN** the user opens the emailed reset link and submits a new valid password
- **THEN** the system updates the password and signs them in

### Requirement: Sign-out
The system SHALL allow an authenticated user to sign out, clearing their session.

#### Scenario: Sign out
- **WHEN** a signed-in user invokes the sign-out action
- **THEN** the system calls `supabase.auth.signOut`, removes the auth cookies, and redirects to `/sign-in`

### Requirement: Server-side session validation
All Server Components, Route Handlers, and Server Actions that depend on the user identity SHALL validate the session via `supabase.auth.getUser()` (which round-trips to the auth server) and SHALL NOT trust `getSession()` for authorization decisions.

#### Scenario: Server Component on an authenticated route
- **WHEN** a request hits an authenticated route's Server Component
- **THEN** the component calls `getUser()`; if it returns `{data: {user: null}}` the response redirects to `/sign-in`

#### Scenario: Server Action authorization
- **WHEN** a Server Action that mutates user-scoped data executes
- **THEN** the action calls `getUser()` first and throws/returns an unauthorized error if no user is found

### Requirement: Authenticated route protection
The system SHALL deny unauthenticated access to lobby, match-setup, and play routes.

#### Scenario: Unauthenticated visitor accesses /
- **WHEN** a user with no session opens `/`
- **THEN** the system shows the public landing variant with a "sign in to play" call-to-action and does not call any authenticated query

#### Scenario: Unauthenticated visitor accesses /select/:id or /play/:id
- **WHEN** a user with no session opens `/select/:id` or `/play/:id`
- **THEN** the system redirects to `/sign-in?next=<original-path>`
