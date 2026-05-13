import { expect, test, type Browser, type Page } from "@playwright/test";

const stamp = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

async function signUp(browser: Browser, password: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const email = `user_${stamp()}@example.com`;
  await page.goto("/sign-up");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /create account/i }).click();
  await expect(page).toHaveURL("/");
  return { context, page };
}

async function pickThree(page: Page) {
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: /^pick$/i }).first().click();
  }
}

test("both players pick 3 tracks; Start navigates both to /play", async ({ browser }) => {
  const password = "passw0rd-strong";
  const a = await signUp(browser, password);
  const b = await signUp(browser, password);

  await Promise.all([
    a.page.getByRole("button", { name: /find a match/i }).click(),
    b.page.getByRole("button", { name: /find a match/i }).click(),
  ]);
  await Promise.all([
    expect(a.page).toHaveURL(/\/select\//),
    expect(b.page).toHaveURL(/\/select\//),
  ]);

  await pickThree(a.page);
  await pickThree(b.page);

  await Promise.race([
    a.page.getByRole("button", { name: /start match/i }).click(),
    b.page.getByRole("button", { name: /start match/i }).click(),
  ]);

  await Promise.all([
    expect(a.page).toHaveURL(/\/play\//),
    expect(b.page).toHaveURL(/\/play\//),
  ]);

  await a.context.close();
  await b.context.close();
});
