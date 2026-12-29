import type { Page } from "@playwright/test";
import { approveButton, approved, expect, open, test } from "./page";
import { contrasts, largestStep } from "./pixels";
import { type Changes, LONG, putEstimate, SIGNATURE } from "./seeds";

// Morning while the estimate waits, evening once it is approved.

const signed = { state: "approved" as const, answer: { kind: "approved", name: "Dana Whitcomb", at: "2026-12-28T15:00:00Z", by_phone: false, signature: SIGNATURE } };
const STATES: Record<string, Changes> = {
  open: { chat: [{ from: "client", text: "Which color?", line: "Tile backsplash", at: "2026-12-28T15:00:00Z" }] },
  approved: signed,
  declined: { state: "declined" },
  expired: { state: "expired" },
  long: LONG,
};
const SIZES = [[320, 640], [393, 760], [834, 1100], [900, 700], [1280, 800], [1920, 1000]] as const;
const edges = (page: Page) =>
  page.evaluate(() => {
    const { top, bottom, dim } = document.documentElement.dataset;
    return { top, bottom, dim: dim !== undefined, body: getComputedStyle(document.body).backgroundColor };
  });
const MORNING = "rgb(211, 220, 194)";
const EVENING = "rgb(23, 56, 43)";
const BONE = "rgb(244, 242, 234)";

for (const [name, changes] of Object.entries(STATES)) {
  test(`${name}: everything can be read, on the lightest and the darkest place`, async ({ page, browser, browserName }) => {
    test.skip(browserName !== "chromium", "the colours are the same");
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const e = await putEstimate(changes);
    await open(page, e.path);
    const poor = new Set<string>();
    let lowest = { ratio: 21, where: "" };
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      const all = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < Math.min(all, 3000); y += height - 160) {
        await page.evaluate((to) => scrollTo(0, to), y);
        for (const { what, ratio, need } of await contrasts(page, browser)) {
          if (ratio < need) poor.add(`${width}: ${what} ${ratio}`);
          if (need === 4.5 && ratio < lowest.ratio) lowest = { ratio, where: `${width}: ${what}` };
        }
      }
    }
    expect([...poor]).toEqual([]);
    test.info().annotations.push({ type: "lowest", description: `${lowest.ratio} ${lowest.where}` });
    expect(lowest.ratio, "something was measured").toBeLessThan(12);
  });
}

test.describe("the light is soft", () => {
  // Playwright's own picture-taking adds a style, which our policy refuses in WebKit.
  test.use({ bypassCSP: true });
  // Both engines scatter the steps of a gradient (up to 6 here); an edge or a band is more.
  test("no edge and no band anywhere in the header", async ({ page, browser }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const changes of [{}, signed]) {
      const e = await putEstimate(changes);
      await open(page, e.path);
      for (const [width, height] of [[393, 640], [834, 700], [1280, 700], [2560, 700]]) {
        await page.setViewportSize({ width, height });
        expect(await largestStep(page, browser), `${width}`).toBeLessThanOrEqual(8);
      }
    }
  });
});

test("Safari's edges follow the page: morning, bone, evening", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 760 });
  const e = await putEstimate({});
  await page.goto(e.path);
  expect(await edges(page)).toEqual({ top: "morning", bottom: "bone", dim: false, body: MORNING });
  await expect(page.locator("html[data-live]")).toHaveCount(1);
  await page.evaluate(() => scrollTo(0, 900));
  await expect.poll(() => edges(page)).toEqual({ top: "bone", bottom: "bone", dim: false, body: BONE });
  await page.evaluate(() => scrollTo(0, 0));
  await expect.poll(async () => (await edges(page)).body).toBe(MORNING);
  await approveButton(page).click();
  await expect.poll(async () => (await edges(page)).dim).toBe(true);
  await page.keyboard.press("Escape");
  await expect.poll(async () => (await edges(page)).dim).toBe(false);

  const done = await putEstimate(signed);
  await page.goto(done.path);
  expect(await edges(page)).toEqual({ top: "evening", bottom: "evening", dim: false, body: EVENING });
  await expect(page.locator("html[data-live]")).toHaveCount(1);
  await page.evaluate(() => scrollTo(0, 300));
  await expect.poll(() => edges(page)).toEqual({ top: "evening", bottom: "bone", dim: false, body: EVENING });
  await page.evaluate(() => scrollTo(0, 1e6));
  await expect.poll(async () => (await edges(page)).body).toBe(BONE);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`from morning to evening on approving, motion: ${reducedMotion}`, async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 760 });
    await page.emulateMedia({ reducedMotion });
    const e = await putEstimate({});
    await open(page, e.path);
    await approveButton(page).click();
    await page.getByRole("button", { name: "Type it instead" }).click();
    await approveButton(page).click();
    if (reducedMotion === "no-preference") {
      // The evening grows over the morning, which stays whole beneath it.
      await expect(page.locator(".moment .hero.done")).toBeVisible();
      await expect(page.locator(".page:not(.yes) .hero:not(.done)")).toHaveCount(1);
      await expect.poll(() => edges(page)).toMatchObject({ top: "evening", bottom: "evening", dim: false });
    } else {
      await expect(page.locator(".moment")).toHaveCount(0);
    }
    await expect(page.locator(".moment")).toHaveCount(0, { timeout: 8000 });
    await expect(approved(page)).toBeVisible();
    await expect.poll(() => edges(page)).toEqual({ top: "evening", bottom: "evening", dim: false, body: EVENING });
  });
}

test("the pages without an estimate are in the morning too", async ({ page }) => {
  await page.goto(`/e/${"x".repeat(43)}`);
  expect((await edges(page)).body).toBe(MORNING);
  await expect(page.locator(".hero h1")).toHaveCSS("color", EVENING);
});
