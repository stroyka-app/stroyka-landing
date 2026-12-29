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
  const ways = page.locator(".co a, .co span");
  const both = await putEstimate({ company: { name: "Whitfield Carpentry", phone: "(512) 555-0190 ext 4", email: "a+b@example.com" } });
  await open(page, both.path);
  await expect(page.locator(".co b")).toHaveText("Whitfield Carpentry");
  await expect(ways).toHaveCount(2);
  await expect(ways.nth(0)).toHaveAttribute("href", "tel:5125550190,4");
  await expect(ways.nth(1)).toHaveAttribute("href", "mailto:a%2Bb@example.com");
  const odd = await putEstimate({ company: { name: "W", phone: "ask Dana", email: "x?cc=evil@example" } });
  await open(page, odd.path);
  await expect(page.locator(".co a")).toHaveCount(0);
  await expect(ways).toHaveText(["ask Dana", "x?cc=evil@example"]);
  const none = await putEstimate({ company: { name: "W", phone: undefined, email: undefined, address: undefined } });
  await open(page, none.path);
  await expect(ways).toHaveCount(0);
});

test("the name of the maker: on a phone as wide as the page's text, on a wide window small; not on the copy", async ({ page }) => {
  await page.addInitScript(() => void (window.print = () => undefined));
  const e = await putEstimate();
  await open(page, e.path);
  for (const width of [320, 390, 768, 900, 1280, 1920, 2560]) {
    await page.setViewportSize({ width, height: 800 });
    const [mark, line] = await page.evaluate(() => [".wm text", ".ln"].map((s) => document.querySelector(s)!.getBoundingClientRect()));
    const wide = width < 900 ? line.width : 420;
    expect(Math.abs(mark.width / wide - 1), `${width}`).toBeLessThan(0.02);
    expect(Math.abs(mark.left - line.left), `${width}`).toBeLessThan(4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  await page.goto(`${e.path}/copy`);
  await expect(page.locator(".wm, .ln")).toHaveCount(0);
});
