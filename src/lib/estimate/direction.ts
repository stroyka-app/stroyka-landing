// What people typed may run from right to left, or hold characters that turn the text after them
// round. On the page it stands in <bdi>; here is the same for places that take only a string.

const TURNS = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]|\p{Script=Arabic}|\p{Script=Hebrew}/u;
const FIRST_STRONG_ISOLATE = "\u2068";
const POP_ISOLATE = "\u2069";

/** Unchanged for ordinary text. Nothing is ever taken out. */
export const isolated = (typed: string) =>
  TURNS.test(typed) ? `${FIRST_STRONG_ISOLATE}${typed}${POP_ISOLATE}` : typed;
