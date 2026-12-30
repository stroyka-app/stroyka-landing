import type { Page } from "@playwright/test";
import { expect, open, test } from "./page";
import { type Changes, LONG, putEstimate, RUSSIAN, SPANISH } from "./seeds";

// What a new version changed, the talk as one calm piece, and the card of a yes by phone.

const SIZES = [[320, 568], [390, 844], [768, 1024], [1280, 800], [1600, 1000]] as const;
const DAY = "2027-01-15";
const was = (more: object = {}): Changes["was"] => ({ total_with_tax: 18400, currency: "USD", valid_until: "2027-01-27", new: [], removed: [], ...more });
const all = was({ total_with_tax: 17200, valid_until: DAY, new: ["a", "b"], removed: ["Paint"] });
const TOLD: [string, Changes, string[]][] = [
  ["en", {}, ["New version from Whitfield Carpentry", "It was $17,200, now it is $18,400.", "It was good until January 15, 2027, now until January 27, 2027.", "Work: 2 added, 1 removed."]],
  ["ru", RUSSIAN, ["Новая версия сметы", "Было 17 200 $, стало 18 400 $.", "Действовала до 15 января 2027, теперь до 27 января 2027.", "Работы: добавлено 2, убрано 1."]],
  ["es", SPANISH, ["Nueva versión de Carpintería Robles", "Antes $17,200, ahora $18,400.", "Vencía el 15 de enero de 2027, ahora vence el 27 de enero de 2027.", "Líneas nuevas: 2. Eliminadas: 1."]],
];
const news = async (page: Page) =>
  (await page.locator(".card .news[role=status] > *").allTextContents()).map((s) => s.replace(/\s/g, " "));

for (const [lang, changes, told] of TOLD) {
  test(`${lang}: the card lists what changed, and stands whole at every width`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const e = await putEstimate({ ...changes, was: all });
    await open(page, e.path);
    expect(await news(page)).toEqual(told);
    const long = await putEstimate({ ...changes, company: LONG.company, was: { ...all!, removed: Array(60).fill("Paint") } });
    await open(page, long.path);
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      const cut = await page.locator(".card").evaluate((card) => {
        const c = card.getBoundingClientRect();
        return [...card.querySelectorAll(".news > *, .news")].some((el) => {
          const r = el.getBoundingClientRect();
          return r.left < c.left || r.right > c.right || r.bottom > c.bottom || el.scrollWidth > el.clientWidth + 1;
        });
      });
      expect(cut, `${width}`).toBe(false);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
  });
}

test("never a headline without a fact, and a missing old date breaks nothing", async ({ page }) => {
  const title = "New version from Whitfield Carpentry";
  for (const [before, fact] of [
    [was(), "The text was changed."],
    [was({ valid_until: DAY }), "It was good until January 15, 2027, now until January 27, 2027."],
    [was({ valid_until: undefined }), "It is now good until January 27, 2027."],
    [was({ removed: ["Paint"] }), "Work: 1 removed."],
  ] as const) {
    const e = await putEstimate({ was: before });
    await open(page, e.path);
    expect(await news(page)).toEqual([title, fact]);
  }
});

test("without scripts the changes are told too", async ({ browser, baseURL }) => {
  const e = await putEstimate({ was: all });
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(e.path);
  await expect(page.getByText("It was good until January 15, 2027, now until January 27, 2027.")).toBeVisible();
  await context.close();
});

test("approved before and asked again: the same card says what changed", async ({ page }) => {
  const e = await putEstimate({ state: "approved", answer: { kind: "approved", name: "Dana Whitcomb", at: "2026-12-28T15:00:00Z", by_phone: false } });
  await open(page, e.path);
  await expect(page.locator(".deed")).toBeVisible();
  await e.newVersion({ valid_until: "2027-02-10" });
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.locator(".card .news")).toBeVisible();
  expect(await news(page)).toEqual(["New version from Whitfield Carpentry", "It was good until January 27, 2027, now until February 10, 2027."]);
});

test("questions and answers: air between the line, the messages and the field", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const chat = Array.from({ length: 30 }, (_, i) => ({ from: i % 2 ? ("company" as const) : ("client" as const), text: `Message ${i}`, at: "2026-12-29T10:00:00Z" }));
  for (const changes of [{ snapshot: { note: "" } }, { chat }] as Changes[]) {
    const e = await putEstimate({ company: LONG.company, ...changes });
    await open(page, e.path);
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      const gaps = await page.locator("main section").last().evaluate((el) => {
        const box = (s: string) => el.querySelector(s)?.getBoundingClientRect();
        const middle = (box(".mute") ?? box(".talk"))!;
        return { above: middle.top - box("h2")!.bottom, below: box(".write")!.top - middle.bottom };
      });
      expect(gaps.above, `${width}`).toBeGreaterThanOrEqual(12);
      expect(gaps.below, `${width}`).toBeGreaterThanOrEqual(22);
      expect(gaps.below, "the line belongs to the heading").toBeGreaterThan(gaps.above);
    }
  }
});

test("approved by phone: no room is kept for a signature; a signed card has it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const answer = { kind: "approved", name: "Dana Whitcomb", at: "2026-12-28T12:00:00Z" };
  const parts = { total: 18000, tax: 400, total_with_tax: 18400 };
  for (const [by_phone, snapshot] of [[true, {}], [true, parts], [false, parts]] as const) {
    const e = await putEstimate({ state: "approved", answer: { ...answer, by_phone }, snapshot });
    await open(page, e.path);
    await expect(page.locator(".sigd")).toHaveCount(by_phone ? 0 : 1);
    if (!by_phone) continue;
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      const [gap, below] = await page.locator(".deed").evaluate((deed) => {
        const by = deed.querySelector(".by")!;
        const name = by.querySelector("b")!.getBoundingClientRect();
        const last = [...by.children].at(-1)!.getBoundingClientRect();
        return [name.top - by.previousElementSibling!.getBoundingClientRect().bottom, deed.getBoundingClientRect().bottom - last.bottom];
      });
      expect(gap, `${width}`).toBeLessThanOrEqual(48);
      expect(below, `${width}`).toBeLessThanOrEqual(34);
    }
  }
});
