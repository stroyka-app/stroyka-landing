import type { Page } from "@playwright/test";
import { expect, open, test } from "./page";
import { putEstimate, RUSSIAN, SPANISH } from "./seeds";

// The page without an estimate: the house with its lights off and the words under it, in the middle.

const UNKNOWN = `/e/${"x".repeat(43)}`;
const SIZES = [[320, 568], [390, 664], [390, 844], [768, 1024], [844, 390], [900, 700], [1440, 900], [1686, 1106], [2560, 1300]];

/** How far the drawing with its words is from the middle, and what is wrong with them. */
const composed = (page: Page) =>
  page.evaluate(() => {
    const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    const [house, h1, last] = [box(".gone .house"), box(".gone h1"), box(".gone .head > :last-child")];
    const middle = (r: DOMRect) => (r.left + r.right) / 2;
    const found: string[] = [];
    if (house.height < 60) found.push("no house");
    if (house.bottom > h1.top) found.push("words over the house");
    if (house.top < 0 || last.bottom > innerHeight) found.push("needs a scroll");
    if (document.documentElement.scrollWidth > innerWidth) found.push("sideways scroll");
    for (const r of [house, h1, last]) if (Math.abs(middle(r) - innerWidth / 2) > 2) found.push("not in the middle across");
    if (Math.abs((house.top + last.bottom) / 2 - innerHeight / 2) > 24) found.push(`not in the middle: ${house.top} to ${last.bottom} of ${innerHeight}`);
    return found;
  });

for (const [locale, title] of [["en-US", "This estimate isn’t available"], ["ru-RU", "Смета недоступна"], ["es-MX", "Este presupuesto no está disponible"]]) {
  test.describe(locale, () => {
    test.use({ locale });
    test("in the middle of a phone and of a wide screen", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      const down = await putEstimate();
      for (const path of [UNKNOWN, down.path]) {
        if (path === down.path) await down.nextRead("down");
        await page.goto(path);
        if (path === UNKNOWN) await expect(page.locator("h1")).toHaveText(title);
        else await expect(page.locator(".again .go")).toBeVisible();
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        for (const [width, height] of SIZES) {
          await page.setViewportSize({ width, height });
          expect(await composed(page), `${path === UNKNOWN ? "gone" : "failed"} ${width} x ${height}`).toEqual([]);
        }
      }
    });
  });
}

test("the lights are off, and stay off", async ({ page }) => {
  await page.goto(UNKNOWN);
  await expect(page.locator(".gone .house")).toBeVisible();
  await page.waitForTimeout(4500);
  await expect(page.locator(".gone .lamp")).toHaveCount(0);
  // The drawing itself is there.
  expect(await page.locator(".gone .house path.mv").last().evaluate((p) => Number(getComputedStyle(p).opacity))).toBeGreaterThan(0.9);
});

test("taken back and never existed look the same, and name nobody", async ({ page }) => {
  const e = await putEstimate();
  await e.change({ gone: true });
  const seen: string[] = [];
  for (const path of [e.path, UNKNOWN]) {
    await page.goto(path);
    await expect(page).toHaveTitle("Estimate");
    seen.push(await page.locator("main").evaluate((m) => m.outerHTML.replace(/style="[^"]*"/g, "")));
  }
  expect(seen[0]).toBe(seen[1]);
  expect(seen[0]).not.toContain("Whitfield");
});

for (const [lang, changes, doc] of [["en", {}, "Estimate"], ["ru", RUSSIAN, "Смета"], ["es", SPANISH, "Presupuesto"]] as const) {
  test(`${lang}: taken back while the page is open, far down: the same page, in the morning, and nobody is named`, async ({ page }) => {
    const approved = { state: "approved" as const, answer: { kind: "approved", name: "Dana", at: "2026-12-28T15:00:00Z", by_phone: false } };
    for (const state of [{}, approved]) {
      const e = await putEstimate({ ...changes, ...state });
      await open(page, e.path);
      const company = (await page.locator(".top b").textContent())!;
      await page.evaluate(() => scrollTo(0, 1e6));
      await expect(page.locator("html")).toHaveAttribute("data-top", "bone");
      await e.change({ gone: true });
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
      await expect(page.locator(".gone h1")).toBeVisible();
      await expect(page).toHaveTitle(doc);
      await expect(page.locator("body")).not.toContainText(company);
      await expect(page.locator("html")).toHaveAttribute("data-top", "morning");
      await expect.poll(() => composed(page)).toEqual([]);
      await expect(page.locator(".gone h1"), "a screen reader goes on from there").toBeFocused();
    }
  });
}
