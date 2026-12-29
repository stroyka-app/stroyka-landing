/** The door takes no longer name (estimate-page logic.ts). */
export const NAME_MAX = 80;

/** The client's name from the estimate, ready to sign with. There it may be longer. */
export const nameToSign = (onEstimate: string | undefined) => [...(onEstimate ?? "").trim()].slice(0, NAME_MAX).join("").trim();

/** Endings that follow a comma in a name. */
const AFTER_COMMA = /,\s*(jr|sr|ii|iii|iv|md|phd|esq|llc|inc)\.?$/i;

/**
 * Why this cannot stand as a name: nothing to read in it, or a message typed into the wrong field.
 * The name the contractor wrote on the estimate is always accepted as it is.
 */
export function nameProblem(raw: string, onEstimate?: string): "empty" | "message" | null {
  const name = raw.trim();
  if (!/\p{L}.*\p{L}/u.test(name)) return "empty";
  if (name === nameToSign(onEstimate)) return null;
  const plain = name.replace(AFTER_COMMA, "");
  const aSentence = /[,!?;:\d]|\p{L}{4,}\.\s/u.test(plain) || plain.split(/\s+/).length > 7;
  return aSentence ? "message" : null;
}

/** As the door checks it (estimate-page logic.ts). */
export const isEmail = (s: string) =>
  s.length <= 254 && /^[A-Za-z0-9.!#$%'*+/=^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(s);

/** The href of a phone a boss typed, or null when it is no number one can call. */
export function telOf(phone: string | undefined): string | null {
  const digits = (phone ?? "").replace(/(?!^\+)\D/g, "");
  return /^\+?\d{5,15}$/.test(digits) ? `tel:${digits}` : null;
}
