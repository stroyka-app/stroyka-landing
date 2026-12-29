import type { Page } from "@playwright/test";
import { approveButton, approved, dialog, expect, open, sign, test, WRONG } from "./page";
import { putEstimate } from "./seeds";

// Replies that got lost on a phone, and what the page says about the words afterwards. The rules are
// tested as a table in tests/unit/estimate-settle.spec.ts. Run in Chromium and in Safari's engine.

const line = (page: Page, name: string) => page.locator(".work li").filter({ hasText: name });
const message = (page: Page) => page.getByRole("textbox", { name: /^Write to/ });
const send = (page: Page) => page.getByRole("button", { name: "Send" }).last();
const mine = (page: Page) => page.locator(".talk .me");
const notSentYet = (page: Page) => page.getByText(/^Not sent yet/);
const unsure = (page: Page) => page.getByText("We couldn’t confirm whether this message was sent:");
const comeBack = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

type Estimate = Awaited<ReturnType<typeof putEstimate>>;

const chatOf = async (e: Estimate) => (await e.state()).estimate.chat.map((m) => m.text);

async function nothingIsOffered(page: Page) {
  await expect(message(page)).toHaveValue("");
  await expect(notSentYet(page)).toHaveCount(0);
  await expect(unsure(page)).toHaveCount(0);
}

async function approveWithWords(page: Page, words: string) {
  await sign(page);
  await page.getByRole("button", { name: "Add a message" }).click();
  await dialog(page).locator("textarea").fill(words);
  await approveButton(page).click();
}

async function askAboutTile(page: Page, words: string) {
  await line(page, "Tile backsplash").getByRole("button").first().click();
  await page.locator(".work textarea").fill(words);
  await page.locator(".work .send").click();
}

const withoutTile = async (e: Estimate) => (await e.state()).estimate.snapshot.work.filter((l) => l.id !== "d");

for (const how of ["lost", "late"]) {
  test(`Approve is ${how === "lost" ? "saved, reply and read lost" : "saved after the read"}: its message is not offered again`, async ({ page }) => {
    const e = await putEstimate();
    await open(page, e.path);
    await e.next(how);
    if (how === "lost") await e.nextRead("down");
    await approveWithWords(page, "The key is under the mat");
    await expect(dialog(page).getByText(WRONG)).toBeVisible();
    await expect(dialog(page).locator("textarea")).toHaveValue("The key is under the mat");
    if (how === "late") await e.release();
    await comeBack(page);
    await expect(approved(page).first()).toBeVisible();
    await expect(mine(page)).toContainText("The key is under the mat");
    await nothingIsOffered(page);
    expect(await chatOf(e)).toEqual(["The key is under the mat"]);
  });
}

test("a not now is saved, reply and read lost: its words are not offered again", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await page.getByRole("button", { name: "Not now" }).click();
  await page.getByLabel("In your own words").fill("Too much for this year");
  await e.next("lost");
  await e.nextRead("down");
  await page.getByRole("button", { name: /^Tell/ }).click();
  await expect(dialog(page).getByText(WRONG)).toBeVisible();
  await comeBack(page);
  await expect(dialog(page)).toHaveCount(0);
  await expect(mine(page)).toContainText("Too much for this year");
  await nothingIsOffered(page);
  expect(await chatOf(e)).toEqual(["Too much for this year"]);
});

test("a line's question is saved, reply and read lost, then the client approves: it is not offered again", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await e.next("lost");
  await e.nextRead("down");
  await askAboutTile(page, "Which color?");
  await expect(line(page, "Tile backsplash").getByRole("alert")).toHaveText(WRONG);
  await sign(page);
  await approveButton(page).click();
  await expect(approved(page).first()).toBeVisible();
  await expect(mine(page)).toHaveCount(1);
  await nothingIsOffered(page);
  await expect(page.locator(".work").getByRole("alert")).toHaveCount(0);
  expect(await chatOf(e)).toEqual(["Which color?"]);
});

test("a question saved late and then seen: asked again on purpose it is a new one", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await message(page).fill("Any news?");
  await e.next("late");
  await send(page).click();
  await expect(page.getByText(WRONG)).toBeVisible();
  await message(page).fill("");
  await e.release();
  await comeBack(page);
  await expect(mine(page)).toHaveCount(1);
  await expect(page.getByText(WRONG)).toHaveCount(0);
  await message(page).fill("Any news?");
  await send(page).click();
  await expect(mine(page)).toHaveCount(2);
  await expect(message(page)).toHaveValue("");
  const ids = (await e.calls("ask")).map((c) => c.request);
  expect(new Set(ids).size).toBe(2);
});

test("an old message of the same words does not hide that the new one was not sent", async ({ page }) => {
  const e = await putEstimate({ chat: [{ from: "client", text: "Call me", at: "2026-12-28T10:00:00Z" }] });
  await open(page, e.path);
  await e.next("hold");
  await approveWithWords(page, "Call me");
  await e.waitForHeld();
  await e.change({ state: "expired" });
  await e.release();
  await expect(message(page)).toHaveValue("Call me");
  await expect(notSentYet(page)).toBeVisible();
});

test("a line goes away and nobody knows about its question: said plainly, no second send, settled later", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await e.next("late");
  await askAboutTile(page, "Which color?");
  await expect(line(page, "Tile backsplash").getByRole("alert")).toHaveText(WRONG);
  await e.newVersion({ work: await withoutTile(e) });
  await comeBack(page);
  await expect(unsure(page)).toBeVisible();
  await expect(page.getByText("About “Tile backsplash”: Which color?")).toBeVisible();
  await expect(message(page)).toHaveValue("");
  await expect(notSentYet(page)).toHaveCount(0);
  // It came through after all: the next look at the page says so.
  await e.release();
  await e.change({ chat: [{ from: "client", text: "Which color?", line: "Tile backsplash", at: "2026-12-29T10:00:00Z" }] });
  await comeBack(page);
  await expect(mine(page)).toHaveCount(1);
  await expect(unsure(page)).toHaveCount(0);
  await nothingIsOffered(page);
});

test("the place is gone and the read failed: the page looks once more before it says anything", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  // A look at the page that set out before the question brings the approval while it is on its way.
  await e.nextRead("hold");
  await comeBack(page);
  await e.waitForHeld();
  await e.next("hold:lost");
  await askAboutTile(page, "Which color?");
  await e.waitForHeld(2);
  await e.nextRead("down");
  await e.change({ state: "approved", answer: { kind: "approved", name: "Dana Whitcomb", at: "2026-12-28T10:00:00Z", by_phone: false } });
  await e.release(1);
  await expect(approved(page).first()).toBeVisible();
  await e.release();
  await expect(mine(page)).toContainText("Which color?");
  await nothingIsOffered(page);
  expect((await e.calls("read")).length).toBeGreaterThanOrEqual(3);
});

test("the message field is waiting for its own fate: other words stand beside it until then", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await message(page).fill("Any news?");
  await e.next("late");
  await send(page).click();
  await expect(page.getByText(WRONG)).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await page.getByLabel("In your own words").fill("Too much");
  await page.keyboard.press("Escape");
  await e.change({ state: "expired" });
  await comeBack(page);
  await expect(page.getByText("Not sent yet. Send the message above first:")).toBeVisible();
  await expect(page.locator(".aside bdi")).toHaveText("Too much");
  await expect(message(page)).toHaveValue("Any news?");
  await send(page).click();
  await expect(mine(page)).toHaveCount(1);
  await expect(message(page)).toHaveValue("Too much");
  await expect(page.getByText("Not sent yet. You can send it from here.")).toBeVisible();
  await e.release();
  expect(await chatOf(e)).toEqual(["Any news?"]);
});
