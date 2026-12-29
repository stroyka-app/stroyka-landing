import type { Page } from "@playwright/test";
import { approveButton, expect, open, test } from "./page";
import { putEstimate } from "./seeds";

// A phone's own keyboard lies over the page and only makes what is seen of it lower. No browser here
// has one, so window.visualViewport is played.

const SCREEN = 844;
const KEYS = 336;
/** Safari's own bar over the last of what is seen (css/panel.css). */
const BAR = 92;

test.use({ viewport: { width: 390, height: SCREEN } });

interface Seen {
  height: number;
  offsetTop: number;
  scale: number;
}

async function playViewport(page: Page) {
  await page.addInitScript((height) => {
    const seen = Object.assign(new EventTarget(), { width: 390, height, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1 });
    Object.defineProperty(window, "visualViewport", { value: seen, configurable: true });
  }, SCREEN);
}
const seen = (page: Page, now: Partial<Seen>) =>
  page.evaluate((to) => {
    const view = window.visualViewport!;
    Object.assign(view, { height: 844, offsetTop: 0, scale: 1 }, to);
    view.dispatchEvent(new Event("resize"));
    view.dispatchEvent(new Event("scroll"));
    return new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
  }, now);
const sheet = (page: Page) =>
  page.locator(".panel").evaluate((p) => {
    const { top, bottom, height } = p.getBoundingClientRect();
    return { top, bottom, height, typing: p.classList.contains("typing") };
  });
const stands = (page: Page) => expect.poll(() => page.locator(".panel").evaluate((p) => getComputedStyle(p).transform)).toBe("none");

const PANELS: Record<string, (page: Page) => Promise<void>> = {
  sign: (page) => approveButton(page).click(),
  "not now": (page) => page.getByRole("button", { name: "Not now" }).click(),
  report: (page) => page.getByRole("button", { name: "Report a problem" }).click(),
};

for (const [name, show] of Object.entries(PANELS)) {
  test(`${name}: with the keyboard the sheet hangs from what is seen, and goes back without it`, async ({ page }) => {
    await playViewport(page);
    const e = await putEstimate();
    await open(page, e.path);
    await show(page);
    await stands(page);
    const before = await sheet(page);
    expect(before.typing).toBe(false);
    const field = page.locator(".panel .field").locator("input, textarea").last();
    await field.focus();
    for (const offsetTop of [0, 120]) {
      const height = SCREEN - KEYS;
      await seen(page, { height, offsetTop });
      const now = await sheet(page);
      expect(now.typing).toBe(true);
      expect(now.top).toBeCloseTo(offsetTop + 10, 0);
      expect(now.bottom, "its ground runs on behind the keys").toBe(SCREEN);
      // The last button, scrolled up: above the keys and Safari's bar.
      const last = await page.locator(".panel").evaluate((p) => {
        p.scrollTop = 1e6;
        return p.querySelector(".go")!.getBoundingClientRect().bottom;
      });
      expect(last, `${offsetTop}`).toBeLessThanOrEqual(offsetTop + height - BAR + 1);
    }
    await seen(page, {});
    expect(await sheet(page)).toEqual(before);
  });
}

test("Safari's own bar and two fingers are not a keyboard; zoomed in while typing the sheet stays", async ({ page }) => {
  await playViewport(page);
  const e = await putEstimate();
  await open(page, e.path);
  await PANELS["not now"](page);
  await stands(page);
  const before = await sheet(page);
  await seen(page, { height: SCREEN - 85 });
  expect(await sheet(page)).toEqual(before);
  await seen(page, { height: SCREEN / 2, offsetTop: 200, scale: 2 });
  expect(await sheet(page)).toEqual(before);

  await seen(page, { height: SCREEN - KEYS });
  const typing = await sheet(page);
  expect(typing.typing).toBe(true);
  await seen(page, { height: (SCREEN - KEYS) / 2, offsetTop: 150, scale: 2 });
  expect(await sheet(page)).toEqual(typing);
  await seen(page, { height: SCREEN / 2, offsetTop: 150, scale: 2 });
  expect(await sheet(page)).toEqual(before);
});

test("nothing listens on once the panel is closed", async ({ page }) => {
  await playViewport(page);
  await page.addInitScript(() => {
    const view = window.visualViewport!;
    const w = window as unknown as { listening: number };
    w.listening = 0;
    const [add, remove] = [view.addEventListener.bind(view), view.removeEventListener.bind(view)];
    view.addEventListener = (...a: Parameters<typeof add>) => (w.listening++, add(...a));
    view.removeEventListener = (...a: Parameters<typeof remove>) => (w.listening--, remove(...a));
  });
  const listening = () => page.evaluate(() => (window as unknown as { listening: number }).listening);
  const e = await putEstimate();
  await open(page, e.path);
  const idle = await listening();
  await PANELS.sign(page);
  await stands(page);
  expect(await listening()).toBe(idle + 2);
  await page.keyboard.press("Escape");
  await expect(page.locator(".panel")).toHaveCount(0);
  expect(await listening()).toBe(idle);
});

const bar = (page: Page) => page.locator(".bar");
const KEYBOARD = { height: SCREEN - KEYS };

test("the bar is away while he writes with the keyboard, and back afterwards", async ({ page }) => {
  await playViewport(page);
  const e = await putEstimate();
  await open(page, e.path);
  const talk = page.locator("section .write textarea").last();
  await talk.focus();
  await expect(bar(page), "a field with the focus, no keyboard").toBeVisible();
  await seen(page, KEYBOARD);
  await expect(bar(page)).toBeHidden();
  await seen(page, { height: KEYBOARD.height / 2, offsetTop: 150, scale: 2 });
  await expect(bar(page), "zoomed in while writing").toBeHidden();
  await seen(page, {});
  await expect(talk, "Android closes the keyboard and leaves the focus").toBeFocused();
  await expect(bar(page)).toBeVisible();
  await seen(page, KEYBOARD);
  await expect(bar(page)).toBeHidden();
  await talk.blur();
  await expect(bar(page)).toBeVisible();
  await seen(page, {});

  await page.locator(".work li button").first().click();
  await expect(page.locator(".work textarea")).toBeFocused();
  await seen(page, KEYBOARD);
  await expect(bar(page)).toBeHidden();
  await page.locator(".work textarea").fill("Which color?");
  await page.locator(".work .send").click();
  await expect(page.locator(".talk .me")).toContainText("Which color?");
  await seen(page, {});
  await expect(bar(page)).toBeVisible();
});

test("the bar stays: two fingers, Safari's own bar, a keyboard without a field, a browser that cannot tell", async ({ page }) => {
  await playViewport(page);
  const e = await putEstimate();
  await open(page, e.path);
  await seen(page, KEYBOARD);
  await page.waitForTimeout(400);
  await expect(bar(page)).toBeVisible();
  await seen(page, {});
  await page.locator("section .write textarea").last().focus();
  for (const now of [{ height: SCREEN - 85 }, { height: SCREEN / 2, offsetTop: 200, scale: 2 }]) {
    await seen(page, now);
    await page.waitForTimeout(400);
    await expect(bar(page)).toBeVisible();
  }
  await page.addInitScript(() => Object.defineProperty(window, "visualViewport", { value: null, configurable: true }));
  await open(page, e.path);
  await page.locator("section .write textarea").last().focus();
  await page.waitForTimeout(400);
  await expect(bar(page)).toBeVisible();
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`Send works where the bar would stand, motion: ${reducedMotion}`, async ({ page }) => {
    await playViewport(page);
    await page.emulateMedia({ reducedMotion });
    const e = await putEstimate();
    await open(page, e.path);
    const place = await page.locator(".bar .go").boundingBox();
    await page.locator(".work li button").first().click();
    await seen(page, KEYBOARD);
    await page.locator(".work textarea").fill("Which color?");
    await expect(bar(page)).toBeHidden();
    const send = page.locator(".work .send");
    // The line opens first; then the button is brought to where the bar was.
    await expect.poll(() => page.locator(".fold").evaluate((f) => f.getAnimations().length + Number(f.scrollHeight > f.clientHeight + 1))).toBe(0);
    await send.evaluate((b, y) => scrollBy(0, b.getBoundingClientRect().top - y), place!.y);
    const box = (await send.boundingBox())!;
    expect(Math.abs(box.y - place!.y)).toBeLessThan(3);
    // The keyboard goes with the press, as on a phone.
    await page.evaluate(() =>
      document.addEventListener("focusout", () => {
        Object.assign(window.visualViewport!, { height: 844 });
        window.visualViewport!.dispatchEvent(new Event("resize"));
      }),
    );
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator(".talk .me")).toContainText("Which color?");
    await expect(bar(page)).toBeVisible();
  });
}

test("words in a panel leave the bar behind it alone", async ({ page }) => {
  await playViewport(page);
  const e = await putEstimate();
  await open(page, e.path);
  await PANELS["not now"](page);
  await page.locator(".panel textarea").focus();
  await seen(page, KEYBOARD);
  await page.waitForTimeout(400);
  expect(await bar(page).evaluate((b) => getComputedStyle(b).visibility)).toBe("visible");
});
