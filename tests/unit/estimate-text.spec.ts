import { expect, test } from "@playwright/test";
import { CURRENCY_SYMBOLS, day, money } from "../../src/lib/estimate/format";
import { isolated } from "../../src/lib/estimate/direction";
import { isEmail, nameProblem, nameToSign, telOf } from "../../src/lib/estimate/person";
import { fill, WORDS } from "../../src/lib/estimate/words";

const NB = "\u00a0";

test("money: whole amounts without cents, cents where there are any, always on the copy", () => {
  expect(money(18400, "USD", "en")).toBe("$18,400");
  expect(money(18400.5, "USD", "en")).toBe("$18,400.50");
  expect(money(9999999.99, "USD", "es")).toBe("$9,999,999.99");
  expect(money(18400, "USD", "en", true)).toBe("$18,400.00");
  expect(money(0, "USD", "en")).toBe("$0");
  expect(money(18400, "RUB", "ru")).toBe(`18${NB}400${NB}₽`);
  expect(money(18400.5, "USD", "ru")).toBe(`18${NB}400,50${NB}$`);
});

test("money: every currency has a sign, letters keep a space, an unknown one shows its code", () => {
  for (const [code, sign] of Object.entries(CURRENCY_SYMBOLS)) {
    for (const lang of ["en", "ru", "es"] as const) expect(money(18400, code, lang), code).toContain(sign);
  }
  expect(money(18400, "AED", "en")).toBe(`AED${NB}18,400`);
  expect(money(18400, "XYZ", "en")).toBe(`XYZ${NB}18,400`);
  expect(money(1, "constructor", "en")).toBe(`constructor${NB}1`);
});

test("days: a day stays that day, a moment follows the time zone, nonsense is empty", () => {
  expect(day("2027-01-27", "en", "long", "America/Los_Angeles")).toBe("January 27, 2027");
  expect(day("2027-01-27", "ru")).toBe("27 января 2027");
  expect(day("2027-01-27", "es")).toBe("27 de enero de 2027");
  expect(day("2026-12-28T02:00:00Z", "en", "long", "America/Chicago")).toBe("December 27, 2026");
  expect(day("2026-12-28T02:00:00Z", "en", "long", "UTC")).toBe("December 28, 2026");
  expect(day(undefined, "en")).toBe("");
  expect(day("soon", "en")).toBe("");
});

test("names: people's names pass, a message in the wrong field does not", () => {
  for (const ok of ["Dana Whitcomb", "J. R. Ortiz", "Li", "Анна-Мария О'Нил", "Ana de la Cruz y Vega", "Tom Hale, Jr.", "Prof. Hale", "Dana Whitcomb, Tom Whitcomb", "Ana de la Cruz, Luis Vega, Jr.", "Проф. Белова"]) {
    expect(nameProblem(ok), ok).toBeNull();
  }
  for (const no of ["", "   ", "J", "...", "42"]) expect(nameProblem(no), no).toBe("empty");
  for (const no of ["Looks good, thanks!", "Can you start on Monday?", "yes please go ahead and start next week ok", "Dana, please call me first", "Looks good. Start Monday"]) {
    expect(nameProblem(no), no).toBe("message");
  }
  expect(nameProblem("Unit 5, Hale & Sons", "Unit 5, Hale & Sons")).toBeNull();
});

test("a name on the estimate longer than the door takes is cut to its limit and still accepted", () => {
  const long = `Unit 5, ${"Hale ".repeat(30)}`;
  expect([...nameToSign(long)].length).toBeLessThanOrEqual(80);
  expect(nameProblem(nameToSign(long), long)).toBeNull();
  expect(nameToSign(undefined)).toBe("");
});

test("email and phone", () => {
  expect(isEmail("dana@example.com")).toBe(true);
  for (const no of ["dana", "dana@", "dana@example", "a b@example.com"]) expect(isEmail(no), no).toBe(false);
  expect(telOf("(512) 555-0190")).toBe("tel:5125550190");
  expect(telOf("+7 (999) 123-45-67")).toBe("tel:+79991234567");
  for (const typed of ["(512) 555-0190 ext. 5", "512-555-0190 x5", "512-555-0190x5", "512 555 0190 #5", "512 555 0190, 5"]) {
    expect(telOf(typed), typed).toBe("tel:5125550190,5");
  }
  expect(telOf("+7 999 123-45-67 доб. 12")).toBe("tel:+79991234567,12");
  expect(telOf("512-555-0190 / 512-555-0191")).toBe("tel:5125550190");
  expect(telOf("512-555-0190, 512-555-0191")).toBe("tel:5125550190");
  for (const no of [undefined, "", "call me", "javascript:alert(1)"]) expect(telOf(no)).toBeNull();
});

test("words: the three languages say the same things and put in the same values", () => {
  const marks = (s: string) => new Set(s.match(/\{\w+\}/g) ?? []);
  const keys = Object.keys(WORDS.en) as (keyof typeof WORDS.en)[];
  for (const lang of ["ru", "es"] as const) {
    expect(Object.keys(WORDS[lang]).sort()).toEqual([...keys].sort());
    for (const key of keys) {
      expect(WORDS[lang][key], `${lang}.${key}`).toBeTruthy();
      const [here, english] = [marks(WORDS[lang][key]), marks(WORDS.en[key])];
      for (const mark of here) expect(english.has(mark), `${lang}.${key} ${mark}`).toBe(true);
      // The company's name may be left out where the language reads better so; a figure never.
      for (const mark of english) if (mark !== "{c}") expect(here.has(mark), `${lang}.${key} ${mark}`).toBe(true);
    }
  }
  expect(Object.values(WORDS.en).join(" ")).not.toMatch(/customer|contract\b/i);
});

test("a company named like one of our marks is not filled in twice", () => {
  expect(fill("{c} will do it for {p}", { c: "{p} Bros", p: "$1" })).toBe("{p} Bros will do it for $1");
});

test("typed text is isolated only where it could turn the text beside it", () => {
  expect(isolated("Whitfield Carpentry")).toBe("Whitfield Carpentry");
  expect(isolated("Мастерская Орлова")).toBe("Мастерская Орлова");
  for (const typed of ["Hale \u202Eylno", "שלום", "مرحبا"]) expect(isolated(typed)).toBe(`\u2068${typed}\u2069`);
});
