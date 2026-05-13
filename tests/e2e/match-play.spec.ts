import { test } from "@playwright/test";

test.skip("full 6-round playthrough between two contexts", async () => {
  // E2E playthrough requires the SoundCloud Widget to load tracks that may be
  // geo/age-restricted. Implement as a manual smoke test or stub the widget
  // before enabling this in CI.
});
