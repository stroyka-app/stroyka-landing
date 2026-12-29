import type { Page } from "@playwright/test";
import { expect, open, test } from "./page";
import { putEstimate, RUSSIAN, SPANISH } from "./seeds";

// The end of the page: the contractor, our links, the maker. The private code must never leave.

const footer = "footer";
const signed = { state: "approved" as const, answer: { kind: "approved", name: "Dana Whitcomb", at: "2026-12-28T15:00:00Z", by_phone: false } };

for (const [lang, changes, prefix, words] of [
  ["en", {}, "", ["Privacy", "Terms", "Made with Stroyka"]],
  ["ru", RUSSIAN, "/ru", ["Конфиденциальность", "Условия", "Сделано в Stroyka"]],
  ["es", SPANISH, "/es", ["Privacidad", "Términos", "Hecho con Stroyka"]],
] as const) {
  test(`${lang}: our links in the page's language, a new tab, and nothing told about this page`, async ({ page }) => {
    for (const state of [{}, signed]) {
      const e = await putEstimate({ ...changes, ...state });
      await open(page, e.path);
      const links = page.locator(".ln a");
      await expect(links).toHaveText([words[0], words[1]]);
      for (const [i, to] of ["privacy", "terms"].entries()) {
        await expect(links.nth(i)).toHaveAttribute("href", `${prefix}/${to}`);
        await expect(links.nth(i)).toHaveAttribute("target", "_blank");
        await expect(links.nth(i)).toHaveAttribute("rel", "noopener noreferrer");
      }
      await expect(page.locator(".wm")).toBeVisible();
    }
  });

  test(`${lang}: who made it is read aloud once`, async ({ page }) => {
    const e = await putEstimate(changes);
    await open(page, e.path);
    const aloud = await page.locator(footer).ariaSnapshot();
    expect(aloud.match(/stroyka/gi)).toHaveLength(1);
    expect(aloud).toContain(words[2]);
  });
}

test("the website opens without the code: no referrer, no opener", async ({ page, context }) => {
  const e = await putEstimate();
  await open(page, e.path);
  // The website itself calls other hosts; here only what it is told counts.
  await context.route("**/*", (route) =>
    new URL(route.request().url()).pathname === "/privacy" ? route.fulfill({ contentType: "text/html", body: "<title>privacy</title>" }) : route.continue(),
  );
  const [asked, opened] = await Promise.all([
    context.waitForEvent("request", (r) => new URL(r.url()).pathname === "/privacy"),
    context.waitForEvent("page"),
    page.locator(".ln a").first().click(),
  ]);
  expect((await asked.allHeaders()).referer).toBeUndefined();
  await opened.waitForLoadState();
  expect(await opened.evaluate(() => [document.referrer, window.opener])).toEqual(["", null]);
});

test("phone and email: links when they can be used, text when not, nothing when not given", async ({ page }) => {
  const ways = page.locator(".ways a, .ways span");
  const both = await putEstimate({ company: { name: "Whitfield Carpentry", phone: "(512) 555-0190 ext 4", email: "a+b@example.com" } });
  await open(page, both.path);
  await expect(page.locator("footer .co")).toHaveText("Whitfield Carpentry");
  await expect(ways).toHaveCount(2);
  await expect(ways.nth(0)).toHaveAttribute("href", "tel:5125550190,4");
  await expect(ways.nth(1)).toHaveAttribute("href", "mailto:a%2Bb@example.com");
  const odd = await putEstimate({ company: { name: "W", phone: "ask Dana", email: "x?cc=evil@example" } });
  await open(page, odd.path);
  await expect(page.locator(".ways a")).toHaveCount(0);
  await expect(ways).toHaveText(["ask Dana", "x?cc=evil@example"]);
  const none = await putEstimate({ company: { name: "W", phone: undefined, email: undefined, address: undefined } });
  await open(page, none.path);
  await expect(ways).toHaveCount(0);
});

const LONG_NAME = "Christopher Montgomery-Featherstonehaugh and Daughters General Contracting LLC";
const WIDE = [900, 1024, 1180, 1280, 1440, 1680, 1920, 2560];

test("our name: as wide as the page's text at every size, one of the two forms, and not on the copy", async ({ page }) => {
  await page.addInitScript(() => void (window.print = () => undefined));
  for (const changes of [{}, RUSSIAN, SPANISH]) {
    const e = await putEstimate(changes);
    await open(page, e.path);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    for (const width of [320, 390, 768, 899, ...WIDE]) {
      await page.setViewportSize({ width, height: 800 });
      const { left, right, line, forms, over, end } = await page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        const letters = [...document.querySelectorAll(".wide-mark span")].map((l) => l.getBoundingClientRect());
        const wide = document.querySelector(".wide-mark")!.checkVisibility();
        const text = box(".wm text");
        return {
          left: wide ? letters[0].left : text.left,
          right: wide ? letters[letters.length - 1].right : text.right,
          line: { left: box(".cols").left, right: box(".cols").right },
          forms: [".wm", ".wide-mark"].filter((s) => document.querySelector(s)!.checkVisibility()),
          over: document.documentElement.scrollWidth - innerWidth,
          end: document.documentElement.scrollHeight - (box("footer").bottom + scrollY),
        };
      });
      expect(forms, `${width}`).toEqual([width < 900 ? ".wm" : ".wide-mark"]);
      const length = line.right - line.left;
      // The boxes of the letters reach a little further than their ink.
      expect(Math.abs(left - line.left) / length, `left at ${width}`).toBeLessThan(0.012);
      expect(Math.abs(right - line.right) / length, `right at ${width}`).toBeLessThan(0.012);
      expect(over, `sideways at ${width}`).toBeLessThanOrEqual(0);
      expect(Math.abs(end), `below the footer at ${width}`).toBeLessThanOrEqual(1);
    }
  }
  const e = await putEstimate();
  await page.goto(`${e.path}/copy`);
  await expect(page.locator(".wm, .wide-mark, .ln")).toHaveCount(0);
});

test("on a wide window: three columns, whatever the contractor gave", async ({ page }) => {
  const phone = "(512) 555-0190";
  const email = "christopher.montgomery-featherstonehaugh@general-contracting-and-daughters.example.com";
  const companies = [
    { name: LONG_NAME, phone, email },
    { name: "Abschlussbeschichtungsarbeitenverzeichnisse", phone, email },
    { name: "W", phone: undefined, email },
    { name: "W", phone, email: undefined },
    { name: LONG_NAME, phone: undefined, email: undefined },
  ];
  for (const changes of [{}, RUSSIAN, SPANISH]) {
    for (const company of companies) {
      const e = await putEstimate({ ...changes, company });
      await open(page, e.path);
      for (const width of WIDE) {
        await page.setViewportSize({ width, height: 800 });
        const found = await page.evaluate(() => {
          const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
          const [cols, co, ways, ln] = [".cols", "footer .co", ".ways", ".ln"].map(box);
          const wrong: string[] = [];
          if (document.documentElement.scrollWidth > innerWidth) wrong.push("sideways scroll");
          if (co.right > ways.left || ways.right > ln.left) wrong.push("columns over each other");
          if (ln.right > cols.right + 1) wrong.push("links outside");
          if (Math.max(co.bottom, ways.bottom, ln.bottom) > cols.bottom) wrong.push("lower than the line");
          for (const el of document.querySelectorAll<HTMLElement>("footer .co, .ways > *, .ln > *")) if (el.scrollWidth > el.clientWidth + 1) wrong.push(`cut: ${el.textContent}`);
          return wrong;
        });
        expect(found, `${company.name.slice(0, 12)} ${company.email ? "email" : ""} at ${width}`).toEqual([]);
      }
    }
  }
});

test("what can be pressed is underlined, what is only said is not", async ({ page }) => {
  const line = (selector: string) => page.locator(selector).evaluateAll((all) => all.map((el) => getComputedStyle(el).textDecorationLine));
  const e = await putEstimate({ company: { name: "W", phone: "ask Dana", email: "office@example.com" } });
  await open(page, e.path);
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await line("footer a, footer button")).toEqual(["underline", "underline", "underline", "underline"]);
    expect(await line("footer .mk, footer .co, .ways > span")).toEqual(["none", "none", "none"]);
  }
});

test.describe("with a mouse", () => {
  test.use({ hasTouch: false, isMobile: false, viewport: { width: 1280, height: 800 } });
  const weights = (page: Page) => page.locator(".wide-mark span").evaluateAll((all) => all.map((l) => Number(/"wght" (\d+)/.exec(getComputedStyle(l).fontVariationSettings)?.[1])));

  test("the letters swell near it, stay on the page and go back", async ({ page }) => {
    const e = await putEstimate();
    await open(page, e.path);
    await page.evaluate(() => scrollTo(0, 1e6));
    const letters = page.locator(".wide-mark span");
    for (const i of [0, 3, 6]) {
      const box = (await letters.nth(i).boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await expect.poll(async () => (await weights(page))[i]).toBeGreaterThan(800);
      const places = await letters.evaluateAll((all) => all.map((l) => l.getBoundingClientRect()).map(({ left, right }) => [left, right]));
      expect(Math.min(...places.flat())).toBeGreaterThanOrEqual(0);
      expect(Math.max(...places.flat())).toBeLessThanOrEqual(1280);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
    await page.mouse.move(640, 5);
    await expect.poll(async () => Math.max(...(await weights(page)))).toBeLessThan(230);
  });

  test("they stand still for who asked for less motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const e = await putEstimate();
    await open(page, e.path);
    await page.evaluate(() => scrollTo(0, 1e6));
    const box = (await page.locator(".wide-mark").boundingBox())!;
    await page.mouse.move(box.x + 200, box.y + 80);
    await page.waitForTimeout(400);
    expect(new Set(await weights(page))).toEqual(new Set([220]));
  });
});

test("a long word in the name breaks only where its column is too narrow for it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const e = await putEstimate({ company: { name: LONG_NAME, email: "christopher.montgomery@featherstonehaugh-and-daughters.example.com" } });
  await open(page, e.path);
  for (const width of [900, 960, 1024, 1100, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    const { lines, wide } = await page.locator("footer .co").evaluate((co) => {
      const walk = document.createTreeWalker(co, NodeFilter.SHOW_TEXT);
      const node = walk.nextNode() as Text;
      const range = document.createRange();
      const at = node.data.indexOf("Featherstonehaugh");
      range.setStart(node, at);
      range.setEnd(node, at + 17);
      return { lines: new Set([...range.getClientRects()].filter((r) => r.width > 0.5).map((r) => Math.round(r.top))).size, wide: document.documentElement.scrollWidth - innerWidth };
    });
    expect(lines, `${width}`).toBe(1);
    expect(wide, `${width}`).toBeLessThanOrEqual(0);
  }
});
