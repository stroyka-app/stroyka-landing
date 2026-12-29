import type { Locator, Page } from "@playwright/test";
import { expect, open, test } from "./page";
import { contrasts } from "./pixels";
import { type Changes, LONG, putEstimate, RUSSIAN, SPANISH } from "./seeds";

// What answers to the hand (css/life.css): the work, the drawings of the steps, the lamps in the house.
// And that all of it stands finished when nothing moves.

const WIDTHS = [320, 360, 390, 430, 600, 768, 899, 900, 1024, 1199, 1200, 1280, 1440, 1920, 2560];
const LANGS: Record<string, Changes> = { en: {}, ru: RUSSIAN, es: SPANISH };
const LONG_LINE = "Frame, sheathe, wrap and flash the wall, set the windows, insulate, hang and finish the drywall, then prime it for paint";
const signed = { state: "approved" as const, answer: { kind: "approved", name: "Dana Whitcomb", at: "2026-12-28T15:00:00Z", by_phone: false } };
const mouse = { hasTouch: false, isMobile: false, viewport: { width: 1280, height: 800 } };

/** A changed estimate: one long new line, one short new one, two lines taken away. */
const work = (changes: Changes, prices: boolean): Changes => ({
  ...changes,
  was: { new: ["long", "b"], removed: [LONG_LINE, "Paint"], total_with_tax: 12000 },
  snapshot: {
    ...changes.snapshot,
    per_line: prices,
    work: [{ id: "long", text: LONG_LINE }, ...(changes.snapshot?.work ?? [{ id: "b", text: "Install 14 new cabinets" }, { id: "d", text: "Tile" }])].map((l) => ({
      ...l,
      ...(prices ? { price: 1151515.15 } : {}),
    })),
  },
});

/** Everything that moves has come into view once. */
async function through(page: Page) {
  const all = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = page.viewportSize()!.height / 2;
  for (let y = 0; y <= all; y += step) {
    await page.evaluate((to) => scrollTo(0, to), y);
    await page.waitForTimeout(60);
  }
}

// ── The work ──────────────────────────────────────────────────────────────

for (const [lang, changes] of Object.entries(LANGS)) {
  for (const prices of [true, false]) {
    test(`${lang}, ${prices ? "with" : "without"} prices: a row holds its words, its price and its mark at every width`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      const e = await putEstimate(work(changes, prices));
      await open(page, e.path);
      await expect(page.locator(".work mark")).toHaveCount(2);
      await expect(page.locator(".work .off")).toHaveCount(2);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 800 });
        const wrong = await page.evaluate(() => {
          const found: string[] = [];
          if (document.documentElement.scrollWidth > innerWidth) found.push("sideways scroll");
          const list = document.querySelector(".work")!.getBoundingClientRect();
          for (const li of document.querySelectorAll(".work li")) {
            const parts = [...li.querySelectorAll("bdi, mark, b, em, .off > span")].filter((p) => getComputedStyle(p).opacity !== "0");
            const boxes = parts.map((p) => ({ name: `${p.tagName} ${p.textContent?.slice(0, 12)}`, r: p.getBoundingClientRect() }));
            const own = li.getBoundingClientRect();
            boxes.forEach(({ name, r }, i) => {
              if (r.left < list.left - 1 || r.right > list.right + 1 || r.top < own.top - 1 || r.bottom > own.bottom + 1) found.push(`outside: ${name}`);
              for (const { name: other, r: o } of boxes.slice(i + 1)) {
                if (r.left < o.right - 1 && o.left < r.right - 1 && r.top < o.bottom - 1 && o.top < r.bottom - 1) found.push(`${name} over ${other}`);
              }
            });
          }
          return found;
        });
        expect(wrong, `${width}`).toEqual([]);
      }
    });
  }
}

test.describe("the work, with a mouse", () => {
  test.use(mouse);
  const row = (page: Page, i: number) => page.locator(".work li").nth(i);
  const pill = (li: Locator) => li.locator("em");
  const shown = (li: Locator) => pill(li).evaluate((p) => Number(getComputedStyle(p).opacity));
  /** Words, prices and marks of any row that lie under the pill of this one. */
  const covered = (li: Locator) =>
    li.evaluate((own) => {
      const p = own.querySelector("em")!.getBoundingClientRect();
      const range = document.createRange();
      return [...document.querySelectorAll(".work bdi, .work b, .work mark, .work .off span, .work .err, .tax, .out h3, h2")].flatMap((el) => {
        range.selectNodeContents(el);
        return [...range.getClientRects()].some((r) => r.left < p.right && p.left < r.right && r.top < p.bottom && p.top < r.bottom) ? [el.textContent] : [];
      });
    });

  for (const [lang, changes] of Object.entries(LANGS)) {
    test(`${lang}: the pill to ask shows under the mouse and for the keyboard, and covers no words`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const e = await putEstimate(work(changes, true));
      await open(page, e.path);
      const rows = await page.locator(".work li:not(.off)").count();
      for (const width of [600, 900, 1100, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        await page.mouse.move(2, 2);
        for (let i = 0; i < rows; i++) {
          expect(await shown(row(page, i)), `${width}, at rest`).toBe(0);
          await row(page, i).locator("bdi").hover();
          expect(await shown(row(page, i)), `${width}`).toBe(1);
          expect(await covered(row(page, i)), `row ${i} at ${width}`).toEqual([]);
        }
        await page.mouse.move(2, 2);
      }
      await page.locator(".work li button").first().focus();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Shift+Tab");
      if (await row(page, 0).locator("button").evaluate((b) => b.matches(":focus-visible"))) expect(await shown(row(page, 0))).toBe(1);
    });
  }

  test("the whole pill can be pressed, and belongs to its own row", async ({ page }) => {
    const e = await putEstimate();
    await open(page, e.path);
    const first = row(page, 0);
    await first.locator("bdi").hover();
    await expect.poll(() => shown(first)).toBe(1);
    await expect.poll(() => pill(first).evaluate((p) => getComputedStyle(p).transform)).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
    const box = (await pill(first).boundingBox())!;
    // Its lower half lies over the next row.
    await page.mouse.move(box.x + box.width / 2, box.y + 4, { steps: 8 });
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - 4, { steps: 8 });
    await page.waitForTimeout(300);
    expect(await shown(first)).toBe(1);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height - 4);
    await expect(first.locator("button").first()).toHaveAttribute("aria-expanded", "true");
    await expect.poll(() => shown(first), "nothing to offer while it is open").toBe(0);
    await first.locator("textarea").hover();
    expect(await shown(first)).toBe(0);
    await first.locator("button").first().focus();
    expect(await shown(first)).toBe(0);
  });

  test("the words that slide under the mouse do not run into their mark", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const e = await putEstimate({ was: { new: ["a"], removed: [] } });
    await open(page, e.path);
    const gap = () => row(page, 0).evaluate((li) => li.querySelector("mark")!.getBoundingClientRect().left - li.querySelector("bdi")!.getBoundingClientRect().right);
    const atRest = await gap();
    await row(page, 0).locator("bdi").hover();
    expect(await gap()).toBeCloseTo(atRest, 0);
    expect(atRest).toBeGreaterThan(5);
  });

  test("the other rows step back, but not from the one that is open", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const e = await putEstimate();
    await open(page, e.path);
    const opacity = (i: number) => row(page, i).evaluate((li) => Number(getComputedStyle(li).opacity));
    expect(await opacity(3)).toBe(1);
    await row(page, 1).locator("button").click();
    await row(page, 0).locator("bdi").hover();
    expect([await opacity(0), await opacity(1), await opacity(3)]).toEqual([1, 1, 0.42]);
    await page.mouse.move(2, 2);
    expect(await opacity(3)).toBe(1);
  });
});

test("with a finger: no row steps back, the round button always stands there", async ({ page, browserName }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const e = await putEstimate();
  await open(page, e.path);
  test.skip(await page.evaluate(() => matchMedia("(hover: hover)").matches), `${browserName} plays no finger`);
  await page.locator(".work li button").first().tap();
  for (const li of await page.locator(".work li").all()) {
    await expect(li).toHaveCSS("opacity", "1");
    await expect(li.locator("em")).toHaveCSS("opacity", "1");
  }
});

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
