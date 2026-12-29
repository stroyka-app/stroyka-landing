import type { Page } from "@playwright/test";
import { approveButton, dialog, expect, open, test, visible, WRONG } from "./page";
import { type Changes, LONG, putEstimate, RUSSIAN, SPANISH } from "./seeds";

// When the page opens, the whole amount stands above the bar with ordinary long data. Only a
// company, a title, a client and an address that are ALL extreme may need a scroll.

const ADDRESS = "1208 South Congress Avenue, Austin, TX 78704";
const ORDINARY_LONG: Record<string, Changes> = {
  en: {
    company: { name: "Whitfield Carpentry & Remodeling LLC" },
    snapshot: { title: "Kitchen and two bathrooms remodel", client: { name: "Dana Whitcomb", address: ADDRESS } },
  },
  ru: {
    company: { name: "Строительная мастерская Орлова и сыновей" },
    snapshot: { ...RUSSIAN.snapshot, title: "Ремонт кухни и двух ванных комнат", client: { name: "Анна Белова", address: ADDRESS } },
  },
  es: {
    company: { name: "Carpintería y Remodelaciones Robles LLC" },
    snapshot: { ...SPANISH.snapshot, title: "Remodelación de cocina y dos baños", client: { name: "Lucía Herrera", address: ADDRESS } },
  },
};
/** 390 x 664 and 375 x 553 are an iPhone's Safari with its bars showing. */
const LOW = [[320, 568], [375, 553], [390, 664], [393, 659], [430, 739], [390, 761], [412, 780], [412, 839]] as const;

const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;

async function expectAmountAboveBar(page: Page, where: string) {
  const [price, bar] = [await box(page, ".price"), await box(page, ".bar")];
  expect(price.y + price.height, where).toBeLessThanOrEqual(bar.y);
}

// Everything stands at once, so that a place measured is a place it keeps.
test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: "reduce" }));

for (const [lang, changes] of Object.entries(ORDINARY_LONG)) {
  test(`${lang}: the amount stands above the bar on low screens, and the drawing is still there`, async ({ page }) => {
    const e = await putEstimate(changes);
    await open(page, e.path);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    for (const [width, height] of LOW) {
      await page.setViewportSize({ width, height });
      await expectAmountAboveBar(page, `${width} x ${height}`);
      expect((await box(page, ".lot")).height, `drawing at ${width} x ${height}`).toBeGreaterThan(50);
    }
  });
}

test("after a failed try the error by the buttons leaves the amount in sight", async ({ page }) => {
  for (const [width, height] of [...LOW, [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    for (const changes of [{}, ORDINARY_LONG.en]) {
      const e = await putEstimate(changes);
      await open(page, e.path);
      await approveButton(page).click();
      await page.getByRole("button", { name: "Type it instead" }).click();
      await e.next("down");
      await approveButton(page).click();
      await expect(dialog(page).getByText(WRONG)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog(page)).toHaveCount(0);
      await expect(page.locator(".bar .err")).toBeVisible();
      await expectAmountAboveBar(page, `${width} x ${height}, ${changes === ORDINARY_LONG.en ? "long" : "short"}`);
    }
  }
});

test("one extreme value alone needs no scroll", async ({ page }) => {
  const { title, client } = LONG.snapshot!;
  const one: Changes[] = [
    { snapshot: { title } },
    { company: LONG.company },
    { snapshot: { client: { name: client!.name, address: "214 Birch Lane, Round Rock" } } },
    { snapshot: { client: { name: "Dana Whitcomb", address: client!.address } } },
  ];
  for (const changes of one) {
    const e = await putEstimate(changes);
    await open(page, e.path);
    for (const [width, height] of LOW) {
      await page.setViewportSize({ width, height });
      await expectAmountAboveBar(page, `${JSON.stringify(changes).slice(0, 60)} at ${width} x ${height}`);
    }
  }
});

test("from 390 x 844 on the header is as approved", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const changes of [{}, ORDINARY_LONG.en]) {
    const e = await putEstimate(changes);
    await open(page, e.path);
    expect((await box(page, ".house")).height).toBeCloseTo(155.7, 0);
    await expect(page.locator("h1")).toHaveCSS("font-size", /^46\.8/);
    await expect(page.locator(".hero")).toHaveCSS("padding-bottom", "92px");
    await expect(page.locator(".hero dl")).toHaveCSS("margin-top", "22px");
  }
});

for (const [width, height] of [[390, 844], [1440, 900]] as const) {
  test(`text at 200% with each panel open, ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const e = await putEstimate(ORDINARY_LONG.en);
    await open(page, e.path);
    const panels = [() => visible(page, ".go"), () => visible(page, ".quiet"), () => page.locator("footer button")];
    for (const [i, opener] of panels.entries()) {
      await opener().click();
      await expect(dialog(page)).toBeVisible();
      await expect.poll(() => page.locator(".panel").evaluate((p) => getComputedStyle(p).transform)).toBe("none");
      await page.evaluate(() => {
        const all = [...document.querySelectorAll<HTMLElement>(".panel, .panel *")];
        const sizes = all.map((el) => parseFloat(getComputedStyle(el).fontSize) * 2);
        all.forEach((el, n) => (el.style.fontSize = `${sizes[n]}px`));
      });
      const room = await page.locator(".panel").evaluate((p) => ({
        side: p.scrollWidth - p.clientWidth,
        page: document.documentElement.scrollWidth - innerWidth,
        scrolls: p.scrollHeight <= p.clientHeight || /auto|scroll/.test(getComputedStyle(p).overflowY),
      }));
      expect(room, `panel ${i}`).toEqual({ side: 0, page: 0, scrolls: true });
      const go = page.locator(".panel .go");
      await go.scrollIntoViewIfNeeded();
      await expect(go).toBeInViewport({ ratio: 0.9 });
      const [button, words] = await go.evaluate((b) => [b.clientWidth, b.scrollWidth]);
      expect(words, `button of panel ${i}`).toBeLessThanOrEqual(button);
      await page.keyboard.press("Escape");
      await expect(dialog(page)).toHaveCount(0);
    }
  });
}
