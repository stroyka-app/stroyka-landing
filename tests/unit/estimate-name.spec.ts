import { expect, test } from "@playwright/test";
import { nameOf } from "../../src/lib/estimate/name";
import type { Snapshot } from "../../src/lib/estimate/schema";
import { estimate } from "../estimate/seeds";

// The same cases as the app (estimate_name.dart) and the emails (estimate_name.ts) must read alike.

const name = (snapshot: Partial<Snapshot>) => nameOf(estimate({ snapshot: { title: undefined, ...snapshot } }).snapshot);
const lines = (...all: string[]) => all.map((text, i) => ({ id: `l${i}`, text }));

test("the title, in the client's language where there is one", () => {
  expect(name({ title: " Kitchen remodel " })).toBe("Kitchen remodel");
  expect(name({ title: "Kitchen remodel", translated: { title: "Ремонт кухни" } })).toBe("Ремонт кухни");
  expect(name({ title: "Kitchen remodel", translated: { title: " " } })).toBe("Kitchen remodel");
});

test("without a title the first line that says something, in the client's language where there is one", () => {
  expect(name({})).toBe("Remove the old cabinets and counters");
  expect(name({ title: "  ", work: lines(" ", "Install\n 14   cabinets") })).toBe("Install 14 cabinets");
  expect(name({ translated: { work: [{ id: "a", text: "Снять шкафы" }] } })).toBe("Снять шкафы");
  expect(name({ translated: { work: [{ id: "a", text: " " }, { id: "b", text: "Шкафы" }] } })).toBe("Remove the old cabinets and counters");
  expect(name({ work: lines("", " ") })).toBe("");
  expect(name({ work: [] })).toBe("");
});

test("a line is cut to 60 characters, on whole words and with no mark at the end; a title is not", () => {
  const long = "Frame, sheathe, wrap and flash the wall, set the windows, insulate, hang and finish the drywall";
  expect(name({ work: lines(long) })).toBe("Frame, sheathe, wrap and flash the wall, set the windows");
  expect(name({ title: long })).toBe(long);
  expect(name({ work: lines(`${"a".repeat(29)} ${"b".repeat(30)} c`) })).toBe(`${"a".repeat(29)} ${"b".repeat(30)}`);
  expect(name({ work: lines("a".repeat(60)) })).toBe("a".repeat(60));
  expect(name({ work: lines(`${"a".repeat(70)} b`) })).toBe(`${"a".repeat(70)} b`);
});
