import { sameWords, says, wasSaid } from "./paper";
import type { View } from "./schema";

// What becomes of words the client typed. The one place that decides it, for every form on the page:
// nothing else may clear words, move them, call them unsent or give up a request id.
//
//   1. The thread has them once more than when they were first sent: stored. Cleared, the id goes.
//      The same words written again after that are a new message with a new id.
//   2. Not known whether they were stored: they stay where they are, with the same id. Where their
//      place is gone, a fresh read decides; if it cannot, the page says that it could not confirm.
//   3. Certainly not stored and their place is gone: moved whole to the message field, as not sent.

/** Where on the page something is written. Each place looks after its own retries. */
export type Place = "sign" | "no" | "talk" | "date" | `line:${string}`;

/** The last answer sent from a place. */
export interface Call {
  id: string;
  /** The words that went with it, as typed. Empty when there were none. */
  words: string;
  /**
   * running: on its way. answered: the door said ok. refused: the door answered, and stored nothing.
   * unknown: no usable reply, it may have been stored or may still be.
   */
  fate: "running" | "answered" | "refused" | "unknown";
  /** The estimate as it was before the first try with this id. */
  before: View;
  /** The server has been read, or at least asked, since the call ended. */
  checked?: boolean;
}

export interface Verdict {
  words: "keep" | "clear" | "move";
  id: "keep" | "drop";
  /** Cleared because the contractor has them. */
  stored: boolean;
  /**
   * unsent: goes with "move". check: read the estimate again. unconfirmed: say that we do not know,
   * and offer nothing. wait: not sent, but the message field is still busy with another message.
   */
  tell: "unsent" | "check" | "unconfirmed" | "wait" | null;
}

/** The id of the work line this place belongs to. */
export const lineOf = (place: Place): string | undefined =>
  place.startsWith("line:") ? place.slice("line:".length) : undefined;

/** The page no longer has a form for this. */
export function isGone(place: Place, { state, snapshot }: View): boolean {
  const line = lineOf(place);
  if (line !== undefined) return state === "approved" || !snapshot.work.some((l) => l.id === line);
  if (place === "sign") return state === "approved" || state === "expired";
  if (place === "no") return state !== "open";
  if (place === "date") return state !== "expired";
  return false;
}

export const isStored = (place: Place, call: Call, now: View): boolean =>
  call.fate === "answered" || wasSaid(call.before, now, call.words, lineOf(place));

/** The message field holds a message whose fate is open: nothing may be mixed into it. */
export const isTaken = (draft: string, call: Call | undefined, now: View): boolean =>
  !!call && (call.fate === "running" || call.fate === "unknown") && sameWords(draft, call.words) && !isStored("talk", call, now);

export interface Case {
  place: Place;
  /** What stands in the place now. It may have been changed since it was sent. */
  words: string;
  /** Undefined: nothing was sent from here, or its fate is settled. */
  call?: Call;
  /** The estimate as last read from the server. */
  now: View;
  /** See isTaken. */
  fieldTaken?: boolean;
}

const STAY = { words: "keep", stored: false, tell: null } as const;

export function settle({ place, words, call, now, fieldTaken = false }: Case): Verdict {
  const gone = isGone(place, now);
  const unchanged = !!call && sameWords(words, call.words);

  if (call && isStored(place, call, now)) {
    if (unchanged) return { words: "clear", id: "drop", stored: true, tell: null };
    return { ...unsent(place, words, gone, fieldTaken), id: "drop" };
  }
  if (call?.fate === "running") return { ...STAY, id: "keep" };

  // An approval and a "not now" are stored together with their words, and the door takes none once
  // their form is gone. So a state without the form and without the words settles it: not stored. A
  // question can still come through after that.
  const settledByState = gone && (place === "sign" || place === "no");
  if (call?.fate === "unknown" && !settledByState) {
    if (!unchanged) return { ...unsent(place, words, gone, fieldTaken), id: "keep" };
    if (!gone || place === "date") return { ...STAY, id: "keep" };
    return { ...STAY, id: "keep", tell: call.checked ? "unconfirmed" : "check" };
  }
  return { ...unsent(place, words, gone, fieldTaken), id: "drop" };
}

/** Words that are certainly not stored. */
function unsent(place: Place, words: string, gone: boolean, fieldTaken: boolean): Omit<Verdict, "id"> {
  // "Ask for a new date" is a sentence of ours: without its button there is nothing to tell.
  if (!gone || place === "date") return STAY;
  if (!says(words)) return { ...STAY, words: "clear" };
  return fieldTaken ? { ...STAY, tell: "wait" } : { ...STAY, words: "move", tell: "unsent" };
}
