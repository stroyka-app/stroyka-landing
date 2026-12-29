import { expect, test } from "@playwright/test";
import { putEstimate } from "./seeds";

// POST /api/e on its own.

const HERE = { "Sec-Fetch-Site": "same-origin" };

test("only our own page may call it, with JSON, within 64 KB", async ({ request }) => {
  const e = await putEstimate();
  const data = { do: "read", code: e.code };
  const post = (headers: Record<string, string>, body: unknown = data) => request.post("/api/e", { headers, data: body as object });
  expect((await post(HERE)).status()).toBe(200);
  expect((await post({ Origin: "http://localhost:3910", Host: "localhost:3910" })).status()).toBe(200);
  for (const site of ["cross-site", "same-site", "none"]) expect((await post({ "Sec-Fetch-Site": site })).status(), site).toBe(403);
  expect((await post({ Origin: "https://evil.example" })).status()).toBe(403);
  expect((await post({})).status()).toBe(403);
  expect((await request.post("/api/e", { headers: { ...HERE, "Content-Type": "text/plain" }, data: JSON.stringify(data) })).status()).toBe(415);
  expect((await post(HERE, { ...data, filler: "x".repeat(70_000) })).status()).toBe(400);
  expect((await request.post("/api/e", { headers: { ...HERE, "Content-Type": "application/json" }, data: Buffer.from("{oops") })).status()).toBe(400);
  expect(await e.calls()).toHaveLength(2);
});

test("a wrong code gets the answer of an unknown one, and nothing is asked", async ({ request }) => {
  for (const code of ["a", "a.b", "a".repeat(500), 5, null, "A".repeat(43)]) {
    const res = await request.post("/api/e", { headers: HERE, data: { do: "read", code } });
    expect(res.status()).toBe(404);
    expect(await res.json()).toEqual({ reply: "gone" });
  }
});

test("the visitor is Vercel's, never one the caller names", async ({ request }) => {
  const e = await putEstimate();
  const data = { do: "read", code: e.code, visitor: "6.6.6.6" };
  await request.post("/api/e", { headers: { ...HERE, "X-Forwarded-For": "6.6.6.6", "X-Real-IP": "6.6.6.6" }, data });
  await request.post("/api/e", { headers: { ...HERE, "x-vercel-forwarded-for": "203.0.113.9" }, data });
  expect((await e.calls()).map((c) => c.visitor)).toEqual(["127.0.0.1", "203.0.113.9"]);
});

test("a door that never answers: 10 seconds, then the page can be tried again", async ({ page }) => {
  const e = await putEstimate();
  await e.nextRead("hang");
  const start = Date.now();
  await page.goto(e.path);
  expect(Date.now() - start).toBeGreaterThan(9000);
  expect(Date.now() - start).toBeLessThan(13_000);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The estimate didn’t load");
  await page.getByRole("link", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Kitchen remodel");
});
