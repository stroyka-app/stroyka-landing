// The id that makes a retry safe (contract at the top of estimate-page/index.ts): the same one only
// for unchanged content whose fate is unknown, a new one for everything else.

export interface Kept {
  content: string;
  id: string;
}

const newId = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
};

/** The id for this content: the kept one when nothing changed since, else a new one. */
export function requestFor(kept: Kept | null, content: unknown, make: () => string = newId): Kept {
  const text = JSON.stringify(content);
  return kept?.content === text ? kept : { content: text, id: make() };
}
