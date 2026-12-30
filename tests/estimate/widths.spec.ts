import type { Page } from "@playwright/test";
import { expect, open, test } from "./page";
import { type Changes, LONG, putEstimate, RUSSIAN, SPANISH } from "./seeds";

// Text at every width: no word of ours breaks inside, a typed one only when it is longer than its
// line, nothing is cut, lies over something else or stands outside its card.

const WIDTHS = [320, 344, 360, 375, 390, 414, 430, 600, 768, 834, 899, 900, 1024, 1180, 1280, 1366, 1440, 1512, 1600, 1680, 1728, 1920, 2560];
const signed = { state: "approved" as const, answer: { kind: "approved", name: "Dana Whitcomb", at: "2026-12-28T15:00:00Z", by_phone: false } };
const byPhone = { state: "approved" as const, answer: { ...signed.answer, at: "2026-12-28T12:00:00Z", by_phone: true } };
const LANGS: Record<string, Changes> = { en: {}, ru: RUSSIAN, es: SPANISH };
const TITLES: Record<string, string> = {
  short: "Deck",
  words: "Реконструкция и водоснабжение",
  long: LONG.snapshot!.title!,
  "capital EN": "WHOLE HOUSE WATERPROOFING",
  "capital RU": "ГИДРОИЗОЛЯЦИЯ ФУНДАМЕНТА",
  "capital ES": "REMODELACIÓN DE COCINA",
  "M and W": "WWMMWWMMWW mmwwmmwwmmww",
  emoji: "🏠🔨🪚🚿🛁🪟🚪👨‍👩‍👧❤️🇺🇸 Deck",
  "older emoji": "⌛⌚⏰⌛⌚⏰⌛⌚⏰⌛",
  "double letters": "ÆŒÆŒÆŒÆŒÆŒ ǅǅǅǅǅǅǅǅ æœæœæœæœæœæœ",
  chinese: "厨房翻新和浴室防水工程项目",
  word: "Abschlussbeschichtungsarbeitenverzeichnisse",
};

/** Words that go over two lines although their own line would hold them; and any of ours that do. */
const broken = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    const walk = document.createTreeWalker(document.querySelector(".page")!, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (walk.nextNode()) {
      const node = walk.currentNode as Text;
      const el = node.parentElement!;
      if (el.closest(".sr, svg, noscript, textarea, .dg") || !el.checkVisibility()) continue;
      for (const { 0: word, index } of node.data.matchAll(/[^\s-]+/g)) {
        range.setStart(node, index);
        range.setEnd(node, index + word.length);
        const tops = new Set([...range.getClientRects()].filter((r) => r.width > 0.5).map((r) => Math.round(r.top)));
        if (tops.size < 2) continue;
        const typed = !!el.closest("bdi, h1, .lab, dd");
        const probe = document.createElement("span");
        probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap";
        probe.textContent = word;
        // A title gets smaller first, down to 24px. Only what is too wide even then may break.
        if (el.closest("h1")) probe.style.fontSize = `${Math.min(24, parseFloat(getComputedStyle(el).fontSize))}px`;
        el.append(probe);
        const wide = probe.getBoundingClientRect().width;
        probe.remove();
        let block = el;
        while (/inline|contents/.test(getComputedStyle(block).display)) block = block.parentElement!;
        const own = getComputedStyle(block);
        const room = block.clientWidth - parseFloat(own.paddingLeft) - parseFloat(own.paddingRight);
        const ours = !typed || !!el.closest(".done h1");
        if (ours || wide <= room) found.push(`${word} (${Math.round(wide)} in ${Math.round(room)})`);
      }
    }
    return found;
  });

/** Sideways scroll, text outside its box, parts of the header over each other. */
const misplaced = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) found.push("sideways scroll");
    const box = (s: string) => {
      const el = [...document.querySelectorAll<HTMLElement>(s)].find((e) => e.checkVisibility());
      return el?.getBoundingClientRect();
    };
    const inside = (a: string, b: string) => {
      const [x, y] = [box(a), box(b)];
      if (x && y && (x.left < y.left - 1 || x.right > y.right + 1 || x.top < y.top - 1 || x.bottom > y.bottom + 1)) found.push(`${a} outside ${b}`);
    };
    const apart = (a: string, b: string) => {
      const [x, y] = [box(a), box(b)];
      if (x && y && x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) found.push(`${a} over ${b}`);
    };
    for (const part of [".price .roll", ".lab", ".when", ".act"]) inside(`.card ${part}`, ".card");
    for (const part of [".price", ".lab", ".sigd", ".by"]) inside(`.deed ${part}`, ".deed");
    for (const part of ["h1", "dl", ".say", ".deed", ".keep"]) inside(`.hero ${part}`, ".hero");
    apart(".top b", ".call");
    apart(".top", ".head h1");
    apart(".top", ".fin");
    apart(".head", ".card");
    apart(".head h1", ".house");
    apart(".head dl", ".house");
    apart(".fin", ".house");
    apart(".say", ".deed");
    apart(".body", "footer");
    // The label of a button; the button's own light is larger than it.
    for (const label of document.querySelectorAll<HTMLElement>(".pull > span")) {
      const [x, y] = [label.getBoundingClientRect(), label.parentElement!.getBoundingClientRect()];
      if (label.checkVisibility() && (x.left < y.left - 1 || x.right > y.right + 1 || x.bottom > y.bottom + 1)) found.push(`cut: ${label.textContent}`);
    }
    for (const el of document.querySelectorAll<HTMLElement>("h1, h2, .rise, .price, footer a, footer button, footer b")) {
      if (el.checkVisibility() && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== "inline") found.push(`cut: ${el.className || el.tagName} ${el.textContent?.slice(0, 30)}`);
    }
    return found;
  });

async function look(page: Page, changes: Changes, name: string, heights: number[]) {
  const e = await putEstimate(changes);
  await open(page, e.path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const found: string[] = [];
  for (const width of WIDTHS) {
    for (const height of heights) {
      await page.setViewportSize({ width, height });
      found.push(...[...(await broken(page)), ...(await misplaced(page))].map((what) => `${width} x ${height}: ${what}`));
    }
  }
  expect.soft(found, name).toEqual([]);
}

test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: "reduce" }));

for (const [lang, changes] of Object.entries(LANGS)) {
  test(`${lang}: open, approved, by phone, declined, expired`, async ({ page }) => {
    test.setTimeout(120_000);
    await look(page, changes, "open", [600, 900]);
    await look(page, { ...changes, ...signed }, "approved", [600, 900, 1300]);
    await look(page, { ...changes, ...byPhone }, "by phone", [600, 900]);
    await look(page, { ...changes, state: "declined" }, "declined", [800]);
    await look(page, { ...changes, state: "expired" }, "expired", [800]);
  });
}

for (const [name, title] of Object.entries(TITLES)) {
  test(`a ${name} title, everything else long`, async ({ page }) => {
    test.setTimeout(120_000);
    const changes: Changes = { ...LONG, snapshot: { ...LONG.snapshot, title, work: LONG.snapshot!.work!.slice(0, 4) } };
    await look(page, changes, "open", [640, 1000]);
    await look(page, { ...changes, ...signed }, "approved", [640, 1000]);
  });
}

test("browser zoom of 200 %: half the window, twice the points", async ({ browser, baseURL }) => {
  for (const changes of [{}, LONG, { ...RUSSIAN, ...byPhone }]) {
    const e = await putEstimate(changes);
    for (const [width, height] of [[512, 384], [640, 400], [720, 450], [960, 540]]) {
      const page = await browser.newPage({ baseURL, viewport: { width, height }, deviceScaleFactor: 2, reducedMotion: "reduce" });
      await page.goto(e.path);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      expect([...(await broken(page)), ...(await misplaced(page))], `${width} x ${height}`).toEqual([]);
      await page.close();
    }
  }
});

// The language comes from the browser: a header set by the test would lose to the browser's own.
for (const locale of ["en-US", "ru-RU", "es-MX"]) {
  test.describe(locale, () => {
    test.use({ locale });
    test("the two pages without an estimate", async ({ page }) => {
      const e = await putEstimate();
      await e.nextRead("down");
      for (const path of [`/e/${"x".repeat(43)}`, e.path]) {
        await page.goto(path);
        await expect(page.locator("html")).toHaveAttribute("lang", locale.slice(0, 2));
        await expect(page.locator(".gone h1")).toBeVisible();
        for (const width of WIDTHS) {
          await page.setViewportSize({ width, height: 700 });
          expect(await broken(page), `${width}`).toEqual([]);
          expect(await misplaced(page), `${width}`).toEqual([]);
        }
      }
    });
  });
}

test("at the end of the page nothing lies behind the bar, also with an error in it", async ({ page }) => {
  const e = await putEstimate(LONG);
  await open(page, e.path);
  const gap = () =>
    page.evaluate(() => {
      scrollTo(0, 1e6);
      const bar = document.querySelector(".bar")!.getBoundingClientRect().top;
      return bar - document.querySelector("footer .wm")!.getBoundingClientRect().bottom;
    });
  for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    expect(await gap(), `${width}`).toBeGreaterThan(14);
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator(".bar .go").click();
  await page.getByRole("button", { name: "Type it instead" }).click();
  await e.next("down");
  await page.locator(".panel .go").click();
  await expect(page.locator(".panel").getByRole("alert").filter({ hasText: "Not sent" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".bar .err")).toBeVisible();
  expect(await gap(), "with an error").toBeGreaterThan(14);
});
