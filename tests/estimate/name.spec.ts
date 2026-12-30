import { expect, open, test } from "./page";
import { type Changes, LONG_LINE, putEstimate, RUSSIAN, SPANISH } from "./seeds";

// An estimate without a title goes by its first line of work, as in the app and in the emails.

const answer = { kind: "approved", name: "Dana Whitcomb", at: "2026-12-28T15:00:00Z", by_phone: false };
const only = (text: string): Changes => ({ snapshot: { work: [{ id: "a", text }] } });
const CASES: [string, Changes, string][] = [
  ["en", {}, "Remove the old cabinets and counters"],
  ["ru", RUSSIAN, "Снять старые шкафы и столешницы"],
  ["es", SPANISH, "Retirar los gabinetes y cubiertas viejos"],
  ["one line", only("Replace the front door"), "Replace the front door"],
  ["one long line", only(LONG_LINE), "Frame, sheathe, wrap and flash the wall, set the windows"],
];

for (const [what, changes, name] of CASES) {
  test(`${what}, no title: the page, the approved card and the copy say the first line`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const untitled = { ...changes, snapshot: { ...changes.snapshot, title: undefined } };
    const e = await putEstimate(untitled);
    await open(page, e.path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(name);
    // Every line still stands whole in the list, to be asked about.
    if (changes.snapshot?.work) await expect(page.locator(".work bdi").first()).toHaveText(changes.snapshot.work[0].text);
    // The tab and a link's preview name the company only: the work is the client's own business.
    expect(await page.locator("head").innerHTML()).not.toContain(name);

    const done = await putEstimate({ ...untitled, state: "approved", answer });
    await open(page, done.path);
    await expect(page.locator(".deed .lab")).toHaveText(name);
    await page.goto(`${done.path}/copy`);
    await expect(page.locator(".sheet .i b").nth(1)).toHaveText(name);
    expect(await page.title()).not.toContain(name);
  });
}

test("no title and no words in the work: the page is called an estimate, and the copy names no job", async ({ page }) => {
  const e = await putEstimate({ snapshot: { title: " ", work: [{ id: "a", text: "" }] } });
  await open(page, e.path);
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Estimate");
  await page.goto(`${e.path}/copy`);
  await expect(page.locator(".sheet .i > div")).toHaveCount(3);
});
