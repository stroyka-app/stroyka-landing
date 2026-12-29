import { expect, test } from "@playwright/test";
import type { View } from "../../src/lib/estimate/schema";
import { isTaken, settle, type Call, type Place, type Verdict } from "../../src/lib/estimate/settle";
import { estimate } from "../estimate/seeds";

// What becomes of the client's words, as a table: every place x every state of its call x every state
// of the estimate x whether the thread has the words x whether they were changed since x whether the
// server was asked again. "d" is a line of the ordinary estimate.

const WORDS = "Which color?";
const PLACES: Place[] = ["sign", "no", "talk", "date", "line:d"];
const FATES = ["never", "running", "answered", "refused", "unknown"] as const;
const SERVER = ["open", "declined", "approved", "expired", "without the line", "new version"] as const;
type Server = (typeof SERVER)[number];

const said = (place: Place) => ({ from: "client" as const, text: WORDS, at: "2026-12-28T10:00:00Z", ...(place === "line:d" ? { line: "Tile backsplash" } : {}) });
const viewOf = (server: Server, chat: View["chat"]): View => {
  const base = estimate({ chat });
  if (server === "without the line") return { ...base, version: 2, snapshot: { ...base.snapshot, work: base.snapshot.work.filter((l) => l.id !== "d") } };
  if (server === "new version") return { ...base, version: 2 };
  return { ...base, state: server };
};

/** Written out by hand, not worked out: in which states of the estimate a place is gone. */
const GONE: Record<string, Server[]> = {
  sign: ["approved", "expired"],
  no: ["declined", "approved", "expired"],
  talk: [],
  date: ["open", "declined", "approved", "without the line", "new version"],
  "line:d": ["approved", "without the line"],
};

const keep = (id: "keep" | "drop"): Verdict => ({ words: "keep", id, stored: false, tell: null });
const CLEARED: Verdict = { words: "clear", id: "drop", stored: true, tell: null };
const movedWith = (id: "keep" | "drop"): Verdict => ({ words: "move", id, stored: false, tell: "unsent" });

interface Row {
  place: Place;
  fate: (typeof FATES)[number];
  server: Server;
  /** How often the thread has the words: before the first try, and now. */
  thread: readonly [number, number];
  changed: boolean;
  checked: boolean;
}

function expected({ place, fate, server, thread: [before, now], changed, checked }: Row): Verdict {
  const gone = GONE[place].includes(server);
  const unsent = (id: "keep" | "drop") => (gone && place !== "date" ? movedWith(id) : keep(id));
  if (fate === "never") return unsent("drop");
  // 1. The thread or the answer has them.
  if (fate === "answered" || now > before) return changed ? unsent("drop") : CLEARED;
  if (fate === "running") return keep("keep");
  if (fate === "refused") return unsent("drop");
  // 2. Nobody knows. An approval and a "not now" are settled by a state that takes no more of them.
  if (gone && (place === "sign" || place === "no")) return movedWith("drop");
  if (changed) return unsent("keep");
  if (!gone || place === "date") return keep("keep");
  return { words: "keep", id: "keep", stored: false, tell: checked ? "unconfirmed" : "check" };
}

const ROWS: Row[] = PLACES.flatMap((place) =>
  FATES.flatMap((fate) =>
    SERVER.flatMap((server) =>
      ([[0, 0], [0, 1], [1, 1], [1, 2]] as const).flatMap((thread) =>
        [false, true].flatMap((changed) => [false, true].map((checked) => ({ place, fate, server, thread, changed, checked }))),
      ),
    ),
  ),
);

const caseOf = ({ place, fate, server, thread: [before, now], changed, checked }: Row) => {
  const times = (n: number) => Array.from({ length: n }, () => said(place));
  const call: Call | undefined = fate === "never" ? undefined : { id: "one", words: WORDS, fate, checked, before: estimate({ chat: times(before) }) };
  return { place, words: changed ? `${WORDS} And how high?` : WORDS, call, now: viewOf(server, times(now)) };
};

test("every place x call x estimate x thread", () => {
  expect(ROWS).toHaveLength(5 * 5 * 6 * 4 * 2 * 2);
  for (const row of ROWS) expect(settle(caseOf(row)), JSON.stringify(row)).toEqual(expected(row));
});

test("the four rules, over the whole table", () => {
  for (const row of ROWS) {
    const { place, fate, thread: [before, now], changed, server } = row;
    const verdict = settle(caseOf(row));
    const name = JSON.stringify(row);
    if (fate !== "never" && !changed && now > before) expect(verdict, name).toEqual(CLEARED);
    // An old message of the same words does not swallow a new one.
    if (fate !== "answered" && now === before) expect(verdict.stored, name).toBe(false);
    const stillOpen = fate === "running" || (fate === "unknown" && !(GONE[place].includes(server) && (place === "sign" || place === "no")));
    if (stillOpen && now === before) {
      expect(verdict.id, name).toBe("keep");
      if (!changed) expect(verdict.words, name).toBe("keep");
      if (!changed) expect(verdict.tell, name).not.toBe("unsent");
    }
    if (verdict.words === "move") expect(GONE[place], name).toContain(server);
    if (verdict.words === "clear") expect(verdict.stored, name).toBe(true);
  }
});

test("no words: nothing moves and nothing is told, whatever happened", () => {
  for (const row of ROWS) {
    const { call, ...rest } = caseOf(row);
    for (const nothing of ["", "  \n", "\u200B"]) {
      const verdict = settle({ ...rest, words: nothing, call: call && { ...call, words: "" } });
      expect(verdict.words, JSON.stringify(row)).not.toBe("move");
      if (row.place === "sign" || row.place === "no") expect(verdict.tell).toBeNull();
    }
  }
});

test("words wait beside a message field whose own message is open", () => {
  const now = viewOf("expired", []);
  const talk: Call = { id: "t", words: "Any news?", fate: "unknown", before: estimate() };
  expect(isTaken("Any news?", talk, now)).toBe(true);
  expect(isTaken("Any news? Tell me", talk, now)).toBe(false);
  expect(isTaken("Any news?", { ...talk, fate: "refused" }, now)).toBe(false);
  expect(isTaken("Any news?", talk, estimate({ chat: [{ from: "client", text: "Any news?", at: "2026-12-28T10:00:00Z" }] }))).toBe(false);
  expect(isTaken("", undefined, now)).toBe(false);
  expect(settle({ place: "sign", words: WORDS, now, fieldTaken: true })).toEqual({ words: "keep", id: "drop", stored: false, tell: "wait" });
  expect(settle({ place: "sign", words: WORDS, now, fieldTaken: false })).toEqual(movedWith("drop"));
});
