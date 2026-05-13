import { expect, test } from "@playwright/test";

const stamp = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

test("sign up, sign out, sign back in, request reset", async ({ page }) => {
  const email = `user_${stamp()}@example.com`;
  const password = "passw0rd-strong";

  await page.goto("/sign-up");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /create account/i }).click();
  await expect(page).toHaveURL("/");

  // Sign out
  await page.getByRole("button", { name: /sign out/i }).click();
  await expect(page).toHaveURL(/sign-in/);

  // Sign in with password
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await expect(page).toHaveURL("/");

  // Sign out again, then request reset
  await page.getByRole("button", { name: /sign out/i }).click();
  await page.goto("/reset-password");
  await page.getByPlaceholder("you@example.com").fill(email);
  await page.getByRole("button", { name: /send reset link/i }).click();
  await expect(page.getByText(/check your inbox/i)).toBeVisible();
});
