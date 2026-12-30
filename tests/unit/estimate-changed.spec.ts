import { expect, test } from "@playwright/test";
import { changed } from "../../src/lib/estimate/changed";
import { viewSchema, type Was } from "../../src/lib/estimate/schema";
import { estimate } from "../estimate/seeds";

// The ordinary estimate: $18,400, good until 2027-01-27.
const same: Was = { total_with_tax: 18400, currency: "USD", valid_until: "2027-01-27", new: [], removed: [] };
const of = (was: Partial<Was>, snapshot = {}) => changed(estimate({ was: { ...same, ...was }, snapshot }));

test("nothing to tell without an older version", () => expect(changed(estimate())).toEqual([]));

test("each thing that differs is one fact, in the order of the page", () => {
  expect(of({ total_with_tax: 17200, valid_until: "2027-01-15", new: ["a", "b"], removed: ["Paint"] })).toEqual([
    { what: "total", was: 17200, currency: "USD" },
    { what: "date", was: "2027-01-15" },
    { what: "work", added: 2, removed: 1 },
  ]);
  expect(of({ currency: "CAD" })).toEqual([{ what: "total", was: 18400, currency: "CAD" }]);
  expect(of({ removed: ["Paint"] })).toEqual([{ what: "work", added: 0, removed: 1 }]);
});

test("a date that came, or went", () => {
  expect(of({ valid_until: undefined })).toEqual([{ what: "date" }]);
  expect(of({}, { valid_until: undefined })).toEqual([{ what: "noDate" }]);
  expect(of({ valid_until: undefined }, { valid_until: undefined })).toEqual([{ what: "details" }]);
});

test("an estimate that has ended is not told to be good until a day", () => {
  const ended = (was: Partial<Was>) => changed(estimate({ state: "expired", was: { ...same, ...was } }));
  expect(ended({ valid_until: "2027-01-15", removed: ["Paint"] })).toEqual([{ what: "work", added: 0, removed: 1 }]);
  expect(ended({ valid_until: "2027-01-15" })).toEqual([{ what: "details" }]);
  expect(ended({ valid_until: undefined })).toEqual([{ what: "details" }]);
});

test("a value that is no date counts as none", () => {
  expect(of({ valid_until: "soon" })).toEqual([{ what: "date" }]);
  expect(of({ valid_until: "" }, { valid_until: "soon" })).toEqual([{ what: "details" }]);
});

test("never a headline without a fact: when none of these differs it was a detail", () => {
  expect(of({})).toEqual([{ what: "details" }]);
});

test("the old date comes through the schema, and may be missing", () => {
  const read = (was: object) => viewSchema.parse({ ...estimate(), was }).was;
  expect(read({ valid_until: "2027-01-15" })).toEqual({ valid_until: "2027-01-15", new: [], removed: [] });
  expect(read({})).toEqual({ new: [], removed: [] });
});
