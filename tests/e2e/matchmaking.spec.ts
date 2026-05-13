import { test, expect, type Browser } from "@playwright/test";

const stamp = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

async function signUpAndOpenLobby(browser: Browser, password: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const email = `user_${stamp()}@example.com`;
  await page.goto("/sign-up");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /create account/i }).click();
  await expect(page).toHaveURL("/");
  return { context, page, email };
}

test("two players in the lobby get paired into the same match", async ({ browser }) => {
  const password = "passw0rd-strong";
  const a = await signUpAndOpenLobby(browser, password);
  const b = await signUpAndOpenLobby(browser, password);

  await Promise.all([
    a.page.getByRole("button", { name: /find a match/i }).click(),
    b.page.getByRole("button", { name: /find a match/i }).click(),
  ]);

  await Promise.all([
    expect(a.page).toHaveURL(/\/select\/[0-9a-f-]+/),
    expect(b.page).toHaveURL(/\/select\/[0-9a-f-]+/),
  ]);

  const aId = a.page.url().split("/select/")[1];
  const bId = b.page.url().split("/select/")[1];
  expect(aId).toBe(bId);

  await a.context.close();
  await b.context.close();
});
