import type { Page } from "@playwright/test";
import { parse } from "acorn";
import { tooNew } from "./oldCss";
import { approveButton, approved, dialog, expect, open, sign, test } from "./page";
import { putEstimate, SIGNATURE } from "./seeds";

// Safari 15.0, the oldest the page is made for. One thing it cannot read stops a whole file, and with
// it the page. What it knows: MDN's browser-compat-data, looked up 2026-12-29.

/** Every script of a page, those it names for later included. */
async function scriptsOf(page: Page, path: string): Promise<{ name: string; code: string }[]> {
  const html = await (await page.request.get(path)).text();
  const names = [...new Set(html.match(/static\/chunks\/[^"'\\\s?]+\.js/g))];
  return Promise.all(names.map(async (name) => ({ name, code: await (await page.request.get(`/_next/${name}`)).text() })));
}

/** What Safari 15.0 cannot read in this file, or null. */
function unreadable(code: string): string | null {
  // 16.4. Looked for as text, so that one inside new RegExp("...") is found too.
  const behind = /\(\?<[=!]/.exec(code);
  if (behind) return `lookbehind: ${code.slice(Math.max(0, behind.index - 40), behind.index + 40)}`;
  let found: string | null = null;
  try {
    // ES2022 is what 15.0 reads, less the static blocks (16.4). Newer regular expressions (the v
    // flag, 17; modifiers, 26) and newer syntax are errors here.
    parse(code, {
      ecmaVersion: 2022,
      sourceType: "script",
      allowReturnOutsideFunction: true,
      onToken: (() => {
        let last = "";
        return (token: { value?: unknown; type: { label: string } }) => {
          if (last === "static" && token.type.label === "{") found = "static block";
          last = String(token.value ?? token.type.label);
        };
      })(),
    });
  } catch (e) {
    return String(e);
  }
  return found;
}

test("the check itself finds what Safari 15.0 cannot read", () => {
  for (const no of ["/(?<=a)b/", "/(?<!a)b/", 'new RegExp("(?<=a)")', "/[a--b]/v", "/(?i:a)/", "class A { static { f() } }", "using x = y"]) {
    expect(unreadable(no), no).not.toBeNull();
  }
  for (const yes of ["/(?<x>a)\\k<x>/u", "/\\p{L}/u", "/a/d", "a?.b ?? c", "a ||= b", "class A { #x = 1; static y = 2; has(o) { return #x in o } }"]) {
    expect(unreadable(yes), yes).toBeNull();
  }
});

test("every script of the page and of the copy can be read by Safari 15.0", async ({ page }) => {
  const e = await putEstimate();
  for (const path of [e.path, `${e.path}/copy`]) {
    const scripts = await scriptsOf(page, path);
    expect(scripts.some((s) => /\/e\/.*page-/.test(decodeURIComponent(s.name))), "the page's own script").toBe(true);
    for (const { name, code } of scripts) expect(unreadable(code), name).toBeNull();
  }
});

test("the check of stylesheets finds what Safari 15.0 would drop", () => {
  const no = [
    ".a { height: 100svh }",
    ".a { min-height: calc(100dvh - 1px) }",
    "@supports (height: 100svh) { .a { height: 100svh } }",
    ".a { overflow-wrap: anywhere }",
    ".a { appearance: none }",
    ".a { overflow: clip }",
    ".a { translate: 1px }",
    ".a { color: color-mix(in srgb, red, blue) }",
    ".a:has(.b) { color: red }",
    ".a:hover, .a:focus-visible { color: red }",
    ".a { &:hover { color: red } }",
    "@layer x { .a { color: red } }",
    "@container (min-width: 1px) { .a { color: red } }",
    "@media (width >= 900px) { .a { color: red } }",
  ];
  for (const css of no) expect(tooNew(css), css).not.toEqual([]);
  const yes = [
    ".a { height: 100vh } @supports (height: 100svh) { .a { height: 100svh } }",
    ".a:focus-visible { outline: 0 }",
    ".a { word-break: break-word; overflow-wrap: anywhere; text-wrap: balance }",
    "@container (max-height: 39px) { .house { visibility: hidden } }",
  ];
  for (const css of yes) expect(tooNew(css), css).toEqual([]);
});

test("the page and the copy need nothing in their stylesheets that Safari 15.0 drops", async ({ page }) => {
  const e = await putEstimate();
  for (const path of [e.path, `${e.path}/copy`]) {
    const html = await (await page.request.get(path)).text();
    const names = [...new Set(html.match(/static\/css\/[^"'\\\s?]+\.css/g))];
    const sheets = await Promise.all(names.map(async (name) => ({ name, css: await (await page.request.get(`/_next/${name}`)).text() })));
    expect(sheets.some((s) => s.css.includes("--screen:100vh")), "the page's own stylesheet").toBe(true);
    for (const { name, css } of sheets) expect(tooNew(css), name).toEqual([]);
  }
});

/** Takes away what came after 15.0: functions, `inert`, svh and container queries. */
async function makeOld(page: Page) {
  await page.addInitScript(() => {
    const drop = (from: object, ...names: string[]) => names.forEach((name) => delete (from as Record<string, unknown>)[name]);
    drop(Array.prototype, "at", "findLast", "findLastIndex", "toSorted", "toReversed", "toSpliced", "with");
    drop(String.prototype, "at", "isWellFormed", "toWellFormed");
    drop(Object, "hasOwn", "groupBy");
    drop(Promise, "withResolvers", "try");
    drop(AbortSignal, "timeout", "any");
    drop(Crypto.prototype, "randomUUID");
    drop(window, "structuredClone", "requestIdleCallback", "scheduler", "navigation");
    drop(HTMLElement.prototype, "inert");
    drop(Document.prototype, "startViewTransition");
    const set = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name, value) {
      set.call(this, name === "inert" ? "data-would-be-inert" : name, value);
    };
  });
  await page.route(/\.css(\?|$)/, async (route) => {
    const res = await route.fetch();
    const css = (await res.text()).replace(/(\d)svh/g, "$1nope").replace(/@container/g, "@nope").replace(/overflow-wrap:anywhere/g, "overflow-wrap:nope");
    await route.fulfill({ response: res, body: css });
  });
}

test("without what came after Safari 15.0: read, ask, sign, approve", async ({ page }) => {
  await makeOld(page);
  const e = await putEstimate();
  await open(page, e.path);
  await page.locator(".work li").filter({ hasText: "Tile backsplash" }).getByRole("button").first().click();
  await page.locator(".work textarea").fill("Which color?");
  await page.locator(".work .send").click();
  await expect(page.locator(".talk .me")).toContainText("Which color?");

  // Without inert the panel still keeps the keyboard and the taps, and gives the keyboard back.
  const notNow = page.getByRole("button", { name: "Not now" });
  await notNow.focus();
  await page.keyboard.press("Enter");
  await expect(dialog(page)).toBeVisible();
  await expect(page.locator("[inert]")).toHaveCount(0);
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press(i % 3 === 2 ? "Shift+Tab" : "Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest(".panel"))).toBe(true);
  }
  expect(await page.evaluate(() => !document.elementFromPoint(195, 20)?.closest(".page"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(notNow).toBeFocused();

  await sign(page);
  await approveButton(page).click();
  await expect(approved(page).first()).toBeVisible();
  await expect(page.locator(".moment")).toHaveCount(0, { timeout: 8000 });
  expect((await e.calls("approve"))[0].signature).toHaveLength(SIGNATURE.length);
});

test("without svh and container queries the page stands as it does with them", async ({ page, browser, baseURL }) => {
  const e = await putEstimate();
  const old = await browser.newPage({ baseURL, viewport: { width: 390, height: 664 }, reducedMotion: "reduce" });
  await makeOld(old);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const measure = (p: Page) =>
    p.evaluate(() =>
      [".hero", ".hero h1", ".lot", ".price", ".bar"].map((s) => {
        const { y, height } = document.querySelector(s)!.getBoundingClientRect();
        return [s, Math.round(y), Math.round(height)];
      }),
    );
  for (const height of [568, 664, 844]) {
    for (const p of [page, old]) {
      await p.setViewportSize({ width: 390, height });
      await open(p, e.path);
      await p.evaluate(() => document.fonts.ready.then(() => undefined));
    }
    expect(await measure(old), `390 x ${height}`).toEqual(await measure(page));
  }
  await old.close();
});
