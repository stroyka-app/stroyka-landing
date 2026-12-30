import type { Page } from "@playwright/test";
import { expect, open, test } from "./page";
import { type Changes, LONG, putEstimate, RUSSIAN, SIGNATURE, SPANISH } from "./seeds";

// The total is what the client pays. What it is made of, the price and the tax, stands quietly under it.

const TAXED = { total: 9500, tax_rate: 2, tax: 190, total_with_tax: 9690 };
const taxed = (changes: Changes = {}): Changes => ({ ...changes, snapshot: { ...changes.snapshot, ...TAXED } });
const signed = { state: "approved" as const, answer: { kind: "approved", name: "Dana Whitcomb", at: "2026-12-28T15:00:00Z", by_phone: false, signature: SIGNATURE } };
const rows = (page: Page, card: string) => page.locator(`${card} .parts p`);
const NB = "\u00a0";

const LANGS: Record<string, { changes: Changes; page: string[]; copy: string[] }> = {
  en: { changes: {}, page: ["Price$9,500", "Tax$190"], copy: ["Price$9,500.00", "Tax$190.00"] },
  ru: { changes: RUSSIAN, page: [`Цена9${NB}500${NB}$`, `Налог190${NB}$`], copy: [`Цена9${NB}500,00${NB}$`, `Налог190,00${NB}$`] },
  es: { changes: SPANISH, page: ["Precio$9,500", "Impuesto$190"], copy: ["Precio$9,500.00", "Impuesto$190.00"] },
};

for (const [lang, { changes, page: said, copy }] of Object.entries(LANGS)) {
  test(`${lang}: the price and the tax stand under the total, before and after the approval, and on the copy`, async ({ page }) => {
    for (const [card, state] of [[".card", {}], [".card", { state: "expired" }], [".card", { state: "declined" }], [".deed", signed]] as [string, Changes][]) {
      const e = await putEstimate(taxed({ ...changes, ...state }));
      await open(page, e.path);
      await expect(rows(page, card)).toHaveCount(2);
      expect(await rows(page, card).allTextContents()).toEqual(said);
      // Nothing of it is left under the work.
      await expect(page.locator("main")).not.toContainText(said[1].slice(0, 5));
    }
    const e = await putEstimate(taxed({ ...changes, ...signed }));
    await page.goto(`${e.path}/copy`);
    expect(await rows(page, ".band").allTextContents()).toEqual(copy);
    // Under the work it adds up: the price, the tax, the total.
    expect((await page.locator(".sum").allTextContents()).slice(0, 2)).toEqual(copy);
    await expect(page.locator(".sum")).toHaveCount(3);
  });
}

test("no tax, or a tax of nothing: only the total", async ({ page }) => {
  for (const tax of [undefined, 0]) {
    for (const state of [{}, signed]) {
      const e = await putEstimate({ ...state, snapshot: { tax } });
      await open(page, e.path);
      await expect(page.locator(".parts")).toHaveCount(0);
      await page.goto(`${e.path}/copy`);
      await expect(page.locator(".parts")).toHaveCount(0);
      await expect(page.locator(".sum")).toHaveCount(1);
    }
  }
});

test("a new version: the rows are the new ones, and what it was is told with tax, as the total", async ({ page }) => {
  const e = await putEstimate(taxed({ was: { new: [], removed: [], total_with_tax: 8160, currency: "USD" } }));
  await open(page, e.path);
  expect(await rows(page, ".card").allTextContents()).toEqual(LANGS.en.page);
  await expect(page.locator(".card .news")).toContainText("It was $8,160, now it is $9,690.");
});

test("the total is the largest thing on the card, the rows are quiet and hold any amount on one line", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const ruble: Changes = { ...RUSSIAN, snapshot: { ...RUSSIAN.snapshot, currency: "RUB", total: 9090909.99, tax: 909090.99, total_with_tax: 9999999.99 } };
  for (const changes of [LONG, ruble]) {
    for (const [card, state] of [[".card", {}], [".deed", signed]] as [string, Changes][]) {
      const e = await putEstimate({ ...changes, ...state });
      await open(page, e.path);
      await expect(rows(page, card)).toHaveCount(2);
      for (const [width, height] of [[320, 568], [390, 844], [899, 900], [900, 700], [1440, 900]]) {
        await page.setViewportSize({ width, height });
        const wrong = await page.locator(card).evaluate((box) => {
          const found: string[] = [];
          const size = (el: Element) => parseFloat(getComputedStyle(el).fontSize);
          const own = box.getBoundingClientRect();
          const price = box.querySelector(".price")!;
          let above = price.getBoundingClientRect().bottom;
          for (const row of box.querySelectorAll(".parts p")) {
            const r = row.getBoundingClientRect();
            const [name, amount] = [...row.children].map((c) => c.getBoundingClientRect());
            if (size(row) > 17 || size(row) * 1.8 > size(price)) found.push("too loud");
            if (r.top < above - 1) found.push("over what is above");
            if (r.height > 30) found.push("on two lines");
            if (name.right > amount.left || amount.right > own.right - 20 || name.left < own.left + 20) found.push("outside");
            above = r.bottom;
          }
          return found;
        });
        expect(wrong, `${card} at ${width}`).toEqual([]);
      }
    }
  }
});
