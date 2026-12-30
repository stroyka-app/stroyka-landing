import { day } from "./format";
import type { View } from "./schema";

/** One thing that is different from the version the client saw before. */
export type Change =
  | { what: "total"; was: number; currency?: string }
  /** Without `was`: there was no date before. */
  | { what: "date"; was?: string }
  | { what: "noDate" }
  | { what: "work"; added: number; removed: number }
  /** None of the above: something the door does not tell apart, such as the words or the price of a line. */
  | { what: "details" };

/** What a new version changed. Never empty when there is one: the card always says something true. */
export function changed({ was, snapshot: s, state }: View): Change[] {
  if (!was) return [];
  const { total_with_tax: total, currency, valid_until: until } = was;
  // As they are written on the card: a value that is no date is none.
  const [before, now] = [day(until, s.reads), day(s.valid_until, s.reads)];
  const found: Change[] = [];
  if (total !== undefined && (total !== s.total_with_tax || (currency ?? s.currency) !== s.currency)) found.push({ what: "total", was: total, currency });
  // The card of an ended estimate says when it ended; "now until" that day would be untrue.
  if (state !== "expired" && before !== now) found.push(now ? { what: "date", ...(before ? { was: until } : {}) } : { what: "noDate" });
  if (was.new.length + was.removed.length > 0) found.push({ what: "work", added: was.new.length, removed: was.removed.length });
  return found.length > 0 ? found : [{ what: "details" }];
}
