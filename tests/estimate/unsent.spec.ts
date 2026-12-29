import type { Page } from "@playwright/test";
import { approveButton, approved, dialog, expect, open, sign, test, WRONG } from "./page";
import { putEstimate } from "./seeds";

// A question is stored once, however often it has to be sent, and words that did not go out stay in
// sight and say so. Run in Chromium and in Safari's engine.

const line = (page: Page, name: string) => page.locator(".work li").filter({ hasText: name });
const field = (page: Page) => page.locator(".work textarea");
const message = (page: Page) => page.getByRole("textbox", { name: /^Write to/ });
const send = (page: Page) => page.getByRole("button", { name: "Send" }).last();
const mine = (page: Page) => page.locator(".talk .me");
const notSentYet = (page: Page) => page.getByText("Not sent yet. You can send it from here.");
const comeBack = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

type Estimate = Awaited<ReturnType<typeof putEstimate>>;

async function press(page: Page, e: Estimate, count: number) {
  await send(page).click();
  await expect.poll(async () => (await e.calls("ask")).length).toBe(count);
  await expect(page.locator(".send").last()).not.toHaveAttribute("aria-disabled", "true");
}

const idsOf = async (e: Estimate) => (await e.calls("ask")).map((c) => c.request);

test("a question keeps its id until it is seen to be saved or its words change", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await message(page).fill("Any news?");
  // Not there when the page looks: that proves nothing, the call may still be running.
  await e.next("down");
  await press(page, e, 1);
  await expect(page.getByText(WRONG)).toBeVisible();
  // Saved this time, but neither the reply nor the read gets through.
  await e.next("lost");
  await e.nextRead("down");
  await press(page, e, 2);
  await expect(page.getByText(WRONG)).toBeVisible();
  await press(page, e, 3);
  await expect(message(page)).toHaveValue("");
  await expect(mine(page)).toHaveCount(1);
  // Saved, and the read shows it: the same words are a new question from now on.
  await message(page).fill("And now?");
  await e.next("lost");
  await press(page, e, 4);
  await expect(message(page)).toHaveValue("");
  await expect(mine(page)).toHaveCount(2);
  await message(page).fill("And now?");
  await press(page, e, 5);
  await expect(mine(page)).toHaveCount(3);
  // Other words are another question.
  await message(page).fill("When?");
  await e.next("down");
  await press(page, e, 6);
  await message(page).fill("When exactly?");
  await press(page, e, 7);
  const ids = await idsOf(e);
  expect(ids[1]).toBe(ids[0]);
  expect(ids[2]).toBe(ids[0]);
  expect(new Set(ids.slice(2)).size).toBe(5);
});

for (const [when, first] of [["before", true], ["after", false]] as const) {
  test(`a question saved late, ${when} it is sent again, is stored once`, async ({ page }) => {
    const e = await putEstimate();
    await open(page, e.path);
    await message(page).fill("Any news?");
    await e.next("late");
    await press(page, e, 1);
    await expect(page.getByText(WRONG)).toBeVisible();
    await expect(message(page)).toHaveValue("Any news?");
    if (first) await e.release();
    await press(page, e, 2);
    if (!first) await e.release();
    await expect(message(page)).toHaveValue("");
    await comeBack(page);
    await expect(mine(page)).toHaveCount(1);
    expect((await e.state()).estimate.chat).toHaveLength(1);
  });
}

test("a question sent again after a new version came is still stored once", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await message(page).fill("Any news?");
  await e.next("late");
  await press(page, e, 1);
  await e.newVersion({ total: 19900, total_with_tax: 19900 });
  await comeBack(page);
  await expect(page.locator(".card .news")).toBeVisible();
  await press(page, e, 2);
  await expect(message(page)).toHaveValue("");
  await e.release();
  expect((await e.state()).estimate.chat).toHaveLength(1);
});

test("each place has its own id: two lines and the message field do not undo each other", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await e.next("late", "late", "late");
  const askLine = async (name: string, count: number) => {
    await line(page, name).getByRole("button").first().click();
    await expect(field(page)).toHaveCount(1);
    await field(page).fill("How much?");
    await page.locator(".work .send").click();
    await expect.poll(async () => (await e.calls("ask")).length).toBe(count);
    await expect(line(page, name).getByRole("alert")).toHaveText(WRONG);
  };
  await askLine("Tile backsplash", 1);
  await askLine("Quartz counters", 2);
  await message(page).fill("How much?");
  await press(page, e, 3);
  await line(page, "Tile backsplash").getByRole("button").first().click();
  await expect(field(page)).toHaveCount(1);
  await page.locator(".work .send").click();
  await expect(line(page, "Tile backsplash").getByRole("status")).toBeVisible();
  await press(page, e, 5);
  await e.release();
  const ids = await idsOf(e);
  expect(new Set(ids.slice(0, 3)).size).toBe(3);
  expect(ids[3]).toBe(ids[0]);
  expect(ids[4]).toBe(ids[2]);
  expect((await e.state()).estimate.chat).toHaveLength(3);
});

test("a message the door cleaned counts as sent and does not come back", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await message(page).fill("\u202A512 555 0190\u202C");
  await e.next("lost");
  await press(page, e, 1);
  await expect(message(page)).toHaveValue("");
  await expect(page.getByText(WRONG)).toHaveCount(0);

  await sign(page);
  await page.getByRole("button", { name: "Add a message" }).click();
  await dialog(page).locator("textarea").fill("\u202ACall me\u202C\u2028tomorrow");
  await approveButton(page).click();
  await expect(approved(page).first()).toBeVisible();
  await expect(page.locator(".moment")).toHaveCount(0, { timeout: 8000 });
  await expect(mine(page)).toHaveCount(2);
  await expect(message(page)).toHaveValue("");
  await expect(notSentYet(page)).toHaveCount(0);
});

test("the estimate ends while Approve is on its way: the message is there, and says it was not sent", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await sign(page);
  await page.getByRole("button", { name: "Add a message" }).click();
  await dialog(page).locator("textarea").fill("The key is under the mat");
  await e.next("hold");
  await approveButton(page).click();
  await e.waitForHeld();
  await e.change({ state: "expired" });
  await e.release();
  await expect(dialog(page)).toHaveCount(0);
  await expect(message(page)).toHaveValue("The key is under the mat");
  await expect(notSentYet(page)).toBeVisible();
  await send(page).click();
  await expect(mine(page)).toContainText("The key is under the mat");
  await expect(message(page)).toHaveValue("");
  await expect(notSentYet(page)).toHaveCount(0);
});

test("a line goes away while its question is refused: the words move and say they were not sent", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await line(page, "Tile backsplash").getByRole("button").first().click();
  await field(page).fill("Which color?");
  await e.next("hold:changed");
  await page.locator(".work .send").click();
  await e.waitForHeld();
  const work = (await e.state()).estimate.snapshot.work.filter((l) => l.id !== "d");
  await e.newVersion({ work });
  await e.release();
  await expect(message(page)).toHaveValue("About “Tile backsplash”: Which color?");
  await expect(notSentYet(page)).toBeVisible();
  await message(page).fill("");
  await expect(notSentYet(page)).toHaveCount(0);
});

for (const [fate, how] of [["saved", "hold"], ["refused", "hold:bad_input"], ["unknown", "hold:down"]] as const) {
  test(`approved elsewhere while a line's question is on its way: its words wait until it is ${fate}`, async ({ page }) => {
    const e = await putEstimate();
    await open(page, e.path);
    await e.nextRead("hold");
    await comeBack(page);
    await e.waitForHeld();
    await line(page, "Tile backsplash").getByRole("button").first().click();
    await field(page).fill("Which color?");
    await e.next(how);
    await page.locator(".work .send").click();
    await e.waitForHeld(2);
    await e.change({ state: "approved", answer: { kind: "approved", name: "Dana Whitcomb", at: "2026-12-28T10:00:00Z", by_phone: false } });
    await e.release(1);
    await expect(approved(page).first()).toBeVisible();
    await expect(message(page)).toHaveValue("");
    await e.release();
    if (fate === "saved") {
      await expect(mine(page)).toContainText("Which color?");
      await expect(message(page)).toHaveValue("");
      await expect(notSentYet(page)).toHaveCount(0);
    } else if (fate === "refused") {
      await expect(message(page)).toHaveValue("About “Tile backsplash”: Which color?");
      await expect(notSentYet(page)).toBeAttached();
    } else {
      await expect(page.getByText("We couldn’t confirm whether this message was sent:")).toBeAttached();
      await expect(page.locator(".aside bdi")).toHaveText("About “Tile backsplash”: Which color?");
      await expect(message(page)).toHaveValue("");
      await expect(notSentYet(page)).toHaveCount(0);
    }
  });
}

test("words that moved together are kept whole, and the limit is told", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await message(page).fill("a".repeat(800));
  await page.getByRole("button", { name: "Not now" }).click();
  await page.getByLabel("In your own words").fill("b".repeat(300));
  await e.next("hold");
  await page.getByRole("button", { name: /^Tell/ }).click();
  await e.waitForHeld();
  await e.change({ state: "expired" });
  await e.release();
  await expect(message(page)).toHaveValue(`${"a".repeat(800)}\n${"b".repeat(300)}`);
  await expect(page.getByText("Too long: 1101 of 1000 characters. Shorten it or send it in parts.")).toBeVisible();
  await expect(send(page)).toBeDisabled();
  await message(page).fill("b".repeat(1000));
  await expect(page.getByText(/^Too long/)).toHaveCount(0);
  await send(page).click();
  await expect(mine(page)).toHaveCount(1);
  await expect(message(page)).toHaveValue("");
});
