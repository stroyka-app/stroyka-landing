import type { View } from "./schema";

export type Message = View["chat"][number];

/** The calendar day of a moment in a time zone, "2026-12-28"; the reader's own without one. */
function dateIn(moment: string | undefined, timeZone?: string): string {
  const at = new Date(moment ?? "");
  if (Number.isNaN(at.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "2-digit", day: "2-digit", timeZone }).formatToParts(at);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/**
 * The correspondence that belongs to the copy: up to and including the approval, or all of it while
 * there is none. The message sent with an approval has the approval's own time. Of a yes by phone
 * only the day is known (noon UTC of it), so that whole day counts, as the reader dates it.
 */
export function untilApproval({ state, answer, chat }: View, zone?: string): Message[] {
  if (state !== "approved" || !answer?.at) return chat;
  if (answer.by_phone) {
    const last = dateIn(answer.at, "UTC");
    return chat.filter((m) => dateIn(m.at, zone) <= last);
  }
  const approved = Date.parse(answer.at);
  return Number.isNaN(approved) ? chat : chat.filter((m) => !(Date.parse(m.at ?? "") > approved));
}
