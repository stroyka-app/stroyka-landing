import { z } from "zod";
import { isCode } from "./path";

// Both sides of the door (job-costing-app supabase/functions/estimate-page, contract at the top of
// index.ts): what a browser may ask of /api/e, and what we accept back. zod drops every key that is
// not named here, in both directions. Server only: the browser imports types from this file.

const LANGS = ["en", "ru", "es"] as const;
export type Lang = (typeof LANGS)[number];

const text = z.string().optional();
const amount = z.number().optional();

const companySchema = z.object({ name: z.string().default(""), phone: text, email: text, address: text });

const snapshotSchema = z.object({
  number: text,
  reads: z.enum(LANGS).catch("en"),
  currency: z.string().default("USD"),
  date: text,
  valid_until: text,
  client: z.object({ name: text, address: text }).default({}),
  title: text,
  note: text,
  excluded: z.array(z.string()).default([]),
  work: z.array(z.object({ id: z.string(), text: z.string().default(""), price: amount })).default([]),
  per_line: z.boolean().default(false),
  total: z.number(),
  tax_rate: amount,
  tax: amount,
  total_with_tax: z.number(),
  translated: z
    .object({
      lang: text,
      title: text,
      note: text,
      excluded: z.array(z.string()).optional(),
      work: z.array(z.object({ id: z.string(), text: text })).optional(),
    })
    .optional(),
});

const wasSchema = z.object({
  total_with_tax: amount,
  currency: text,
  new: z.array(z.string()).default([]),
  removed: z.array(z.string()).default([]),
});

const signatureSchema = z.array(z.array(z.tuple([z.number(), z.number()])));

export const viewSchema = z.object({
  state: z.enum(["open", "approved", "declined", "expired"]),
  version: z.number().int(),
  company: companySchema,
  snapshot: snapshotSchema,
  was: wasSchema.optional(),
  chat: z
    .array(z.object({ from: z.enum(["client", "company"]), text: z.string(), line: text, at: text }))
    .default([]),
  answer: z
    .object({
      kind: text,
      name: text,
      at: text,
      by_phone: z.boolean().default(false),
      signature: signatureSchema.optional().catch(undefined),
    })
    .optional(),
});

export type View = z.infer<typeof viewSchema>;
export type Snapshot = View["snapshot"];
export type Was = NonNullable<View["was"]>;
export type Signature = z.infer<typeof signatureSchema>;

/** What the browser gets from /api/e. "unavailable" and no reply at all: not known whether it was saved. */
export type Reply =
  | { reply: "ok" | "changed" | "already"; view?: View }
  | { reply: "gone" | "slow_down" | "bad_input" | "unavailable" };

export const DECLINE_REASONS = ["price", "timing", "someone_else"] as const;
export type DeclineReason = (typeof DECLINE_REASONS)[number];
export const REPORT_REASONS = ["unknown_company", "asks_for_money", "impersonation", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** Length as Postgres counts it: in characters, not in UTF-16 halves. */
const atMost = (max: number) =>
  z.string().refine((s) => [...s.trim()].length <= max, { message: "too long" });

const base = { code: z.string().refine(isCode) };
const version = z.number().int().min(1).max(100000);
const request = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);
const words = atMost(1000).optional();
const coordinate = z.number().min(-10000).max(10000);

export const callSchema = z.discriminatedUnion("do", [
  z.object({ ...base, do: z.literal("read") }),
  z.object({ ...base, do: z.literal("seen"), version }),
  z.object({ ...base, do: z.literal("ask"), version, request, text: atMost(1000), line: z.string().max(64).optional() }),
  z.object({
    ...base,
    do: z.literal("approve"),
    version,
    request,
    words,
    name: atMost(80),
    signature: z.array(z.array(z.tuple([coordinate, coordinate])).max(3000)).max(60).optional(),
  }),
  z.object({ ...base, do: z.literal("decline"), version, request, words, reason: z.enum(DECLINE_REASONS).optional() }),
  z.object({ ...base, do: z.literal("report"), words, reason: z.enum(REPORT_REASONS), email: z.string().max(254).optional() }),
]);

export type Call = z.infer<typeof callSchema>;
type WithoutCode<T> = T extends unknown ? Omit<T, "code"> : never;
/** A call as the page makes it; the code is added when it is sent. */
export type Ask = WithoutCode<Call>;
