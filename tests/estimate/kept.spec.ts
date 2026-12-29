import type { Page } from "@playwright/test";
import { approveButton, approved, dialog, expect, open, REFUSED, sign, SLOW, test, WRONG } from "./page";
import { putEstimate } from "./seeds";

// What is typed while an answer is on its way is never lost, and only what was sent counts as sent.
// The fake door holds the reply until the test lets it go. Run in Chromium and in Safari's engine.

const line = (page: Page, name: string) => page.locator(".work li").filter({ hasText: name });
const field = (page: Page) => page.locator(".work textarea");
const message = (page: Page) => page.getByRole("textbox", { name: /^Write to/ });
const send = (page: Page) => page.getByRole("button", { name: "Send" }).last();

test("a question about one line is on its way while the next one is written", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await line(page, "Tile backsplash").getByRole("button").first().click();
  await field(page).fill("Which color?");
  await e.next("hold");
  await page.locator(".work .send").click();
  await e.waitForHeld();
  await line(page, "Quartz counters").getByRole("button").first().click();
  await expect(field(page)).toHaveCount(1);
  await field(page).fill("How thick?");
  await e.release();
  await expect(page.locator(".talk .me")).toContainText("Which color?");
  await expect(field(page)).toHaveValue("How thick?");
  await expect(page.locator(".work [role=status]")).toHaveCount(0);
  await page.locator(".work .send").click();
  await expect(line(page, "Quartz counters").getByRole("status")).toBeVisible();
  expect(await e.calls("ask")).toMatchObject([
    { line: "d", text: "Which color?" },
    { line: "c", text: "How thick?" },
  ]);
});

test("a line folded while its question fails: told at that line, the words are there again", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  const tile = line(page, "Tile backsplash");
  await tile.getByRole("button").first().click();
  await field(page).fill("Which color?");
  await e.next("hold:down");
  await page.locator(".work .send").click();
  await e.waitForHeld();
  await tile.getByRole("button").first().click();
  await expect(field(page)).toHaveCount(0);
  await e.release();
  await expect(tile.getByRole("alert")).toHaveText(WRONG);
  await expect(page.locator(".work").getByRole("alert")).toHaveCount(1);
  await tile.getByRole("button").first().click();
  await expect(field(page)).toHaveValue("Which color?");
});

test("typing on in a line and in the message field while they are sent", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await line(page, "Tile backsplash").getByRole("button").first().click();
  await field(page).fill("Which color?");
  await e.next("hold", "hold");
  await page.locator(".work .send").click();
  await e.waitForHeld();
  await field(page).fill("Which color? And how high?");
  await e.release();
  await expect(page.locator(".talk .me")).toHaveCount(1);
  await expect(field(page)).toHaveValue("Which color? And how high?");

  await message(page).fill("When can you start?");
  await send(page).click();
  await e.waitForHeld();
  await message(page).fill("When can you start? We are away in May.");
  await e.release();
  await expect(page.locator(".talk .me")).toHaveCount(2);
  await expect(page.locator(".talk .me").last()).toContainText("When can you start?");
  await expect(message(page)).toHaveValue("When can you start? We are away in May.");
});

test("typing on while approving: approved with what was sent, the rest waits in the message field", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await sign(page);
  await page.getByRole("button", { name: "Add a message" }).click();
  await dialog(page).locator("textarea").fill("Any day but Friday");
  await e.next("hold");
  await approveButton(page).click();
  await e.waitForHeld();
  await dialog(page).locator("textarea").fill("Any day but Friday. The key is under the mat.");
  await e.release();
  await expect(approved(page).first()).toBeVisible();
  await expect(page.locator(".moment")).toHaveCount(0, { timeout: 8000 });
  expect((await e.calls("approve"))[0].words).toBe("Any day but Friday");
  await expect(page.locator(".talk .me")).toHaveCount(1);
  await expect(message(page)).toHaveValue("Any day but Friday. The key is under the mat.");
});

test("typing on while a not now is sent: the rest waits in the message field", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await page.getByRole("button", { name: "Not now" }).click();
  await page.getByLabel("In your own words").fill("Too much");
  await e.next("hold");
  await page.getByRole("button", { name: /^Tell/ }).click();
  await e.waitForHeld();
  await page.getByLabel("In your own words").fill("Too much for this year");
  await e.release();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator(".talk .me")).toContainText("Too much");
  await expect(message(page)).toHaveValue("Too much for this year");
});

test("typing on while a report is sent: thanked for it, the rest stays in the form", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await page.getByRole("button", { name: "Report a problem" }).click();
  await page.getByRole("radio").first().check();
  const words = dialog(page).locator("textarea");
  await words.fill("I do not know them");
  await e.next("hold");
  await dialog(page).locator(".go").click();
  await e.waitForHeld();
  await words.fill("I do not know them. They called twice.");
  await e.release();
  await expect(dialog(page).getByRole("status")).toBeVisible();
  await expect(words).toHaveValue("I do not know them. They called twice.");
  expect((await e.state()).reports).toMatchObject([{ words: "I do not know them" }]);
});

test("a panel closed while its answer fails: the page tells it, and everything is there again", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  const onPage = page.locator(".bar").getByRole("alert");

  await sign(page);
  await e.next("hold:down");
  await approveButton(page).click();
  await e.waitForHeld();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await e.release();
  await expect(onPage).toHaveText(WRONG);
  await expect(onPage).toBeInViewport({ ratio: 1 });
  await approveButton(page).click();
  await expect(page.locator(".pad path")).toHaveCount(2);
  await expect(dialog(page).getByText(WRONG)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Not now" }).click();
  await page.getByLabel("In your own words").fill("Too much");
  await e.next("hold:slow_down");
  await page.getByRole("button", { name: /^Tell/ }).click();
  await e.waitForHeld();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await e.release();
  await expect.poll(async () => (await e.calls("decline")).length).toBe(1);
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(dialog(page).getByText(SLOW)).toBeVisible();
  await expect(page.getByLabel("In your own words")).toHaveValue("Too much");
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Report a problem" }).click();
  await dialog(page).locator("textarea").fill("I do not know them");
  await e.next("hold:down");
  await dialog(page).locator(".go").click();
  await e.waitForHeld();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await e.release();
  await expect(page.locator("main > .err")).toHaveText(WRONG);
  await page.getByRole("button", { name: "Report a problem" }).click();
  await expect(dialog(page).locator("textarea")).toHaveValue("I do not know them");
});

test("a new version during the approval moment: the page shows it and can be used", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await sign(page);
  await approveButton(page).click();
  await expect(page.locator(".moment")).toHaveCount(1);
  await e.newVersion({ total: 19900, total_with_tax: 19900 }, { total_with_tax: 18400, currency: "USD", new: [], removed: [] });
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.locator(".card .news")).toContainText("now it is $19,900");
  await expect(page.locator(".moment")).toHaveCount(0);
  await expect(page.locator("[inert]")).toHaveCount(0);
  await expect(approved(page)).toHaveCount(0);
  await sign(page);
  await approveButton(page).click();
  await expect(approved(page).first()).toBeVisible();
  await expect(page.locator(".moment")).toHaveCount(0, { timeout: 8000 });
  await expect(page.locator(".deed .price")).toHaveText("$19,900");
});

test("the same question asked twice on purpose is stored twice", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  for (const count of [1, 2]) {
    await message(page).fill("Any news?");
    await send(page).click();
    await expect(page.locator(".talk .me")).toHaveCount(count);
    await expect(message(page)).toHaveValue("");
  }
});

test("a question's id: new once a read shows it is not there, the same while nobody knows", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await message(page).fill("Any news?");
  const press = async (count: number) => {
    await send(page).click();
    await expect.poll(async () => (await e.calls("ask")).length).toBe(count);
    await expect(page.locator(".send").last()).not.toHaveAttribute("aria-disabled", "true");
  };
  await e.next("down");
  await press(1);
  await expect(page.getByText(WRONG)).toBeVisible();
  // Saved this time, but neither the reply nor the read gets through.
  await e.next("lost");
  await e.nextRead("down");
  await press(2);
  await expect(page.getByText(WRONG)).toBeVisible();
  await press(3);
  await expect(message(page)).toHaveValue("");
  await expect(page.locator(".talk .me")).toHaveCount(1);
  const ids = (await e.calls("ask")).map((c) => c.request);
  expect(ids[1]).not.toBe(ids[0]);
  expect(ids[2]).toBe(ids[1]);
});

test("each refusal has its own sentence", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await message(page).fill("Any news?");
  for (const [how, sentence] of [["bad_input", REFUSED], ["slow_down", SLOW], ["down", WRONG]]) {
    await e.next(how);
    await send(page).click();
    await expect(page.getByText(sentence)).toBeVisible();
    await expect(message(page)).toHaveValue("Any news?");
  }
});

test("asking for a new date leaves the message being written alone", async ({ page }) => {
  const e = await putEstimate({ state: "expired" });
  await open(page, e.path);
  await message(page).fill("Also, could we");
  await page.getByRole("button", { name: "Ask for a new date" }).filter({ visible: true }).click();
  await expect(page.locator(".talk .me")).toHaveCount(1);
  await expect(message(page)).toHaveValue("Also, could we");
});

test("the page behind a panel cannot be reached", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.locator(".page")).toHaveAttribute("inert", "");
  const reached = await page.locator("footer button").evaluate((b: HTMLElement) => {
    b.focus();
    return document.activeElement === b;
  });
  expect(reached).toBe(false);
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator("[inert]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Not now" })).toBeFocused();
});
