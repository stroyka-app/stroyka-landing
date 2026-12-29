import type { Page } from "@playwright/test";
import { expect, open, test } from "./page";
import { contrasts } from "./pixels";
import { putEstimate } from "./seeds";

// The light on the price (useLight.ts): it follows the hand and the page, and every word stays readable.

const mouse = { hasTouch: false, isMobile: false, viewport: { width: 1280, height: 800 } };

test.describe("the card, with a mouse", () => {
  test.use(mouse);
  const turned = (page: Page) => page.locator(".card").evaluate((c) => getComputedStyle(c).transform);
  test("it leans only under the hand; at rest it has no transform", async ({ page }) => {
    const e = await putEstimate();
    await open(page, e.path);
    await expect.poll(() => turned(page)).toBe("none");
    const box = (await page.locator(".card").boundingBox())!;
    await page.mouse.move(box.x + 30, box.y + 30, { steps: 4 });
    await expect.poll(() => turned(page)).toMatch(/matrix3d/);
    await page.mouse.move(5, 5);
    await expect.poll(() => turned(page)).toBe("none");
  });
  /** Every frame from now on: how far the card leans, in degrees; null without a transform. */
  const record = (page: Page) =>
    page.evaluate(() => {
      const w = window as unknown as { leans: (number | null)[] };
      w.leans = [];
      const card = document.querySelector(".card")!;
      const look = () => {
        const { transform } = getComputedStyle(card);
        w.leans.push(transform === "none" ? null : (Math.acos(Math.min(1, new DOMMatrix(transform).m33)) * 180) / Math.PI);
        requestAnimationFrame(look);
      };
      look();
    });
  const leans = (page: Page) => page.evaluate(() => (window as unknown as { leans: (number | null)[] }).leans);

  test("when the hand goes it settles, and only then loses its transform", async ({ page }) => {
    const e = await putEstimate();
    await open(page, e.path);
    await page.waitForTimeout(1800);
    const box = (await page.locator(".card").boundingBox())!;
    await page.mouse.move(box.x + 12, box.y + 12, { steps: 4 });
    await page.waitForTimeout(900);
    await record(page);
    await page.mouse.move(box.x - 60, box.y + 12);
    await expect.poll(() => turned(page)).toBe("none");
    const all = await leans(page);
    const way = all.slice(0, all.indexOf(null)) as number[];
    expect(way[0]).toBeGreaterThan(3);
    expect(way.filter((v) => v > 0.2 && v < 3).length, "it passes through the angles between").toBeGreaterThan(3);
    expect(way[way.length - 1], "flat before the transform goes").toBeLessThan(0.1);
    expect(all.slice(all.indexOf(null)).every((v) => v === null)).toBe(true);
  });

  test("a hand trembling on its edge does not make it flicker", async ({ page }) => {
    const e = await putEstimate();
    await open(page, e.path);
    await page.waitForTimeout(1800);
    const box = (await page.locator(".card").boundingBox())!;
    await page.mouse.move(box.x + 6, box.y + 60, { steps: 3 });
    await page.waitForTimeout(400);
    await record(page);
    for (let i = 0; i < 60; i++) {
      await page.mouse.move(box.x + (i % 2 ? 2 : -2), box.y + 60);
      await page.waitForTimeout(16);
    }
    const all = await leans(page);
    expect(all.length).toBeGreaterThan(20);
    expect(all.filter((v) => v === null)).toEqual([]);
  });

  test("asked for less motion: it does not lean", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const e = await putEstimate();
    await open(page, e.path);
    const box = (await page.locator(".card").boundingBox())!;
    const light = () => page.locator(".shine").evaluate((s) => getComputedStyle(s).backgroundImage);
    const before = await light();
    for (const [x, y] of [[20, 20], [200, 150]]) {
      await page.mouse.move(box.x + x, box.y + y, { steps: 3 });
      expect(await turned(page)).toBe("none");
      await page.waitForTimeout(200);
      expect(await light()).toBe(before);
    }
  });
  test("every text on the card can be read wherever the light stands", async ({ page, browser, browserName }) => {
    test.skip(browserName !== "chromium", "the colours are the same");
    test.setTimeout(120_000);
    for (const changes of [{ was: { new: ["a"], removed: ["Paint"], total_with_tax: 12000 } }, { state: "expired" as const }, { state: "declined" as const }]) {
      const e = await putEstimate(changes);
      await open(page, e.path);
      await page.waitForTimeout(1800);
      const box = (await page.locator(".card").boundingBox())!;
      for (const x of [0.08, 0.5, 0.92]) {
        for (const y of [0.08, 0.3, 0.6]) {
          await page.mouse.move(box.x + box.width * x, Math.min(790, box.y + box.height * y));
          await page.waitForTimeout(700);
          const poor = (await contrasts(page, browser, ".card")).filter(({ ratio, need }) => ratio < need);
          expect(poor, `${x} ${y}`).toEqual([]);
        }
      }
    }
  });
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`the light passes over the card with the page, motion: ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    const e = await putEstimate();
    await open(page, e.path);
    const light = () => page.locator(".shine").evaluate((s) => getComputedStyle(s).backgroundImage);
    await page.waitForTimeout(300);
    const before = await light();
    await page.evaluate(() => scrollTo(0, 400));
    await page.waitForTimeout(300);
    const after = await light();
    if (reducedMotion === "reduce") expect(after).toBe(before);
    else expect(after).not.toBe(before);
  });
}
