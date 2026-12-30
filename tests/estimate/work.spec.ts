import type { Locator, Page } from "@playwright/test";
import { expect, open, test } from "./page";
import { type Changes, LONG_LINE, putEstimate, RUSSIAN, SPANISH, work } from "./seeds";

// The work, line by line (Work.tsx, css/life.css): every width, and what answers to the mouse.

const WIDTHS = [320, 360, 390, 430, 600, 768, 899, 900, 1024, 1199, 1200, 1280, 1440, 1920, 2560];
const LANGS: Record<string, Changes> = { en: {}, ru: RUSSIAN, es: SPANISH };
const mouse = { hasTouch: false, isMobile: false, viewport: { width: 1280, height: 800 } };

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
        // Two lines of it would be a torn word.
        for (const height of await page.locator(".work .off > span").evaluateAll((all) => all.map((s) => s.getBoundingClientRect().height))) expect(height, `${width}`).toBeLessThan(25);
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
      return [...document.querySelectorAll(".work bdi, .work b, .work mark, .work .off span, .work .err, .out h3, h2")].flatMap((el) => {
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

  test("the pill never lies on what a line tells about a question that failed", async ({ page }) => {
    const e = await putEstimate();
    await open(page, e.path);
    const first = row(page, 0);
    await first.locator("button").first().click();
    await first.locator("textarea").fill("Which color?");
    await e.next("down");
    await first.locator(".send").click();
    await expect(first.locator(".err")).toBeVisible();
    await first.locator("button").first().click();
    await expect(first.locator(".fold")).toHaveCount(0);
    await expect(first.locator("> .err")).toBeVisible();
    for (const width of [600, 900, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const i of [0, 1]) {
        await row(page, i).locator("bdi").hover();
        await page.waitForTimeout(450);
        if ((await shown(row(page, i))) > 0) expect(await covered(row(page, i)), `row ${i} at ${width}`).toEqual([]);
      }
    }
    await first.locator("bdi").hover();
    await page.waitForTimeout(450);
    expect(await shown(first)).toBe(0);
    await first.locator("button").first().click();
    await expect(first.locator("textarea"), "the row still opens").toBeVisible();
  });

  test("a removed line has the size and the line of its neighbours, struck through and quieter", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const e = await putEstimate({ was: { new: [], removed: ["Paint the wall", LONG_LINE] } });
    await open(page, e.path);
    for (const width of [390, 768, 900, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      const [off, own] = await page.evaluate(() =>
        [".work .off", ".work li:not(.off) > button"].map((s) => {
          const el = document.querySelector(s)!;
          const { fontSize, lineHeight, fontFamily, letterSpacing, paddingTop, paddingBottom, color } = getComputedStyle(el);
          const rule = el.closest("li")!.querySelector(".rule")!.getBoundingClientRect();
          return { look: { fontSize, lineHeight, fontFamily, letterSpacing, paddingTop, paddingBottom, rule: [rule.width, rule.height] }, color };
        }),
      );
      expect(off.look, `${width}`).toEqual(own.look);
      expect(off.color).not.toBe(own.color);
      await expect(page.locator(".work .off del").first()).toHaveCSS("text-decoration-line", "line-through");
      // A stroke does not go through a box of its own.
      await expect(page.locator(".work .off bdi").first()).toHaveCSS("display", "inline");
    }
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

for (const [lang, changes, word] of [["en", {}, "Included"], ["ru", RUSSIAN, "Включено"], ["es", SPANISH, "Incluido"]] as const) {
  test(`${lang}: a line priced at nothing says so in a word, on the page and on the copy`, async ({ page }) => {
    const lines = [{ id: "a", text: "Part a", price: 9500 }, { id: "b", text: "Part b", price: 0 }];
    const e = await putEstimate({ ...changes, snapshot: { ...("snapshot" in changes ? changes.snapshot : {}), per_line: true, work: lines } });
    await open(page, e.path);
    await expect(page.locator(".work li").nth(0).locator("b")).toContainText("9");
    await expect(page.locator(".work li").nth(1).locator("b")).toHaveText(word);
    await page.goto(`${e.path}/copy`);
    await expect(page.locator("tbody tr").nth(1).locator("td").nth(1)).toHaveText(word);
  });
}
