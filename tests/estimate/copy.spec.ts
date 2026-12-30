import type { Page } from "@playwright/test";
import type { View } from "../../src/lib/estimate/schema";
import { expect, open, test } from "./page";
import { type Changes, LONG, putEstimate, RUSSIAN, SPANISH } from "./seeds";

// The copy to keep: what it says about the correspondence, and how it prints.

type Message = View["chat"][number];
const MINUTE = 60_000;
const APPROVED_AT = "2026-12-28T15:00:00.500000+00:00";
const at = (minutes: number) => new Date(Date.parse(APPROVED_AT) + minutes * MINUTE).toISOString();
const client = (text: string, minutes: number, line?: string): Message => ({ from: "client", text, at: at(minutes), ...(line ? { line } : {}) });
const company = (text: string, minutes: number): Message => ({ from: "company", text, at: at(minutes) });
const approvedNow = { state: "approved" as const, answer: { kind: "approved", name: "Dana Whitcomb", at: APPROVED_AT, by_phone: false } };
const approvedByPhone = { state: "approved" as const, answer: { kind: "approved", name: "Dana Whitcomb", at: "2026-12-28T12:00:00+00:00", by_phone: true } };

const thread = (page: Page) => page.locator(".thread");
const messages = (page: Page) => page.locator(".thread .m");

test.beforeEach(({ page }) => page.addInitScript(() => void (window.print = () => undefined)));

const LANGS: [string, Changes, { heading: string; about: string; short: string; full: string }][] = [
  ["en", {}, {
    heading: "Questions and answers",
    about: "About “Tile backsplash”: Which color?",
    short: "You keep a copy with the work, the price and the date.",
    full: "You keep a copy with the work, the price, the date and your messages up to the approval.",
  }],
  ["ru", RUSSIAN, {
    heading: "Вопросы и ответы",
    about: "О строке «Tile backsplash»: Which color?",
    short: "У вас останется копия: работы, цена и дата.",
    full: "У вас останется копия: работы, цена, дата и переписка до подтверждения.",
  }],
  ["es", SPANISH, {
    heading: "Preguntas y respuestas",
    about: "Sobre «Tile backsplash»: Which color?",
    short: "Usted conserva una copia con el trabajo, el precio y la fecha.",
    full: "Usted conserva una copia con el trabajo, el precio, la fecha y sus mensajes hasta la aprobación.",
  }],
];

for (const [lang, changes, say] of LANGS) {
  test(`${lang}: no messages, no section; with messages: who, when, about which line, in order`, async ({ page }) => {
    const none = await putEstimate({ ...changes, ...approvedNow });
    await page.goto(`${none.path}/copy`);
    await expect(page.locator(".f")).toHaveCount(1);
    await expect(thread(page)).toHaveCount(0);
    await expect(page.getByText(say.heading)).toHaveCount(0);

    const one = await putEstimate({ ...changes, ...approvedNow, chat: [client("Which color?", -60, "Tile backsplash")] });
    await page.goto(`${one.path}/copy`);
    await expect(page.getByRole("heading", { name: say.heading })).toBeVisible();
    await expect(messages(page)).toHaveCount(1);
    await expect(messages(page)).toContainText(say.about);

    const many = await putEstimate({
      ...changes,
      ...approvedNow,
      chat: [client("Which color?", -2000, "Tile backsplash"), company("White, matte.", -1900), client("The key is under the mat", 0), client("Did you get it?", 1), company("Yes", 2)],
    });
    await page.goto(`${many.path}/copy`);
    await expect(messages(page)).toHaveCount(3);
    const names = { client: changes.snapshot?.client?.name ?? "Dana Whitcomb", company: changes.company?.name ?? "Whitfield Carpentry" };
    await expect(messages(page).nth(0)).toContainText(names.client);
    await expect(messages(page).nth(0).locator(".who")).toContainText("2026");
    await expect(messages(page).nth(1)).toContainText(names.company);
    await expect(messages(page).nth(1)).toContainText("White, matte.");
    await expect(messages(page).nth(2)).toContainText("The key is under the mat");
    await expect(page.getByText("Did you get it?")).toHaveCount(0);
    // The note stands above, once.
    const note = changes.snapshot?.note ?? "Thanks for having us over.";
    await expect(page.getByText(note)).toHaveCount(1);
    await expect(page.locator(".f")).toHaveCount(1);
  });

  test(`${lang}: the page promises the messages only when there are some`, async ({ page }) => {
    const none = await putEstimate(changes);
    await open(page, none.path);
    await expect(page.locator(".steps li").last()).toContainText(say.short);
    const some = await putEstimate({ ...changes, chat: [client("When?", -60)] });
    await open(page, some.path);
    await expect(page.locator(".steps li").last()).toContainText(say.full);
  });
}

test("Russian steps speak of a confirmation", async ({ page }) => {
  const e = await putEstimate(RUSSIAN);
  await open(page, e.path);
  await expect(page.locator(".steps li").nth(0)).toContainText("Мастерская Орлова сразу получит ваше подтверждение. Сейчас ничего не списывается.");
  await expect(page.locator(".steps li").nth(1)).toContainText("Мастерская Орлова свяжется с вами, чтобы договориться о начале работ.");
});

test("not approved yet: every message so far", async ({ page }) => {
  for (const state of ["open", "declined", "expired"] as const) {
    const e = await putEstimate({ state, chat: [client("When?", -60), company("In May", 60 * 24 * 30)] });
    await page.goto(`${e.path}/copy`);
    await expect(messages(page), state).toHaveCount(2);
  }
});

test.describe("approved by phone: only the day is known, so that whole day counts, as the reader dates it", () => {
  for (const [timezoneId, left] of [
    ["America/Chicago", ["Morning", "Evening"]],
    ["Europe/Moscow", ["Morning"]],
  ] as const) {
    test.describe(timezoneId, () => {
      test.use({ timezoneId });
      test("the day itself, not the next one", async ({ page }) => {
        const e = await putEstimate({
          ...approvedByPhone,
          chat: [
            { from: "client", text: "Morning", at: "2026-12-28T15:00:00Z" },
            // Still the 28th in Chicago, the 29th in Moscow.
            { from: "client", text: "Evening", at: "2026-12-29T02:00:00Z" },
            { from: "company", text: "Next day", at: "2026-12-29T16:00:00Z" },
          ],
        });
        await page.goto(`${e.path}/copy`);
        await expect(messages(page)).toHaveCount(left.length);
        for (const text of left) await expect(thread(page)).toContainText(text);
        await expect(thread(page)).not.toContainText("Next day");
      });
    });
  }
});

test("messages are text: no markup, no link, and text that turns round stays by itself", async ({ page }) => {
  const e = await putEstimate({ chat: [client("<b>hi</b> https://evil.example", -60), client("متى تبدأون؟", -50, "لوح 5"), client("one\ntwo", -40)] });
  await page.goto(`${e.path}/copy`);
  await expect(thread(page).locator("a, b")).toHaveCount(0);
  await expect(messages(page).first()).toContainText("<b>hi</b> https://evil.example");
  await expect(messages(page).nth(1).locator("bdi").filter({ hasText: "متى تبدأون؟" })).toHaveCount(1);
  await expect(messages(page).nth(1).locator("bdi").filter({ hasText: "لوح 5" })).toHaveCount(1);
  expect(await messages(page).nth(2).locator("p").last().evaluate((p) => getComputedStyle(p).whiteSpace)).toBe("pre-wrap");
});

test("the sheet comes as data, not as ready parts: a part can come late, and React then draws all of it anew", async ({ request }) => {
  const e = await putEstimate({ ...LONG, chat: TALK });
  const html = await (await request.get(`${e.path}/copy`)).text();
  const sent = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map((m) => JSON.parse(m[1]) as string).join("");
  expect(sent, "the page's data was found").toContain("Part 60");
  expect(sent.match(/"className":"(?:sheet|sum|more|last|f)\b[^"]*"/g) ?? []).toEqual([]);
});

// ── Printing ──────────────────────────────────────────────────────────────

const PRICED: Changes = {
  snapshot: { per_line: true, tax_rate: 8.25, tax: 1518, total_with_tax: 19918, work: ["a", "b", "c", "d", "e"].map((id) => ({ id, text: `Part ${id}`, price: 3680 })) },
};
const TALK: Message[] = Array.from({ length: 40 }, (_, i) => (i % 2 ? company : client)(`Message ${i + 1}. ${"We can talk about this on Friday. ".repeat(1 + (i % 5))}`, i - 100));

const pagesOf = (pdf: Buffer) => pdf.toString("latin1").match(/\/Type\s*\/Page\b(?!s)/g)?.length ?? 0;

// The room browsers leave: Chrome's own margins, and wide ones, as Safari's with the address in them.
const MARGINS = { narrow: { top: "0.4in", bottom: "0.4in", left: "0.4in", right: "0.4in" }, wide: { top: "1in", bottom: "1in", left: "1in", right: "1in" } };

test("a short copy is one page, on letter and A4, with narrow and wide margins", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "only Chromium prints to a file here");
  const talked: Changes = { ...approvedNow, chat: [client("Which color?", -60, "Tile backsplash"), company("White", -50)] };
  for (const [name, changes] of Object.entries({ plain: {}, priced: { ...PRICED, ...approvedNow }, talked, russian: { ...RUSSIAN, ...talked }, spanish: { ...SPANISH, ...talked } })) {
    const e = await putEstimate(changes);
    await page.goto(`${e.path}/copy`);
    for (const format of ["Letter", "A4"]) {
      for (const [kind, margin] of Object.entries(MARGINS)) {
        expect(pagesOf(await page.pdf({ format, margin })), `${name} ${format} ${kind}`).toBe(1);
      }
    }
  }
});

test("we set no page margins: Safari would add them to its own", async ({ page }) => {
  const e = await putEstimate({});
  await page.goto(`${e.path}/copy`);
  const rules = await page.evaluate(() => {
    const all = (list: CSSRuleList): string[] => [...list].flatMap((r) => ("cssRules" in r ? [r.cssText, ...all(r.cssRules as CSSRuleList)] : [r.cssText]));
    return [...document.styleSheets].flatMap((s) => all(s.cssRules)).join(" ");
  });
  expect(rules).toContain("@media print");
  expect(rules).not.toContain("@page");
});

test("the last line never stands on a page alone, and a short message is not broken", async ({ page }) => {
  await page.emulateMedia({ media: "print" });
  for (const changes of [{}, PRICED, { ...LONG, chat: TALK }, { snapshot: { note: undefined, excluded: [] } }]) {
    const e = await putEstimate(changes);
    await page.goto(`${e.path}/copy`);
    const end = page.locator(".last");
    await expect(end.locator(".f")).toHaveCount(1);
    expect(await end.evaluate((d) => d.children.length)).toBeGreaterThan(1);
    expect(await end.evaluate((d) => getComputedStyle(d).breakInside)).toBe("avoid");
    // WebKit breaks nothing well inside a flex box.
    for (const s of [".sheet", ".last"]) expect(await page.locator(s).evaluate((d) => getComputedStyle(d).display)).toBe("block");
    for (const m of await messages(page).all()) expect(await m.evaluate((d) => getComputedStyle(d).breakInside)).toBe("avoid");
    expect(await page.locator(".sheet").evaluate((d) => getComputedStyle(d).minHeight)).toMatch(/^(0px|auto)$/);
  }
});

test.describe("the address on the paper", () => {
  const address = (page: Page) => page.evaluate(() => location.pathname);
  /** What print() saw, and whether "the printer" answers. */
  const stub = (page: Page, answers: boolean) =>
    page.addInitScript((events) => {
      const w = window as unknown as { seen: string[] };
      w.seen = [];
      window.print = () => {
        w.seen.push(location.pathname);
        if (events) setTimeout(() => ["beforeprint", "afterprint"].forEach((e) => window.dispatchEvent(new Event(e))), 50);
      };
    }, answers);
  const seen = (page: Page) => page.evaluate(() => (window as unknown as { seen: string[] }).seen);

  /** Leaves the page as it stands while the printer works: print() answers nothing. */
  const hidden = async (page: Page, path: string) => {
    await stub(page, false);
    await page.goto(`${path}/copy`);
    await expect.poll(() => address(page)).toBe("/e");
  };

  test("is without the code while printing, and the page's own afterwards; a reload works", async ({ page }) => {
    await stub(page, true);
    const e = await putEstimate({});
    await page.goto(`${e.path}/copy`);
    await expect.poll(() => seen(page)).toEqual(["/e"]);
    await expect.poll(() => address(page)).toBe(`${e.path}/copy`);
    await page.locator("button.print").click();
    await expect.poll(() => seen(page)).toEqual(["/e", "/e"]);
    await expect.poll(() => address(page)).toBe(`${e.path}/copy`);
    await page.reload();
    await expect(page.locator(".sheet")).toBeVisible();
  });

  test("after our own button only afterprint or a minute brings it back, not the focus", async ({ page }) => {
    await page.clock.install();
    const e = await putEstimate({});
    await hidden(page, e.path);
    await expect.poll(() => seen(page)).toEqual(["/e"]);
    const send = (name: string) => page.evaluate((n) => void window.dispatchEvent(new Event(n)), name);
    await send("focus");
    expect(await address(page), "Safari's question gives the focus back before it prints").toBe("/e");
    await send("beforeprint");
    await send("focus");
    await page.clock.runFor(50_000);
    expect(await address(page)).toBe("/e");
    await page.clock.runFor(11_000);
    expect(await address(page)).toBe(`${e.path}/copy`);

    await page.locator("button.print").click();
    await page.clock.runFor(1000);
    expect(await address(page)).toBe("/e");
    await send("afterprint");
    expect(await address(page)).toBe(`${e.path}/copy`);
  });

  test("is without the code when printed from the browser's own menu", async ({ page }) => {
    await stub(page, true);
    const e = await putEstimate({});
    await page.goto(`${e.path}/copy`);
    await expect.poll(() => seen(page)).toEqual(["/e"]);
    await expect.poll(() => address(page)).toBe(`${e.path}/copy`);
    const during = await page.evaluate(() => {
      window.dispatchEvent(new Event("beforeprint"));
      const now = location.pathname;
      window.dispatchEvent(new Event("afterprint"));
      return now;
    });
    expect(during).toBe("/e");
    expect(await address(page)).toBe(`${e.path}/copy`);
  });

  test("a reload while it is hidden leads back to the copy, and nothing else is shown", async ({ page }) => {
    await page.clock.install();
    const e = await putEstimate({});
    await page.addInitScript(() => {
      new MutationObserver(() => {
        const h1 = document.querySelector<HTMLElement>("h1");
        if (h1?.textContent?.includes("available") && h1.checkVisibility()) console.log("SHOWN");
      }).observe(document, { childList: true, subtree: true });
    });
    const shown: string[] = [];
    page.on("console", (m) => void (m.text() === "SHOWN" && shown.push(m.text())));
    await hidden(page, e.path);
    await page.reload().catch(() => undefined);
    await expect(page.locator(".sheet")).toBeVisible();
    await expect.poll(() => seen(page)).toEqual(["/e"]);
    await page.clock.runFor(61_000);
    expect(await address(page)).toBe(`${e.path}/copy`);
    expect(shown).toEqual([]);
    expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie.includes("copy")])).toEqual([0, 0, false]);
    expect(await page.evaluate(() => JSON.stringify(history.state) ?? "")).not.toContain("estimateCopy");
  });

  test("going away while it is hidden, back and forward: the copy", async ({ page }) => {
    await page.clock.install();
    const e = await putEstimate({});
    await page.goto(e.path);
    await hidden(page, e.path);
    await page.goBack();
    await expect(page.locator(".hero h1")).toContainText("Kitchen remodel");
    await page.goForward().catch(() => undefined);
    await expect(page.locator(".sheet")).toBeVisible();
    await expect.poll(() => seen(page)).toEqual(["/e"]);
    await page.clock.runFor(61_000);
    expect(await address(page)).toBe(`${e.path}/copy`);
  });

  test("the way back leads to a copy only", async ({ page }) => {
    for (const path of ["https://evil.example/", "//evil.example/copy", "/e/../ru/copy", "/pricing", 5]) {
      await page.goto("/e");
      await page.evaluate((to) => history.replaceState({ estimateCopy: to }, "", "/e"), path);
      await page.reload();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("This estimate isn’t available");
      expect(await address(page)).toBe("/e");
    }
  });

  test("printed from the browser's menu, it comes back without afterprint: with the focus, or in time", async ({ page }) => {
    await page.clock.install();
    await stub(page, true);
    const e = await putEstimate({});
    await page.goto(`${e.path}/copy`);
    await expect(page.locator(".sheet")).toBeVisible();
    await page.clock.runFor(5000);
    expect(await address(page)).toBe(`${e.path}/copy`);
    const send = (name: string) => page.evaluate((n) => void window.dispatchEvent(new Event(n)), name);
    await send("beforeprint");
    expect(await address(page)).toBe("/e");
    await send("focus");
    expect(await address(page)).toBe(`${e.path}/copy`);
    await send("beforeprint");
    await page.clock.runFor(30_000);
    expect(await address(page), "the preview may still be open").toBe("/e");
    await page.clock.runFor(31_000);
    expect(await address(page)).toBe(`${e.path}/copy`);
  });
});
