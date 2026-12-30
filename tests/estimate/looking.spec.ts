import type { Page } from "@playwright/test";
import { expect, open, test } from "./page";
import { type Changes, putEstimate, RUSSIAN, SPANISH } from "./seeds";

// The contractor looks at the client's page from the app: /e/<code>?look=1. It counts as nobody's visit
// and nothing can be sent from it.

const signed = { state: "approved" as const, answer: { kind: "approved", name: "Dana Whitcomb", at: "2026-12-28T15:00:00Z", by_phone: false } };
const LOOKING = "This is what your client sees";
const address = (page: Page) => page.evaluate(() => location.pathname + location.search);
const setVisible = (page: Page, state: "visible" | "hidden") =>
  page.evaluate((s) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => s });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);

type Estimate = Awaited<ReturnType<typeof putEstimate>>;
/** Long enough for a "seen", and then: the door was only ever asked to read. */
async function expectOnlyReads(page: Page, e: Estimate, where: string) {
  await page.waitForTimeout(2800);
  expect((await e.calls()).filter((c) => c.do !== "read"), where).toEqual([]);
}

test("never seen: not after two seconds, not when the tab comes back, not for a new version, not after a reload", async ({ page }) => {
  const e = await putEstimate();
  await open(page, `${e.path}?look=1`);
  await expect.poll(() => address(page)).toBe(e.path);
  await expectOnlyReads(page, e, "open");
  await setVisible(page, "hidden");
  await setVisible(page, "visible");
  await expectOnlyReads(page, e, "back on the tab");
  await e.newVersion({ total: 100, total_with_tax: 100 });
  await setVisible(page, "visible");
  await expect(page.locator(".price .sr")).toHaveText("$100");
  await expectOnlyReads(page, e, "a new version");
  await page.reload().catch(() => undefined);
  await expect(page.getByText(LOOKING)).toBeVisible();
  await expect.poll(() => address(page)).toBe(e.path);
  await expectOnlyReads(page, e, "a reload");
  await page.goto("/e/x");
  await page.goBack().catch(() => undefined);
  await expect(page.getByText(LOOKING)).toBeVisible();
  await expectOnlyReads(page, e, "there and back");
});

test("a reload that takes long does not tell it either", async ({ page }) => {
  const e = await putEstimate();
  await open(page, `${e.path}?look=1`);
  await expect.poll(() => address(page)).toBe(e.path);
  await e.nextRead("ok", "hold");
  await page.reload({ waitUntil: "commit" }).catch(() => undefined);
  await e.waitForHeld();
  await page.waitForTimeout(3500);
  await e.release();
  await expect(page.getByText(LOOKING)).toBeVisible();
  await expectOnlyReads(page, e, "a slow reload");
});

test("could not load, and tried again: still only a look", async ({ page }) => {
  const e = await putEstimate();
  await e.nextRead("down");
  await page.goto(`${e.path}?look=1`);
  await expect.poll(() => address(page)).toBe(e.path);
  await page.getByRole("link", { name: "Try again" }).click();
  await expect(page.getByText(LOOKING)).toBeVisible();
  await expect.poll(() => address(page)).toBe(e.path);
  await expectOnlyReads(page, e, "tried again");
});

for (const [lang, changes, words] of [
  ["en", {}, LOOKING],
  ["ru", RUSSIAN, "Так смету видит клиент"],
  ["es", SPANISH, "Esto es lo que ve su cliente"],
] as const) {
  test(`${lang}: it says so on top, and there is nothing to press that sends`, async ({ page }) => {
    const chat: Changes["chat"] = [{ from: "client", text: "Which color?", at: "2026-12-28T10:00:00Z" }];
    for (const state of [{}, { state: "declined" }, { state: "expired" }, signed] as Changes[]) {
      const e = await putEstimate({ ...changes, ...state, chat });
      await open(page, `${e.path}?look=1`);
      const strip = page.locator(".looking");
      await expect(strip).toHaveText(words);
      const box = (await strip.boundingBox())!;
      expect([box.x, box.y]).toEqual([0, 0]);
      expect(box.height).toBeLessThan(48);
      for (const gone of [".bar", ".act", ".go", ".quiet", ".write", ".work em", "footer button", "textarea", "form"]) await expect(page.locator(gone), gone).toHaveCount(0);
      for (const button of await page.locator("button").all()) await expect(button).toBeDisabled();
      // What was said is still read.
      await expect(page.locator(".talk .me")).toContainText("Which color?");
      await expect(page.locator(".work li")).toHaveCount(5);
    }
  });
}

test("the strip fits, and nothing is wide or empty where the buttons were", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const state of [{}, signed]) {
    const e = await putEstimate({ ...SPANISH, ...state });
    await open(page, `${e.path}?look=1`);
    for (const [width, height] of [[320, 568], [390, 844], [900, 700], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}`).toBeLessThanOrEqual(0);
      const room = await page.evaluate(() => {
        const last = [...document.querySelectorAll("footer .wm, footer .wide-mark")].find((m) => m.checkVisibility())!;
        return document.documentElement.scrollHeight - (last.getBoundingClientRect().bottom + scrollY);
      });
      expect(room, `under the last mark at ${width}`).toBeLessThan(60);
    }
  }
});

test("the address is the client's ordinary one: opened from there it is a real visit", async ({ page, context }) => {
  const e = await putEstimate();
  await open(page, `${e.path}?look=1`);
  await expect.poll(() => address(page)).toBe(e.path);
  const tab = await context.newPage();
  await open(tab, await page.evaluate(() => location.href));
  await expect(tab.locator(".looking")).toHaveCount(0);
  await expect(tab.getByRole("button", { name: /^Approve/ }).last()).toBeVisible();
  await expect.poll(async () => (await e.calls("seen")).length).toBe(1);
});

test("only look=1 is a look", async ({ page }) => {
  const e = await putEstimate();
  for (const query of ["", "?look=0", "?look=", "?x=1"]) {
    await open(page, e.path + query);
    await expect(page.locator(".looking"), query).toHaveCount(0);
    await expect(page.locator(".bar"), query).toHaveCount(1);
  }
});

test("scripts held back, address copied: the client's link has Approve, and is not a look", async ({ page, browser, baseURL }) => {
  const e = await putEstimate();
  let release = () => {};
  const held = new Promise<void>((go) => (release = go));
  let waiting = 0;
  await page.route("**/_next/static/chunks/**", async (route) => {
    waiting++;
    await held;
    await route.continue().catch(() => undefined);
  });
  await page.goto(`${e.path}?look=1`, { waitUntil: "commit" });
  await expect(page.getByText(LOOKING)).toBeVisible();
  // Nothing of ours has run but the script in the head.
  expect(waiting).toBeGreaterThan(0);
  await expect(page.locator("html[data-live]")).toHaveCount(0);
  const copied = await page.evaluate(() => location.href);
  expect(copied).toBe(`${baseURL}${e.path}`);

  const client = await browser.newPage({ baseURL });
  await open(client, copied);
  await expect(client.locator(".looking")).toHaveCount(0);
  await expect(client.getByRole("button", { name: /^Approve/ }).first()).toBeVisible();
  await client.close();
  const told = (await e.calls("seen")).length;

  // And with the scripts there at last it is still a look.
  release();
  await expect(page.locator("html[data-live]")).toHaveCount(1);
  await expect(page.locator(".bar, .act, .write")).toHaveCount(0);
  await page.waitForTimeout(2800);
  expect(await e.calls("seen")).toHaveLength(told);
  expect(await address(page)).toBe(e.path);
});

test("the copy's link is the ordinary one: nobody comes from it to a look", async ({ page }) => {
  const e = await putEstimate(signed);
  await open(page, `${e.path}?look=1`);
  await expect(page.locator(".keep a")).toHaveAttribute("href", `${e.path}/copy`);
  // Not even with the mark on a copy's address, when the copy could not load.
  const other = await putEstimate();
  await other.nextRead("down");
  await page.goto(`${other.path}/copy?look=1`);
  await expect(page.locator(".looking")).toHaveCount(0);
  await expect(page.locator(".bar .go")).toBeVisible();
  expect(await address(page)).toBe(other.path);
});
