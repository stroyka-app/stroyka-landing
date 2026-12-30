import type { Snapshot } from "./schema";

// What an estimate is called: the title, without one the first line of work. The rule and the cut of the
// app (job-costing-app estimate_name.dart) and of the emails (estimate_name.ts): keep them the same.

const NAME_LENGTH = 60;

/** Whole words. A single longer word stays whole. */
function shortened(name: string): string {
  if (name.length <= NAME_LENGTH) return name;
  const cut = name.lastIndexOf(" ", NAME_LENGTH);
  return cut <= 0 ? name : name.slice(0, cut).replace(/[\s,;:.-]+$/, "");
}

/** In the language the client reads where it has the words. "" when it has neither. */
export function nameOf({ title, translated: his, work }: Snapshot): string {
  const own = his?.title?.trim() || title?.trim();
  if (own) return own;
  const words = new Map((his?.work ?? []).map((l) => [l.id, l.text?.trim()]));
  const first = work.map((l) => l.text.trim() && (words.get(l.id) || l.text.trim())).find((text) => text);
  return first ? shortened(first.replace(/\s+/g, " ")) : "";
}
