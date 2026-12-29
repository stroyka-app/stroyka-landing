import type { Page } from "@playwright/test";
import { expect, open, test } from "./page";
import { contrasts } from "./pixels";
import { type Changes, LONG, putEstimate, RUSSIAN, SPANISH, work } from "./seeds";

// What answers to the hand (css/life.css): the drawings of the steps, the lamps in the house.
// And that all of it stands finished when nothing moves.

const WIDTHS = [320, 360, 390, 430, 600, 768, 899, 900, 1024, 1199, 1200, 1280, 1440, 1920, 2560];
const LANGS: Record<string, Changes> = { en: {}, ru: RUSSIAN, es: SPANISH };
const signed = { state: "approved" as const, answer: { kind: "approved", name: "Dana Whitcomb", at: "2026-12-28T15:00:00Z", by_phone: false } };
const mouse = { hasTouch: false, isMobile: false, viewport: { width: 1280, height: 800 } };

/** Everything that moves has come into view once. */
async function through(page: Page) {
  const all = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = page.viewportSize()!.height / 2;
  for (let y = 0; y <= all; y += step) {
    await page.evaluate((to) => scrollTo(0, to), y);
    await page.waitForTimeout(60);
  }
}

// ── Everything stands finished ────────────────────────────────────────────

/** What is not in its final state: a line half drawn, a lamp not lit, a part not there. */
const unfinished = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    const seen = (el: Element) => {
      let all = 1;
      for (let at: Element | null = el; at; at = at.parentElement) all *= Number(getComputedStyle(at).opacity);
      return all;
    };
    document.querySelectorAll<SVGPathElement>(".sketch path").forEach((path, i) => {
      const { strokeDasharray, strokeDashoffset } = getComputedStyle(path);
      const length = path.getAttribute("pathLength") ? 1 : path.getTotalLength();
      const [dash] = strokeDasharray.split(/[ ,]+/).map(parseFloat);
      if (strokeDasharray !== "none" && !(dash >= length - 0.001 && Math.abs(parseFloat(strokeDashoffset)) < 0.001)) found.push(`drawing ${i}: ${strokeDasharray}`);
      if (seen(path) < 0.99) found.push(`drawing ${i} at ${seen(path)}`);
    });
    if (document.querySelectorAll(".sketch path").length !== 11) found.push("drawings missing");
    for (const rule of document.querySelectorAll<HTMLElement>(".work .rule")) {
      if (Math.abs(rule.getBoundingClientRect().width - rule.parentElement!.getBoundingClientRect().width) > 1) found.push("a line under a row");
    }
    for (const el of document.querySelectorAll(".work li, .work button > span, .steps li, .talk li, .card")) if (seen(el) < 0.99) found.push(`${el.className} ${seen(el)}`);
    return found;
  });
/** The windows with light behind them, by where they stand in the drawing. */
const lit = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll(".lamp")]
      .filter((lamp) => [...lamp.children].some((c) => Number(getComputedStyle(c).opacity) > 0.99))
      .map((lamp) => ["x", "y"].map((a) => lamp.querySelector("rect")!.getAttribute(a)).join())
      .sort(),
  );

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`drawings, lines and lamps are finished in the end, motion: ${reducedMotion}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion });
    for (const width of [320, 390, 768, 900, 1199, 1200, 1440, 2560]) {
      await page.setViewportSize({ width, height: 800 });
      const e = await putEstimate();
      await open(page, e.path);
      await through(page);
      await expect.poll(() => unfinished(page), { timeout: 8000, message: `${width}` }).toEqual([]);
      await expect.poll(async () => (await lit(page)).length, { timeout: 8000, message: `lamps at ${width}` }).toBeGreaterThan(0);
      const home = await page.evaluate(() => document.querySelectorAll(".lamp").length);
      expect((await lit(page)).length, "not every window").toBeLessThan(home);
    }
  });
}

test.describe("asked for less motion, with a mouse", () => {
  test.use(mouse);
  test("a drawing under the mouse stays whole", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const e = await putEstimate();
    await open(page, e.path);
    await through(page);
    for (const step of await page.locator(".steps li").all()) {
      await step.hover();
      expect(await unfinished(page)).toEqual([]);
    }
  });
});

test.describe("scripts switched off", () => {
  test.use({ javaScriptEnabled: false });
  test("drawings, lines and lamps stand at once", async ({ page }) => {
    const e = await putEstimate();
    await page.goto(e.path);
    for (const path of await page.locator(".sketch path").all()) {
      await expect(path).toHaveCSS("stroke-dasharray", "none");
      await expect(path).toHaveCSS("opacity", "1");
    }
    for (const rule of await page.locator(".work .rule").all()) await expect(rule).toHaveCSS("transform", "none");
    const on = await page.locator(".lamp > .mv").evaluateAll((all) => all.map((l) => getComputedStyle(l).opacity)).catch(() => null);
    if (on) expect(on.filter((o) => o === "1").length).toBeGreaterThan(0);
    await expect(page.locator(".work em").first()).toBeHidden();
  });
});

test("scripts that never come: after six seconds everything stands", async ({ page }) => {
  await page.route(/\/_next\/.*\.js/, (route) => route.abort());
  const e = await putEstimate();
  await page.goto(e.path);
  await expect.poll(() => unfinished(page), { timeout: 12_000 }).toEqual([]);
  expect((await lit(page)).length).toBeGreaterThan(0);
});

test.describe("the lamps, with a mouse", () => {
  test.use(mouse);
  test("the big window, the gable and the door are lit; another only near the mouse", async ({ page }) => {
    const e = await putEstimate();
    await open(page, e.path);
    await expect.poll(async () => (await lit(page)).length, { timeout: 8000 }).toBeGreaterThan(2);
    const home = await lit(page);
    const [x, y] = await page.evaluate((known) => {
      const dark = [...document.querySelectorAll(".lamp")].map((l) => l.querySelector("rect")!).filter((r) => !known.includes(`${r.getAttribute("x")},${r.getAttribute("y")}`));
      const { left, top, width, height } = dark[dark.length - 1].getBoundingClientRect();
      return [left + width / 2, top + height / 2];
    }, home);
    await page.mouse.move(x, y, { steps: 4 });
    await expect.poll(async () => (await lit(page)).length).toBeGreaterThan(home.length);
    await page.mouse.move(300, 60, { steps: 4 });
    await expect.poll(() => lit(page)).toEqual(home);
  });
  test("a window goes dark when the page is scrolled away under the mouse, and when the mouse leaves", async ({ page }) => {
    const e = await putEstimate();
    await open(page, e.path);
    const on = page.locator(".lamp.on");
    const [x, y] = await page.locator(".lamp rect").first().evaluate((r) => {
      const { left, top, width, height } = r.getBoundingClientRect();
      return [left + width / 2, top + height / 2];
    });
    await page.mouse.move(x, y, { steps: 3 });
    await expect(on.first()).toBeAttached();
    await page.evaluate(() => scrollTo(0, 500));
    await expect(on).toHaveCount(0);
    await page.evaluate(() => scrollTo(0, 0));
    await expect(on.first()).toBeAttached();
    // The test's mouse cannot leave the window: the browser's own word for it.
    await page.evaluate(() => document.documentElement.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" })));
    await expect(on).toHaveCount(0);
  });
  test("approved: the house of the evening has none of them", async ({ page }) => {
    const e = await putEstimate(signed);
    await open(page, e.path);
    await expect(page.locator(".house")).toBeVisible();
    await expect(page.locator(".lamp, .shine")).toHaveCount(0);
  });
});

test("the steps and the rows at rest can be read", async ({ page, browser, browserName }) => {
  test.skip(browserName !== "chromium", "the colours are the same");
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const changes of [work({}, true), { ...RUSSIAN, chat: [{ from: "client" as const, text: "Когда?", at: "2026-12-28T15:00:00Z" }] }]) {
    const e = await putEstimate(changes);
    await open(page, e.path);
    for (const width of [390, 1000, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const part of [".work", ".steps", ".talk"]) {
        await page.locator(part).evaluate((el) => scrollBy(0, el.getBoundingClientRect().top - 60));
        const all = await contrasts(page, browser, part);
        expect(all.length, `${part} at ${width}`).toBeGreaterThan(1);
        expect(all.filter(({ ratio, need }) => ratio < need), `${part} at ${width}`).toEqual([]);
      }
    }
  }
});

// ── The steps, and who is talking ─────────────────────────────────────────

test("each drawing stands inside its step and beside its words", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const changes of Object.values(LANGS)) {
    const e = await putEstimate({ ...changes, company: { name: LONG.company!.name }, chat: [{ from: "client", text: "?", at: "2026-12-28T15:00:00Z" }] });
    await open(page, e.path);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      const wrong = await page.locator(".steps li").evaluateAll((all) =>
        all.flatMap((li, i) => {
          const own = li.getBoundingClientRect();
          const words = li.querySelector("p")!.getBoundingClientRect();
          const found: string[] = [];
          for (const path of li.querySelectorAll("path")) {
            const r = path.getBoundingClientRect();
            if (r.left < own.left - 1 || r.right > own.right + 1 || r.top < own.top - 1 || r.bottom > own.bottom + 1) found.push(`step ${i + 1}: a line outside`);
            if (r.left < words.right - 1 && words.left < r.right - 1 && r.top < words.bottom - 1 && words.top < r.bottom - 1) found.push(`step ${i + 1}: a line over the words`);
          }
          if (words.right > own.right + 1 || words.bottom > own.bottom + 1) found.push(`step ${i + 1}: words outside`);
          return found;
        }),
      );
      expect(wrong, `${width}`).toEqual([]);
    }
  }
});

test("no name: no empty disc, and the words stand at the edge", async ({ page }) => {
  const e = await putEstimate({ company: { name: "" } });
  await page.goto(e.path);
  await expect(page.locator(".talk li p").first()).toBeVisible();
  await expect(page.locator(".face")).toHaveCount(0);
  const [list, words] = await page.evaluate(() => [".talk", ".talk li p"].map((s) => document.querySelector(s)!.getBoundingClientRect().left));
  expect(words).toBe(list);
});

test("the work, the steps and the messages are lists, and the steps are told in order", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  for (const list of [".work", ".steps", ".talk"]) await expect(page.locator(list)).toHaveAttribute("role", "list");
  const steps = page.locator(".steps li");
  await expect(steps).toHaveCount(3);
  for (const i of [0, 1, 2]) {
    await expect(steps.nth(i).locator("p")).toHaveText(new RegExp(`^${i + 1}\\. `));
    const { width, height } = (await steps.nth(i).locator(".sr").boundingBox())!;
    expect([width, height]).toEqual([1, 1]);
  }
});

test("initials: two words, one, Cyrillic, an apostrophe, digits, an emoji", async ({ page }) => {
  for (const [name, said] of [
    ["Whitfield Carpentry & Remodeling", "WC"],
    ["Roofs", "R"],
    ["Мастерская Орлова", "МО"],
    ["Mike's Painting", "MP"],
    ["O’Neil Roofing", "OR"],
    ["1234", "1"],
    ["🏠🔨", "🏠"],
  ]) {
    const e = await putEstimate({ company: { name } });
    await page.goto(e.path);
    await expect(page.locator(".face").first(), name).toHaveText(said);
    const [face, words] = await page.evaluate(() => [".face", ".talk li p"].map((s) => document.querySelector(s)!.getBoundingClientRect()));
    expect(face.right, name).toBeLessThanOrEqual(words.left);
    expect([face.width, face.height]).toEqual([44, 44]);
  }
});
