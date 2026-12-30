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
  expect(of({ valid_until: undefined }, { valid_until: undefined })).toEqual([{ what: "text" }]);
});

test("never a headline without a fact: when none of these differs it was the text", () => {
  expect(of({})).toEqual([{ what: "text" }]);
});

test("the old date comes through the schema, and may be missing", () => {
  const read = (was: object) => viewSchema.parse({ ...estimate(), was }).was;
  expect(read({ valid_until: "2027-01-15" })).toEqual({ valid_until: "2027-01-15", new: [], removed: [] });
  expect(read({})).toEqual({ new: [], removed: [] });
});
