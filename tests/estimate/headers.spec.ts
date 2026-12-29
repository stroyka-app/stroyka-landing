import type { APIResponse } from "@playwright/test";
import { approveButton, approved, expect, open, sign, test } from "./page";
import { putEstimate } from "./seeds";

// Brief: 1 our own host only, no cookies or storage; 2 wrong codes; 3 opening changes nothing.

function expectHeaders(res: APIResponse) {
  const h = res.headers();
  expect(h["cache-control"]).toContain("no-store");
  expect(h["referrer-policy"]).toBe("no-referrer");
  expect(h["x-robots-tag"]).toBe("noindex, nofollow");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["set-cookie"]).toBeUndefined();
  const csp = h["content-security-policy"];
  expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+';/);
  expect(csp).toContain("connect-src 'self'");
  expect(csp).not.toMatch(/https?:/);
}

test("the whole way leaves no cookie and nothing stored, and runs under its headers", async ({ page, context, request }) => {
  const e = await putEstimate();
  // Consent given on the website must not start anything here either.
  await context.addCookies([{ name: "sx_consent", value: "granted", url: "http://localhost" }]);
  expectHeaders(await request.get(e.path));
  await open(page, e.path);
  await sign(page);
  await approveButton(page).click();
  await expect(approved(page).first()).toBeVisible();
  await page.waitForTimeout(2500);
  expect((await context.cookies()).map((c) => c.name)).toEqual(["sx_consent"]);
  const kept = await page.evaluate(async () => [
    localStorage.length,
    sessionStorage.length,
    (await indexedDB.databases()).length,
    (await caches.keys()).length,
    (await navigator.serviceWorker?.getRegistrations())?.length ?? 0,
  ]);
  expect(kept).toEqual([0, 0, 0, 0, 0]);
  expectHeaders(await request.get(`${e.path}/copy`));
});

test("two visits get two nonces, and every script carries the one of its page", async ({ request }) => {
  const e = await putEstimate();
  const nonceOf = async () => {
    const res = await request.get(e.path);
    const nonce = /nonce-([^']+)/.exec(res.headers()["content-security-policy"])![1];
    for (const [tag] of (await res.text()).matchAll(/<(?:script|style)[^>]*>/g)) expect(tag).toContain(`nonce="${nonce}"`);
    return nonce;
  };
  expect(await nonceOf()).not.toBe(await nonceOf());
});

test("a wrong address: the same page as an unknown code, and nobody is named", async ({ page, request }) => {
  const e = await putEstimate();
  const wrong = ["/e/a.b", "/e/a/b", "/e/x", `/e/${"a".repeat(500)}`, `/ru${e.path}`, `/en${e.path}`, `${e.path}/x`, "/e", "/ru/e"];
  for (const path of wrong) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).toBe(404);
    expectHeaders(res);
    const html = await res.text();
    expect(html, path).toContain("This estimate isn’t available");
    expect(html, path).not.toContain("Whitfield");
  }
  const unknown = await request.get(`/e/${"A".repeat(43)}`);
  expect(await unknown.text()).toContain("This estimate isn’t available");
  await page.goto("/ru/e/abc");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This estimate isn’t available");
  expect(await e.calls()).toHaveLength(0);
});

test("opening, prefetching, HEAD and a preview robot change nothing", async ({ request }) => {
  const e = await putEstimate();
  await request.get(e.path);
  await request.get(e.path, { headers: { Purpose: "prefetch", "Sec-Purpose": "prefetch;prerender" } });
  await request.head(e.path);
  await request.get(`${e.path}/copy`);
  const robot = await request.get(e.path, { headers: { "User-Agent": "WhatsApp/2.23.20.0" } });
  const { calls, seen, estimate } = await e.state();
  expect(calls.every((c) => c.do === "read")).toBe(true);
  expect(seen).toBe(0);
  expect(estimate).toMatchObject({ state: "open", chat: [] });
  const head = /<head>[\s\S]*<\/head>/.exec(await robot.text())![0];
  expect(head).toContain('<meta property="og:title" content="Whitfield Carpentry"/>');
  expect(head).not.toMatch(/18,400|18400|Kitchen|Birch|Dana|og:image|og:description|name="description"/);
});

test("other methods are refused", async ({ request }) => {
  const e = await putEstimate();
  for (const method of ["POST", "PUT", "DELETE"]) expect((await request.fetch(e.path, { method })).status()).toBe(405);
  expect((await request.get("/api/e")).status()).toBe(405);
});

test("a slash at the end, and capitals: under the estimate's headers too", async ({ request }) => {
  const e = await putEstimate();
  const get = (path: string) => request.get(path, { maxRedirects: 0 });
  for (const path of [`${e.path}/`, `${e.path}/copy/`, `/ru${e.path}/`, "/e/a.b/", "/e/"]) {
    const res = await get(path);
    expect(res.status(), path).toBe(308);
    expect(res.headers().location, path).toBe(path.slice(0, -1));
    expect(res.headers(), path).toMatchObject({
      "cache-control": "no-store",
      "referrer-policy": "no-referrer",
      "x-robots-tag": "noindex, nofollow",
      "x-frame-options": "DENY",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
    });
  }
  for (const path of ["/E/a.b", "/RU/E/a.b", `/E/${e.code}`]) {
    const res = await get(path);
    expect(res.status(), path).toBe(404);
    expectHeaders(res);
  }
  // The website's own stay as they were.
  const other = await get("/start/?utm_source=x");
  expect(other.status()).toBe(308);
  expect(other.headers().location).toBe("/start?utm_source=x");
  expect(other.headers()["content-security-policy"]).toBeUndefined();
});
