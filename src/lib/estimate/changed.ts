import type { View } from "./schema";

/** One thing that is different from the version the client saw before. */
export type Change =
  | { what: "total"; was: number; currency?: string }
  /** Without `was`: there was no date before. */
  | { what: "date"; was?: string }
  | { what: "noDate" }
  | { what: "work"; added: number; removed: number }
  /** None of the above: the words were changed. */
  | { what: "text" };

/** What a new version changed. Never empty when there is one: the card always says something true. */
export function changed({ was, snapshot: s }: View): Change[] {
  if (!was) return [];
  const { total_with_tax: total, currency, valid_until: until } = was;
  const found: Change[] = [];
  if (total !== undefined && (total !== s.total_with_tax || (currency ?? s.currency) !== s.currency)) found.push({ what: "total", was: total, currency });
  if (s.valid_until && s.valid_until !== until) found.push({ what: "date", ...(until ? { was: until } : {}) });
  if (!s.valid_until && until) found.push({ what: "noDate" });
  if (was.new.length + was.removed.length > 0) found.push({ what: "work", added: was.new.length, removed: was.removed.length });
  return found.length > 0 ? found : [{ what: "text" }];
}
