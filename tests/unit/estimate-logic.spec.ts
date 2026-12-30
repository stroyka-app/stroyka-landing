import { expect, test } from "@playwright/test";
import { createNonce, estimateCsp, estimateHeaders } from "../../src/lib/estimate/headers";
import { clean, nextView, paperOf, sameWords, wasSaid } from "../../src/lib/estimate/paper";
import { EXCEPT_ESTIMATES, isCode, isEstimatePage, isEstimatePath } from "../../src/lib/estimate/path";
import { requestFor } from "../../src/lib/estimate/request";
import { callSchema, viewSchema } from "../../src/lib/estimate/schema";
import { fitSignature, inkOf, longEnough, MAX_POINTS, MAX_STROKES, pathOf, type Point } from "../../src/lib/estimate/signature";
import { askDoor, visitorOf } from "../../src/lib/estimate/door";
import { estimate, RUSSIAN, SIGNATURE } from "../estimate/seeds";

const CODE = "a".repeat(43);

test("codes and addresses", () => {
  expect(isCode(CODE)).toBe(true);
  for (const no of ["", "a", "a".repeat(42), "a".repeat(44), "a".repeat(500), `${"a".repeat(42)}.`, `${CODE}\n`, 5]) {
    expect(isCode(no)).toBe(false);
  }
  for (const yes of ["/e", "/e/", "/e/x", "/ru/e/x", "/es/e", "/E/x"]) expect(isEstimatePath(yes), yes).toBe(true);
  for (const no of ["/", "/es", "/en", "/example", "/estimate", "/ru/enter", "/api/e"]) expect(isEstimatePath(no), no).toBe(false);
  expect(isEstimatePage(`/e/${CODE}`)).toBe(true);
  expect(isEstimatePage(`/e/${CODE}/copy`)).toBe(true);
  for (const no of [`/ru/e/${CODE}`, `/E/${CODE}`, `/e/${CODE}/x`, `/e/${CODE}/copy/x`, "/e/x"]) expect(isEstimatePage(no), no).toBe(false);
});

test("the website's own headers skip exactly the estimate's addresses", () => {
  const rule = new RegExp(`^${EXCEPT_ESTIMATES}$`);
  for (const yes of ["/", "/es", "/en/start", "/estimate", "/api/e", "/e.png"]) expect(rule.test(yes), yes).toBe(true);
  for (const no of ["/e", "/e/x", "/ru/e/x"]) expect(rule.test(no), no).toBe(false);
});

test("headers: a nonce of its own each time, nothing from another host, nothing inline", () => {
  const one = createNonce();
  expect(one).not.toBe(createNonce());
  const csp = estimateCsp(one);
  expect(csp).toContain(`script-src 'self' 'nonce-${one}';`);
  expect(csp).not.toMatch(/https?:|\*|unsafe-eval/);
  expect(csp.replace("style-src-attr 'unsafe-inline'", "")).not.toContain("unsafe-inline");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(() => estimateCsp("x'; script-src *")).toThrow();
  expect(estimateHeaders(csp)).toMatchObject({
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow",
  });
});

test("the visitor's address comes from Vercel's header only", () => {
  const all = { "x-forwarded-for": "6.6.6.6", "x-real-ip": "6.6.6.6", "cf-connecting-ip": "6.6.6.6" };
  expect(visitorOf(new Headers({ ...all, "x-vercel-forwarded-for": "203.0.113.9" }))).toBe("203.0.113.9");
  expect(visitorOf(new Headers(all))).toBe("127.0.0.1");
});

test("without its variables the door is not asked, and the page says it could not load", async () => {
  const { ESTIMATE_PAGE_URL: url, ESTIMATE_PAGE_SECRET: secret } = process.env;
  delete process.env.ESTIMATE_PAGE_URL;
  delete process.env.ESTIMATE_PAGE_SECRET;
  try {
    expect(await askDoor({ do: "read", code: CODE }, "127.0.0.1")).toEqual({ reply: "unavailable" });
  } finally {
    if (url !== undefined) process.env.ESTIMATE_PAGE_URL = url;
    if (secret !== undefined) process.env.ESTIMATE_PAGE_SECRET = secret;
  }
});

test("a retry keeps its id only for unchanged content", () => {
  let n = 0;
  const make = () => `id${++n}`;
  const first = requestFor(null, { text: "a" }, make);
  expect(requestFor(first, { text: "a" }, make).id).toBe("id1");
  expect(requestFor(first, { text: "b" }, make).id).toBe("id2");
  expect(requestFor(null, 1).id).toMatch(/^[0-9a-f]{32}$/);
});

test("signature: numbers within the door's caps, and drawn from numbers", () => {
  const long = Array.from({ length: 70 }, (_, s) => Array.from({ length: 200 }, (_, i): Point => [i + 0.123, s * 2 + 0.456]));
  const sent = fitSignature(long);
  expect(sent.length).toBe(MAX_STROKES);
  expect(sent.flat().length).toBeLessThanOrEqual(MAX_POINTS);
  expect(sent[0][0]).toEqual([0.1, 0.5]);
  expect(sent[0].at(-1)).toEqual([199.1, 0.5]);
  expect(longEnough([])).toBe(false);
  expect(longEnough([[[5, 5]]])).toBe(false);
  expect(longEnough(SIGNATURE)).toBe(true);
  expect(pathOf(SIGNATURE[0])).toMatch(/^[MQL\d .-]+$/);
  expect(inkOf([])).toBeNull();
  expect(inkOf(undefined)).toBeNull();
  expect(inkOf(SIGNATURE)?.box).toBe("16 30 250 78");
});

test("a signature that is not numbers never reaches the page", () => {
  const view = (signature: unknown) => ({ reply: "ok", ...estimate(), state: "approved", answer: { kind: "approved", by_phone: false, name: "D", signature } });
  expect(viewSchema.safeParse(view(SIGNATURE)).success).toBe(true);
  const parsed = viewSchema.safeParse(view([[['"><script>', 1]]]));
  expect(JSON.stringify(parsed.success ? parsed.data : {})).not.toContain("script");
});

test("calls: only what the door knows, within its limits", () => {
  const request = "a".repeat(32);
  const ok = [
    { do: "read", code: CODE },
    { do: "seen", code: CODE, version: 1 },
    { do: "approve", code: CODE, version: 1, request, name: "Dana Whitcomb", signature: SIGNATURE },
    { do: "decline", code: CODE, version: 1, request },
    { do: "ask", code: CODE, version: 1, request, text: "When?" },
    { do: "report", code: CODE, reason: "other" },
  ];
  for (const call of ok) expect(callSchema.safeParse(call).success, call.do).toBe(true);
  const no = [
    { do: "delete", code: CODE },
    { do: "seen", code: CODE },
    { do: "approve", code: CODE, version: 1, request, name: "D".repeat(81) },
    { do: "approve", code: CODE, version: 1, name: "Dana" },
    { do: "ask", code: CODE, version: 1, request, text: "a".repeat(1001) },
    { do: "report", code: CODE, reason: "bored" },
  ];
  for (const call of no) expect(callSchema.safeParse(call).success, JSON.stringify(call).slice(0, 90)).toBe(false);
});

test("what the client reads: the translation where there is one, his own words where not", () => {
  const translated = { title: "Ремонт", work: [{ id: "a", text: "Снять шкафы" }] };
  const paper = paperOf(estimate({ snapshot: { reads: "ru", translated } }).snapshot);
  expect(paper).toMatchObject({ lang: "ru", title: "Ремонт", excluded: ["Appliances", "painting"] });
  expect(paper.work.slice(0, 2).map((l) => l.text)).toEqual(["Снять шкафы", "Install 14 new cabinets"]);
});

test("prices show per line only when the contractor chose so", () => {
  const work = [{ id: "a", text: "Tile", price: 5 }];
  expect(paperOf(estimate({ snapshot: { work, per_line: false } }).snapshot).work[0].price).toBeUndefined();
  expect(paperOf(estimate({ snapshot: { work, per_line: true } }).snapshot).work[0].price).toBe(5);
});

test("what is new stays on the page after `seen`, and is worked out when the door no longer says it", () => {
  const was = { total_with_tax: 17200, currency: "USD", new: ["d"], removed: ["Paint"] };
  const two = estimate({ version: 2, was });
  expect(nextView(two, estimate({ version: 2 })).was).toEqual(was);
  const one = estimate({ ...RUSSIAN });
  const after = estimate({ version: 2, snapshot: { ...RUSSIAN.snapshot, total_with_tax: 100, work: [...RUSSIAN.snapshot!.work!.slice(1), { id: "n", text: "Новое" }] } });
  expect(nextView(one, after).was).toEqual({ total_with_tax: 18400, currency: "USD", valid_until: "2027-01-27", new: ["n"], removed: ["Снять старые шкафы и столешницы"] });
  expect(nextView(one, estimate({ ...RUSSIAN })).was).toBeUndefined();
});

test("a question counts as sent only when it is there once more than before", () => {
  const said = { from: "client" as const, text: "When?", at: "2026-12-28T10:00:00Z" };
  const before = estimate({ chat: [said] });
  expect(wasSaid(before, before, "When?")).toBe(false);
  expect(wasSaid(before, estimate({ chat: [said, said] }), " When? ")).toBe(true);
  expect(wasSaid(before, estimate({ chat: [said, { ...said, line: "Tile" }] }), "When?")).toBe(false);
});

test("a question about one line is not taken for the same question about another", () => {
  const before = estimate();
  const about = (line: string) => estimate({ chat: [{ from: "client", text: "How much?", line, at: "2026-12-28T10:00:00Z" }] });
  expect(wasSaid(before, about("Tile backsplash"), "How much?", "d")).toBe(true);
  expect(wasSaid(before, about("Tile backsplash"), "How much?", "b")).toBe(false);
  // The line was reworded or taken out in the meantime: the version it was asked in still knows it.
  expect(wasSaid(before, { ...about("Tile backsplash"), version: 2, snapshot: estimate({ snapshot: { work: [] } }).snapshot }, "How much?", "d")).toBe(true);
});

test("words are compared the way the door stores them", () => {
  expect(clean(" \u202ACall me\u202C\u2028tomorrow\r\nor\rFriday\u0007 ")).toBe("Call me\ntomorrow\nor\nFriday");
  expect(clean("a\tb \u2066x\u2069")).toBe("a\tb x");
  expect(clean("half \uD83D, whole \u{1F642}")).toBe("half \uFFFD, whole \u{1F642}");
  expect(sameWords("\u202A512 555 0190\u202C", "512 555 0190")).toBe(true);
  expect(sameWords("one\u2028two", "one\ntwo")).toBe(true);
  // Joiners and direction marks that languages need stay, as at the door.
  expect(clean("\u0645\u06CC\u200C\u062E")).toBe("\u0645\u06CC\u200C\u062E");
  const was = estimate();
  const now = estimate({ chat: [{ from: "client", text: "Call me\ntomorrow", at: "2026-12-28T10:00:00Z" }] });
  expect(wasSaid(was, now, "\u202ACall me\u202C\u2028tomorrow")).toBe(true);
});

test("the page's limit counts what the door counts", () => {
  const call = (text: string) => callSchema.safeParse({ do: "ask", code: CODE, version: 1, request: "a".repeat(32), text }).success;
  expect(call(`\u202A${"a".repeat(1000)}\u202C`)).toBe(true);
  expect(call("a".repeat(1001))).toBe(false);
});
