import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { crewWords, STROYKA_PLANS, stroykaPlanFor } from "../../src/data/competitors";
import { PRICES } from "../../src/data/pricing";
import { QUESTIONS } from "../../src/data/faq";

const LOCALES = ["en", "ru", "es"] as const;
const messages = (l: string) => readFileSync(`messages/${l}.json`, "utf8");
const terms = (l: string) => readFileSync(`src/app/[locale]/terms/content/${l}.tsx`, "utf8");

test("the ladder: Free is the owner and one worker, Starter 15, Pro no limit", () => {
  expect([1, 2, 15, 16].map((n) => stroykaPlanFor(n).name)).toEqual(["Free", "Starter", "Starter", "Pro"]);
  expect(STROYKA_PLANS.map(crewWords)).toEqual(["You and one worker", "You and up to 15 workers", "Unlimited workers"]);
  expect(stroykaPlanFor(2).monthly).toBe(PRICES.starter.monthly);
});

test("no language still sells the old free plan or an alert that does not exist", () => {
  const old = [/crews? (of )?up to (5|five)/i, /up to (5|five) workers/i, /3 active jobs/i, /overtime alerts/i,
    /до (5|пяти) (работников|человек)/i, /3 активных/i, /предупреждения о переработке/i,
    /hasta (5|cinco)/i, /3 obras activas/i, /alertas de horas extra/i];
  for (const l of LOCALES) for (const re of old) {
    expect(messages(l), `${l} ${re}`).not.toMatch(re);
    expect(terms(l), `terms ${l} ${re}`).not.toMatch(re);
  }
});

test("the English FAQ fallback says what the page says", () => {
  const items = JSON.parse(messages("en")).faq.items;
  for (const i of [4, 6]) expect(QUESTIONS[i].a).toBe(items[i].a);
});

test("the terms carry the same new clauses in every language", () => {
  for (const l of LOCALES) for (const n of ["6.1.", "6.7.", "6.8.", "7.7.", "15.4."]) {
    expect(terms(l).split(`<p>${n} `).length, `${l} ${n}`).toBe(2);
  }
});
