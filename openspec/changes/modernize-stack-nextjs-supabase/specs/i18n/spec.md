## ADDED Requirements

### Requirement: Externalized strings
The system SHALL store every user-facing string in a translation file rather than inline in components.

#### Scenario: Component reads string
- **WHEN** any component renders user-facing text
- **THEN** the text is resolved via `next-intl`'s `useTranslations` or `getTranslations` rather than appearing as a string literal in JSX

### Requirement: English bundle at launch
The system SHALL ship `messages/en.json` containing all keys used by the app.

#### Scenario: Build-time check
- **WHEN** the build runs
- **THEN** the lint step fails if any `useTranslations` key has no corresponding entry in `messages/en.json`

### Requirement: Provider wiring
The system SHALL configure `next-intl` at the root layout so translations are available in both Server and Client Components.

#### Scenario: Server Component uses getTranslations
- **WHEN** a Server Component calls `getTranslations('lobby')`
- **THEN** it returns a function that resolves keys from `messages/en.json` for the active locale

#### Scenario: Client Component uses useTranslations
- **WHEN** a Client Component calls `useTranslations('play')`
- **THEN** it returns a function that resolves keys from `messages/en.json` for the active locale

### Requirement: Locale plumbing for future additions
The system SHALL be structured so adding a new locale is a matter of adding `messages/<locale>.json` and listing it in the `next-intl` config, with no component changes required.

#### Scenario: Add a placeholder locale
- **WHEN** `messages/es.json` is added with even a subset of keys, and `es` is added to the supported-locales list
- **THEN** the build succeeds and the app falls back to `en` for any keys missing in `es.json`
