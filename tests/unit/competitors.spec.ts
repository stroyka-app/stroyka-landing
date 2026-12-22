import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { COMPETITORS, HIDDEN_PRICING, KNOWIFY } from "../../src/data/competitors";

test("Knowify Advanced: flat to 10 users, then $29 each (knowify.com/pricing, 2026-12-22)", () => {
  expect(KNOWIFY.costFor(1)).toBe(329);
  expect(KNOWIFY.costFor(10)).toBe(329);
  expect(KNOWIFY.costFor(11)).toBe(358);
  expect(KNOWIFY.costFor(25)).toBe(764);
});

test("a vendor that hides its price never has a figure too", () => {
  const hidden = HIDDEN_PRICING.map((h) => h.name);
  expect(hidden).toContain("Workyard");
  for (const c of COMPETITORS) expect(hidden).not.toContain(c.name);
});

test("no language still quotes a Workyard price", () => {
  for (const l of ["en", "ru", "es"]) {
    expect(readFileSync(`messages/${l}.json`, "utf8")).not.toContain("Workyard");
  }
});
