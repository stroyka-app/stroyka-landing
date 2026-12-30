import { nameOf } from "./name";
import type { Lang, Snapshot, View, Was } from "./schema";

/** The estimate as the client reads it: the translation where there is one, his own words where not. */
export interface Paper {
  lang: Lang;
  /** Its title, without one its first line of work. "" when it has neither. */
  name: string;
  note: string;
  excluded: string[];
  work: { id: string; text: string; price?: number }[];
}

export function paperOf(s: Snapshot): Paper {
  const t = s.translated;
  const said = new Map((t?.work ?? []).map((l) => [l.id, l.text]));
  return {
    lang: s.reads,
    name: nameOf(s),
    note: t?.note || s.note || "",
    excluded: t?.excluded?.length ? t.excluded : s.excluded,
    work: s.work.map((l) => ({
      id: l.id,
      text: said.get(l.id) || l.text,
      ...(s.per_line && l.price !== undefined ? { price: l.price } : {}),
    })),
  };
}

/** What changed between two versions this page has shown itself. */
function changes(old: View, now: View): Was {
  const before = new Set(old.snapshot.work.map((l) => l.text));
  const after = new Set(now.snapshot.work.map((l) => l.text));
  const read = paperOf(old.snapshot).work;
  return {
    total_with_tax: old.snapshot.total_with_tax,
    currency: old.snapshot.currency,
    valid_until: old.snapshot.valid_until,
    new: now.snapshot.work.filter((l) => !before.has(l.text)).map((l) => l.id),
    removed: old.snapshot.work.flatMap((l, i) => (after.has(l.text) ? [] : [read[i].text])),
  };
}

/**
 * The estimate to show after a reply. The door says what changed only until the new version counts
 * as seen, so the page keeps it for as long as that version is on screen.
 */
export function nextView(old: View, now: View): View {
  if (now.was) return now;
  const was = now.version === old.version ? old.was : now.version > old.version ? changes(old, now) : undefined;
  return was ? { ...now, was } : now;
}

// As the door cleans what is written (estimate-page logic.ts, cleanText): one kind of line break, no
// control characters, no marks that turn the text round. Half a character becomes U+FFFD there; done
// by hand here, because Safari before 16.4 has no toWellFormed.
const CONTROLS = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g;
const HALVES = /[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g;

/** The words as the door stores them. */
export const clean = (s: string): string =>
  s
    .replace(HALVES, (c) => (c.length === 2 ? c : "\uFFFD"))
    .replace(/\r\n?|[\u2028\u2029]/g, "\n")
    .replace(CONTROLS, "")
    .trim();

/** Something a person can see. The door takes anything else for nothing at all. */
export const says = (s: string): boolean =>
  /[\p{L}\p{N}\p{P}\p{S}]/u.test(clean(s).replace(/\p{Default_Ignorable_Code_Point}/gu, ""));

/** Length as the door and Postgres count it: characters, not UTF-16 halves. */
export const lengthOf = (s: string): number => [...clean(s)].length;

export const sameWords = (a: string, b: string): boolean => clean(a) === clean(b);

/**
 * True when this text of the client's is in the thread once more than before: it was saved. A
 * question about a line (its id) counts only for that line, by its words in either version.
 */
export function wasSaid(old: View, now: View, text: string, line?: string): boolean {
  const names = [old, now].map((v) => v.snapshot.work.find((l) => l.id === line)?.text);
  const about = (said?: string) => (line ? !!said && names.includes(said) : !said);
  const count = (v: View) =>
    v.chat.filter((m) => m.from === "client" && about(m.line) && sameWords(m.text, text)).length;
  return count(now) > count(old);
}
