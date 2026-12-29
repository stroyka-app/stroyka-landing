import { approveButton, approved, dialog, expect, NOT_SENT, open, sign, SLOW, test, WRONG } from "./page";
import { putEstimate, RUSSIAN, SPANISH } from "./seeds";

// Brief: 5 no connection, 6 reply lost, 7 new version, 8 answered elsewhere, 9 double click, and
// a link taken back. Run in Chromium and in Safari's engine.

const lines = (page: import("@playwright/test").Page) => page.locator(".pad path");
const asks = (page: import("@playwright/test").Page) => page.getByRole("textbox", { name: /^Write to/ });

test("sign and approve: the server's yes, the name, the signature as numbers", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await sign(page);
  await page.getByRole("button", { name: "Add a message" }).click();
  await page.getByLabel(/message/i).fill("Any day but Friday");
  await approveButton(page).click();
  await expect(approved(page).first()).toBeVisible();
  // The moment ends by itself, at the top, with the keyboard on the word.
  await expect(page.locator(".moment")).toHaveCount(0, { timeout: 8000 });
  await expect(approved(page)).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator(".deed .ink path")).toHaveCount(2);
  await expect(page.locator(".deed")).toContainText("Dana Whitcomb");
  await expect(page.locator(".talk")).toContainText("Any day but Friday");
  await expect(page.getByRole("button", { name: /Approve|Not now/ })).toHaveCount(0);

  const [call] = await e.calls("approve");
  expect(call).toMatchObject({ version: 1, name: "Dana Whitcomb", words: "Any day but Friday" });
  const signature = call.signature as number[][][];
  expect(signature.length).toBe(2);
  expect(signature.flat(2).every((n) => typeof n === "number")).toBe(true);

  // And on a new visit it simply stands, without the moment.
  await open(page, e.path);
  await expect(approved(page)).toBeVisible();
  await expect(page.locator(".moment")).toHaveCount(0);
});

test("a name and a signature are needed", async ({ page }) => {
  const e = await putEstimate({ snapshot: { client: {} } });
  await open(page, e.path);
  await approveButton(page).click();
  await approveButton(page).click();
  await expect(page.locator(".panel .err").first()).not.toBeEmpty();
  await expect(page.getByLabel("Full name")).toBeFocused();
  await page.getByLabel("Full name").fill("Dana Whitcomb");
  await expect(page.locator(".panel .err").first()).toBeEmpty();
  await approveButton(page).click();
  await expect(page.locator(".panel .err").first()).not.toBeEmpty();
  expect(await e.calls("approve")).toHaveLength(0);
});

for (const how of ["no connection", "down", "slow_down"]) {
  test(`approve, ${how}: nothing is lost, never "Approved", the retry is the same request`, async ({ page, context }) => {
    const e = await putEstimate();
    await open(page, e.path);
    await sign(page);
    if (how === "no connection") await context.setOffline(true);
    else await e.next(how);
    await approveButton(page).click();
    const words = { "no connection": NOT_SENT, down: WRONG, slow_down: SLOW }[how]!;
    await expect(dialog(page).getByText(words)).toBeVisible();
    await expect(approved(page)).toHaveCount(0);
    await expect(page.getByLabel("Full name")).toHaveValue("Dana Whitcomb");
    await expect(lines(page)).toHaveCount(2);
    await context.setOffline(false);
    await approveButton(page).click();
    await expect(approved(page).first()).toBeVisible();
    const sent = await e.calls("approve");
    if (how !== "no connection") {
      expect(sent).toHaveLength(2);
      expect(sent[1].request).toBe(sent[0].request);
    }
  });
}

test("edited after a failure: a new request, because it is another answer", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await sign(page);
  await e.next("down");
  await approveButton(page).click();
  await expect(dialog(page).getByText(WRONG)).toBeVisible();
  await page.getByLabel("Full name").fill("Dana M. Whitcomb");
  await approveButton(page).click();
  await expect(approved(page).first()).toBeVisible();
  const sent = await e.calls("approve");
  expect(sent[1].request).not.toBe(sent[0].request);
});

test("saved, but the reply was lost: the page asks again and shows Approved", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await sign(page);
  await e.next("lost");
  await approveButton(page).click();
  await expect(approved(page).first()).toBeVisible();
  expect(await e.calls("approve")).toHaveLength(1);
});

test("saved, reply lost, and the read fails too: the retry shows Approved, once", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await sign(page);
  await e.next("lost");
  await e.nextRead("down");
  await approveButton(page).click();
  await expect(dialog(page).getByText(WRONG)).toBeVisible();
  await expect(approved(page)).toHaveCount(0);
  await approveButton(page).click();
  await expect(approved(page).first()).toBeVisible();
  const sent = await e.calls("approve");
  expect(sent[1].request).toBe(sent[0].request);
});

test("saved, then the link was taken back: the retry shows not available", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await sign(page);
  await e.next("lost");
  await e.nextRead("down");
  await approveButton(page).click();
  await expect(dialog(page).getByText(WRONG)).toBeVisible();
  await e.change({ gone: true });
  await approveButton(page).click();
  await expect(page.getByRole("heading", { name: "This estimate isn’t available" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Whitfield");
});

test("a question: failed keeps the words, a lost reply is recognised", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await asks(page).fill("When can you start?");
  await e.next("down");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText(WRONG)).toBeVisible();
  await expect(asks(page)).toHaveValue("When can you start?");
  await e.next("lost");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator(".talk .me")).toHaveCount(1);
  await expect(asks(page)).toHaveValue("");
});

test("no connection on a question and on Not now: the words are kept, and go out once it is back", async ({ page, context }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await asks(page).fill("When?");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText(NOT_SENT)).toBeVisible();
  await expect(asks(page)).toHaveValue("When?");
  await page.getByRole("button", { name: "Not now" }).click();
  await page.getByLabel("In your own words").fill("Too much");
  await page.getByRole("button", { name: /^Tell/ }).click();
  await expect(dialog(page).getByText(NOT_SENT)).toBeVisible();
  await expect(page.getByLabel("In your own words")).toHaveValue("Too much");
  await context.setOffline(false);
  await page.getByRole("button", { name: /^Tell/ }).click();
  await expect(page.locator(".card .news")).toContainText("You can still approve");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator(".talk .me")).toHaveCount(2);
});

test("a question about one line, where it stands", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await page.getByRole("button", { name: /Tile backsplash/ }).click();
  const field = page.locator(".work textarea");
  await expect(field).toBeFocused();
  await field.fill("Which color?");
  await e.next("down");
  await page.locator(".work .send").click();
  await expect(page.locator(".work").getByText(WRONG)).toBeVisible();
  await expect(field).toHaveValue("Which color?");
  await page.locator(".work .send").click();
  await expect(page.locator(".work [role=status]")).toBeVisible();
  await expect(page.locator(".talk .me")).toContainText("Tile backsplash");
  expect((await e.calls("ask")).at(-1)).toMatchObject({ line: "d", text: "Which color?" });
});

test("not now: failed keeps it, then it is told, and approving stays open", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await page.getByRole("button", { name: "Not now" }).click();
  await page.getByLabel("The price").check();
  await page.getByLabel("In your own words").fill("Over our budget");
  await e.next("down");
  await page.getByRole("button", { name: /^Tell/ }).click();
  await expect(dialog(page).getByText(WRONG)).toBeVisible();
  await expect(page.getByLabel("The price")).toBeChecked();
  await expect(page.getByLabel("In your own words")).toHaveValue("Over our budget");
  await page.getByRole("button", { name: /^Tell/ }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator(".card .news")).toContainText("You can still approve until January 27, 2027");
  await expect(page.getByRole("button", { name: "Not now" })).toHaveCount(0);
  const sent = await e.calls("decline");
  expect(sent[1]).toMatchObject({ reason: "price", words: "Over our budget", request: sent[0].request });
  await sign(page);
  await approveButton(page).click();
  await expect(approved(page).first()).toBeVisible();
});

test("a new version while signing: news, the old price, nothing approved, the name kept", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await sign(page);
  await page.getByLabel("Full name").fill("Dana M. Whitcomb");
  await e.newVersion({ total: 19900, total_with_tax: 19900 }, { total_with_tax: 18400, currency: "USD", new: ["d"], removed: ["Paint the ceiling"] });
  await approveButton(page).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator(".card .news")).toContainText("New version from Whitfield Carpentry");
  await expect(page.locator(".card .news")).toContainText("It was $18,400, now it is $19,900.");
  await expect(page.locator(".card .news")).toBeInViewport();
  await expect(page.getByRole("button", { name: /Tile backsplash/ })).toContainText("New");
  await expect(page.locator(".work del")).toHaveText("Paint the ceiling");
  await expect(approved(page)).toHaveCount(0);
  expect((await e.state()).estimate.state).toBe("open");
  // It counts as seen after a while, and the news stays on the page all the same.
  await expect.poll(async () => (await e.state()).seen, { timeout: 8000 }).toBe(2);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect.poll(async () => (await e.calls("read")).length).toBeGreaterThan(1);
  await expect(page.locator(".card .news")).toContainText("It was $18,400");
  // The name is still there; the signature was for the old price.
  await approveButton(page).click();
  await expect(page.getByLabel("Full name")).toHaveValue("Dana M. Whitcomb");
  await expect(lines(page)).toHaveCount(0);
});

test("`changed` with the same version is no news", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await sign(page);
  await e.change({ state: "expired" });
  await approveButton(page).click();
  await expect(page.getByText("This price ended on January 27, 2027")).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByText("New version")).toHaveCount(0);
});

const byPhone = { state: "approved", answer: { kind: "approved", name: "Dana Whitcomb", at: "2026-12-27", by_phone: true } };

test("approved by phone meanwhile: shown on the next press", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await sign(page);
  await e.change(byPhone);
  await approveButton(page).click();
  await expect(page.getByRole("heading", { level: 1, name: /Approved/ }).first()).toBeVisible();
  await expect(page.locator(".moment")).toHaveCount(0, { timeout: 8000 });
  await expect(page.locator(".deed")).toContainText("December 27, 2026");
  await expect(page.locator(".deed .ink, .deed .script")).toHaveCount(0);
});

test("approved in another tab: shown when this one is looked at again", async ({ page, context }) => {
  const e = await putEstimate();
  await open(page, e.path);
  const other = await context.newPage();
  await open(other, e.path);
  await sign(other);
  await approveButton(other).click();
  await expect(approved(other).first()).toBeVisible();
  await expect(approved(page)).toHaveCount(0);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(approved(page).first()).toBeVisible();
});

test("two quick presses are one request", async ({ page }) => {
  const e = await putEstimate();
  await open(page, e.path);
  await asks(page).fill("When?");
  await page.getByRole("button", { name: "Send" }).evaluate((b: HTMLElement) => (b.click(), b.click()));
  await expect(page.locator(".talk .me")).toHaveCount(1);
  await sign(page);
  await approveButton(page).evaluate((b: HTMLElement) => (b.click(), b.click()));
  await expect(approved(page).first()).toBeVisible();
  expect(await e.calls("ask")).toHaveLength(1);
  expect(await e.calls("approve")).toHaveLength(1);
});

test("expired: one press asks for a new date", async ({ page }) => {
  const e = await putEstimate({ state: "expired" });
  await open(page, e.path);
  await expect(page.getByRole("button", { name: /Approve/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Ask for a new date" }).filter({ visible: true }).click();
  await expect(page.locator(".talk .me")).toHaveCount(1);
  expect(await e.calls("ask")).toHaveLength(1);
});

for (const [lang, changes] of Object.entries({ ru: RUSSIAN, es: SPANISH })) {
  test(`${lang}: the browser draws the very page the server sent`, async ({ page }) => {
    // The guard of every test fails on a difference: Safari and the server order some days differently.
    const e = await putEstimate(changes);
    await open(page, e.path);
    await expect(page.locator(".talk li span").first()).toContainText(lang === "ru" ? "28 дек." : "28 dic");
    await page.goto(`${e.path}/copy`);
    await expect(page.locator("body")).toContainText(lang === "ru" ? "28 дек. 2026" : "28 dic 2026");
  });
}
