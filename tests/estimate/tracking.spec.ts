import { expect, test, type Page } from "@playwright/test";
import { putEstimate } from "./seeds";

// The website tracks (after consent), the client's page never does: same build, same browser.

test.use({ extraHTTPHeaders: { "x-vercel-ip-country": "US" } });

/** Every tracker the page asks for; other hosts are stopped before anything leaves. */
async function watch(page: Page, site: string): Promise<Set<string>> {
  const found = new Set<string>();
  await page.route(/.*/, (route) => {
    const url = new URL(route.request().url());
    const ours = url.origin === site;
    if (!ours) found.add(url.hostname.split(".").slice(-2).join("."));
    if (ours && /^\/(_vercel|ingest)\/|149e9513-01fa-4fb0/.test(url.pathname)) found.add(url.pathname.split("/").slice(0, 3).join("/"));
    return ours ? route.continue() : route.abort();
  });
  return found;
}

test("tracking loads on the website and never on an estimate", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "sx_consent", value: "granted", url: baseURL! }]);
  const found = await watch(page, baseURL!);
  await page.goto("/");
  await expect.poll(() => [...found].join(" "), { timeout: 15_000 }).toMatch(/facebook\.(net|com)/);
  await expect.poll(() => [...found].join(" "), { timeout: 15_000 }).toMatch(/posthog\.com|ingest/);
  await expect.poll(() => [...found].join(" ")).toContain("/_vercel/insights");

  // A tab of its own: the website's page says goodbye to PostHog when it is left.
  const e = await putEstimate();
  const tab = await context.newPage();
  const here = await watch(tab, baseURL!);
  for (const path of [e.path, `${e.path}/copy`, "/e/x", "/ru/e/x"]) {
    here.clear();
    await tab.goto(path);
    await tab.waitForTimeout(2500);
    expect([...here], path).toEqual([]);
    expect(await tab.evaluate(() => ["fbq", "posthog", "va", "__SENTRY__"].filter((k) => k in window)), path).toEqual([]);
  }
});
