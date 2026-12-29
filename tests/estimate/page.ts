import { expect, test as base, type Locator, type Page } from "@playwright/test";
import { SIGNATURE } from "./seeds";

/** Every test: nothing may leave our own site, and nothing may be refused by our own headers. */
export const test = base.extend<{ guard: void }>({
  guard: [
    async ({ page, baseURL }, use) => {
      const outside: string[] = [];
      const refused: string[] = [];
      page.on("request", (r) => {
        const url = new URL(r.url());
        if (/^https?:$/.test(url.protocol) && url.origin !== new URL(baseURL!).origin) outside.push(r.url());
      });
      page.on("console", (m) => {
        if (/Content.Security.Policy|hydrat|Minified React error/i.test(m.text())) refused.push(m.text());
      });
      // WebKit calls it an error when a page is left while it reads its own estimate.
      const left = /\/api\/e due to access control checks\.$/;
      page.on("pageerror", (e) => void (left.test(e.message) || refused.push(e.message)));
      await use();
      expect(outside, "requests to another host").toEqual([]);
      expect(refused, "refused or broken").toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const visible = (page: Page, selector: string): Locator => page.locator(selector).filter({ visible: true }).first();
export const approveButton = (page: Page) => page.getByRole("button", { name: /^Approve \$/ }).filter({ visible: true }).last();
export const dialog = (page: Page) => page.getByRole("dialog");
export const approved = (page: Page) => page.getByRole("heading", { level: 1, name: "Approved" });
/** No connection. */
export const NOT_SENT = "Not sent. Check your connection and try again.";
/** Our side failed. */
export const WRONG = "Not sent. Something went wrong on our side. Please try again in a moment.";
export const SLOW = "Not sent. Too many tries. Please try again later.";
export const REFUSED = "Not sent. Please check what you wrote and try again.";

export async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator("html[data-live]")).toHaveCount(1);
}

export async function draw(page: Page) {
  // The panel slides in: the box is only true once it stands.
  await expect.poll(async () => page.locator(".panel").evaluate((p) => getComputedStyle(p).transform)).toBe("none");
  await page.locator(".pad").scrollIntoViewIfNeeded();
  const box = (await page.locator(".pad svg").boundingBox())!;
  for (const [first, ...rest] of SIGNATURE) {
    await page.mouse.move(box.x + first[0], box.y + first[1]);
    await page.mouse.down();
    for (const [x, y] of rest) await page.mouse.move(box.x + x, box.y + y);
    await page.mouse.up();
  }
}

/** Opens the panel and signs, up to the last press. */
export async function sign(page: Page) {
  await approveButton(page).click();
  await draw(page);
}
