import type { Lang, Snapshot, View, Was } from "./schema";

/** The estimate as the client reads it: the translation where there is one, his own words where not. */
export interface Paper {
  lang: Lang;
  title: string;
  note: string;
  excluded: string[];
  work: { id: string; text: string; price?: number }[];
}

export function paperOf(s: Snapshot): Paper {
  const t = s.translated;
  const said = new Map((t?.work ?? []).map((l) => [l.id, l.text]));
  return {
    lang: s.reads,
    title: t?.title || s.title || "",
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

const plain = (s: string) => s.replace(/\r\n?/g, "\n").trim();

/** The same words, as the door stores them. */
export const sameWords = (a: string, b: string) => plain(a) === plain(b);

/** True when the contractor has these words of the client's, whatever they came with. */
export const hasSaid = (view: View, text: string) =>
  view.chat.some((m) => m.from === "client" && sameWords(m.text, text));

/** True when this text of the client's is in the thread once more than before: it was saved. */
export function wasSaid(old: View, now: View, text: string, line?: string): boolean {
  const count = (v: View) =>
    v.chat.filter((m) => m.from === "client" && !m.line === !line && sameWords(m.text, text)).length;
  return count(now) > count(old);
}
