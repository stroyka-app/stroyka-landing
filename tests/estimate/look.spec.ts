import type { Page } from "@playwright/test";
import { expect, open, test, visible } from "./page";
import { type Changes, LONG, putEstimate, RUSSIAN, SPANISH } from "./seeds";
import { CURRENCY_SYMBOLS } from "../../src/lib/estimate/format";

// Brief 10: languages, sizes, large text, long names, money. No sideways scroll anywhere.

const SIZES = [[320, 568], [390, 844], [768, 1024], [1100, 640], [1440, 900]] as const;
const ESTIMATES: Record<string, Changes> = { en: {}, ru: RUSSIAN, es: SPANISH, long: LONG };
const GO = { en: "Approve", ru: "Одобрить", es: "Aprobar", long: "Approve" } as Record<string, string>;

const expectNoSideways = async (page: Page, where: string) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), where).toBeLessThanOrEqual(0);

for (const [name, changes] of Object.entries(ESTIMATES)) {
  test(`${name}: fits at every size, with the panels open, and with text at 200%`, async ({ page }) => {
    const e = await putEstimate(changes);
    await open(page, e.path);
    await expect(page.locator("html")).toHaveAttribute("lang", name === "long" ? "en" : name);
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await expectNoSideways(page, `${width}`);
      const button = visible(page, ".go");
      await expect(button).toContainText(GO[name]);
      const card = (await page.locator(".card").boundingBox())!;
      const price = (await page.locator(".price").boundingBox())!;
      expect(price.x + price.width, `price in its card at ${width}`).toBeLessThanOrEqual(card.x + card.width);
      await button.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expectNoSideways(page, `${width} signing`);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
    // Zoom to 200% on a 1280 px screen is a 640 px page; and text alone twice as large on a phone.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addStyleTag({ content: "" }).catch(() => undefined);
    await page.evaluate(() => {
      for (const el of document.querySelectorAll<HTMLElement>(".est, .est *")) {
        el.dataset.size = String(parseFloat(getComputedStyle(el).fontSize) * 2);
      }
      for (const el of document.querySelectorAll<HTMLElement>("[data-size]")) {
        // The price already fills its line.
        if (!el.closest(".price, .sr")) el.style.fontSize = `${el.dataset.size}px`;
      }
    });
    await expectNoSideways(page, "large text");
  });
}

for (const [name, title] of [
  ["a short title", "Kitchen remodel"],
  ["a title of 120 characters", LONG.snapshot!.title!],
]) {
  test(`320 px, ${name}: the price stands above the bar`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const e = await putEstimate({ snapshot: { title } });
    await open(page, e.path);
    await page.waitForTimeout(1800);
    const price = (await page.locator(".price").boundingBox())!;
    const bar = (await page.locator(".bar").boundingBox())!;
    expect(price.y + price.height).toBeLessThanOrEqual(bar.y);
  });
}

test("60 lines with prices, tax, and the largest amount with cents", async ({ page }) => {
  const e = await putEstimate(LONG);
  await open(page, e.path);
  await expect(page.locator(".work li")).toHaveCount(60);
  await expect(page.locator(".work li").first()).toContainText("$151,515.15");
  await expect(page.locator(".card .parts")).toContainText("$909,090.99");
  await expect(page.locator(".price .sr")).toHaveText("$9,999,999.99");
});

test("one total: no price on a line, no tax", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await expect(page.locator(".work b")).toHaveCount(0);
  await expect(page.locator(".parts")).toHaveCount(0);
});

test("every currency shows its sign and fits at 320 px", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 320, height: 568 });
  for (const [currency, sign] of Object.entries(CURRENCY_SYMBOLS)) {
    const e = await putEstimate({ snapshot: { currency, total_with_tax: 9999999.99 } });
    await page.goto(e.path);
    await expect(page.locator(".price .sr"), currency).toContainText(sign);
    await expectNoSideways(page, currency);
    const card = (await page.locator(".card").boundingBox())!;
    const price = (await page.locator(".price .roll").boundingBox())!;
    expect(price.x + price.width, currency).toBeLessThanOrEqual(card.x + card.width);
  }
});

test("a name inside a sentence stands in the line, not as a part set apart", async ({ page }) => {
  const e = await putEstimate();
  const apart = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("bdi")]
        .map((b) => b.parentElement!)
        .filter((p) => /flex|grid/.test(getComputedStyle(p).display) && [...p.childNodes].some((c) => c.nodeName !== "BDI" && c.textContent))
        .map((p) => p.textContent),
    );
  await open(page, e.path);
  expect(await apart()).toEqual([]);
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await apart()).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await visible(page, ".go").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await apart()).toEqual([]);
  await page.goto(`${e.path}/copy`);
  expect(await apart()).toEqual([]);
});
