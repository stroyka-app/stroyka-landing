/** The door takes no longer name (estimate-page logic.ts). */
export const NAME_MAX = 80;

/** The client's name from the estimate, ready to sign with. There it may be longer. */
export const nameToSign = (onEstimate: string | undefined) => [...(onEstimate ?? "").trim()].slice(0, NAME_MAX).join("").trim();

/** Endings that follow a comma in a name. */
const AFTER_COMMA = /,\s*(jr|sr|ii|iii|iv|md|phd|esq|llc|inc)\.?$/i;
/** Longer words that end with a full stop inside a name. */
const TITLE = /(^|\s)(prof|capt|supt|messrs|проф|арх|инж)\.\s/giu;
/** Small words inside names. */
const PARTICLE = /^(de|del|la|las|los|y|and|van|von|der|den|da|di|dos|du|bin|al|и|фон)$/iu;

/** One of several people in one field: "Dana Whitcomb, Tom Whitcomb". A message goes on in small letters. */
const isPerson = (part: string) => {
  const words = part.trim().split(/\s+/);
  return words.length <= 5 && words.every((w) => PARTICLE.test(w) || !/^\p{Ll}/u.test(w));
};

/**
 * Why this cannot stand as a name: nothing to read in it, or a message typed into the wrong field.
 * The name the contractor wrote on the estimate is always accepted as it is.
 */
export function nameProblem(raw: string, onEstimate?: string): "empty" | "message" | null {
  const name = raw.trim();
  if (!/\p{L}.*\p{L}/u.test(name)) return "empty";
  if (name === nameToSign(onEstimate)) return null;
  const plain = name.replace(AFTER_COMMA, "").replace(TITLE, " ").trim();
  if (/[!?;:\d]|\p{L}{4,}\.\s/u.test(plain)) return "message";
  const people = plain.split(",");
  if (people.length > 1) return people.every(isPerson) ? null : "message";
  return plain.split(/\s+/).length > 7 ? "message" : null;
}

/** As the door checks it (estimate-page logic.ts). */
export const isEmail = (s: string) =>
  s.length <= 254 && /^[A-Za-z0-9.!#$%'*+/=^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(s);

/** The digit before an "x" is part of the number and is put back. No lookbehind: Safari before 16.4 has none. */
const EXTENSION = /(?:\bext(?:ension)?\b\.?|доб\.?|\bx|#|,|(\d)x)\s*:?\s*(\d{1,6})\s*$/iu;

/**
 * The href of a phone a boss typed, or null when it is no number one can call. An extension is
 * dialed after a pause (the comma); of two numbers in one field the first is called.
 */
export function telOf(phone: string | undefined): string | null {
  const typed = (phone ?? "").trim();
  const extension = EXTENSION.exec(typed)?.[2];
  const numbers = typed
    .replace(EXTENSION, "$1")
    .split(/[/;,]|\p{L}{2,}\.?/u)
    .map((part) => part.trim().replace(/(?!^\+)\D/g, ""));
  const number = numbers.find((n) => /^\+?\d{5,15}$/.test(n));
  return number ? `tel:${number}${extension ? `,${extension}` : ""}` : null;
}

/** The href of an email address a boss typed, or null when it is none. */
export function mailOf(email: string | undefined): string | null {
  const typed = (email ?? "").trim();
  if (!isEmail(typed)) return null;
  const at = typed.lastIndexOf("@");
  return `mailto:${encodeURIComponent(typed.slice(0, at))}@${typed.slice(at + 1)}`;
}
