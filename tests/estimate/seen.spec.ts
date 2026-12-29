import { expect, open, test } from "./page";
import { putEstimate } from "./seeds";

// Brief 4: seen only after two seconds on screen.

const setVisible = (page: import("@playwright/test").Page, state: "visible" | "hidden") =>
  page.evaluate((s) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => s });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);

test("seen after two seconds on screen, once, with the version", async ({ page }) => {
  const e = await putEstimate({ version: 3 });
  await open(page, e.path);
  await page.waitForTimeout(1200);
  expect(await e.calls("seen")).toHaveLength(0);
  await expect.poll(async () => (await e.calls("seen")).length).toBe(1);
  await setVisible(page, "hidden");
  await setVisible(page, "visible");
  await page.waitForTimeout(2600);
  const seen = await e.calls("seen");
  expect(seen).toHaveLength(1);
  expect(seen[0].version).toBe(3);
});

test("a tab in the background does not count until it is looked at", async ({ page }) => {
  const e = await putEstimate();
  await page.addInitScript(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
  });
  await open(page, e.path);
  await page.waitForTimeout(3000);
  expect(await e.calls("seen")).toHaveLength(0);
  await setVisible(page, "visible");
  await page.waitForTimeout(1000);
  await setVisible(page, "hidden");
  await page.waitForTimeout(1800);
  expect(await e.calls("seen")).toHaveLength(0);
  await setVisible(page, "visible");
  await expect.poll(async () => (await e.calls("seen")).length).toBe(1);
});
