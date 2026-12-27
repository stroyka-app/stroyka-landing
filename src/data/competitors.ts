// src/data/competitors.ts
//
// EVERY NUMBER ON THE COMPARISON PAGE COMES FROM HERE, AND EVERY NUMBER HERE
// CARRIES ITS SOURCE. That is not bookkeeping fussiness — the entire premise
// of /compare/construction-job-costing-cost is "here is the honest
// arithmetic." One made-up figure and the page is worth less than nothing,
// because the competitor it misquotes will be the first to read it.
//
// RULES FOR EDITING
//   1. A price goes in ONLY if it is published in the page TEXT at `source`.
//      Several vendors render pricing in JS that does not appear in the
//      served HTML; those belong in HIDDEN_PRICING, not here.
//   2. `verifiedOn` is the day a human or an agent actually read that page.
//      Stale beats wrong, but stale is still a liability: re-check quarterly.
//   3. Never round in our favour. If a rate is annual-billing-only, say so in
//      `note` — a monthly buyer pays more, and claiming otherwise is the kind
//      of error that gets a page cited AGAINST us.
//
// Verified 2026-12-22. Workyard took its prices off its site between
// 2026-09-23 and then ("Get a quote"), so it moved to HIDDEN_PRICING.

export type CrewCost = {
  /** Total $/month for a crew of `n` — null when the vendor publishes no price. */
  (n: number): number | null;
};

export type Competitor = {
  readonly id: string;
  readonly name: string;
  /** How the bill is built, in the vendor's own words. */
  readonly model: string;
  readonly source: string;
  readonly verifiedOn: string;
  readonly note?: string;
  /** Monthly total for a crew of n. */
  readonly costFor: (n: number) => number;
};

/**
 * Knowify Advanced: the cheapest Knowify plan that includes job costing
 * (Core, $99 for one user, is marked "No" for it on their own table).
 *
 * $329/mo covers 10 users; "each additional user is $29/month". Read from
 * Knowify's own pricing page with the toggle on Yearly; on Monthly the same
 * plan is $399, so the figure here is the LOWER of the two.
 */
export const KNOWIFY: Competitor = {
  id: "knowify",
  name: "Knowify",
  model: "Advanced: $329 for 10 users, then $29 each",
  source: "https://knowify.com/pricing/",
  verifiedOn: "2026-12-22",
  note: "Yearly billing; $399 a month if you pay monthly. A user is anyone who logs in. The $99 Core plan does not include job costing.",
  costFor: (n) => 329 + 29 * Math.max(0, n - KNOWIFY_INCLUDED_USERS),
};

/** Users covered by Knowify Advanced before the per-user charge starts. */
export const KNOWIFY_INCLUDED_USERS = 10;

export const COMPETITORS: readonly Competitor[] = [KNOWIFY] as const;

/**
 * The rest of the category will not tell you the price at all.
 *
 * This list is quoted from Workyard's comparison page too — a competitor
 * confirming that its own competitors hide their pricing is about as
 * unimpeachable as sourcing gets. For a contractor deciding on a Sunday
 * evening, "request a quote" is a wall, and naming the wall is useful
 * information rather than a cheap shot.
 */
export const HIDDEN_PRICING: readonly { name: string; detail: string }[] = [
  { name: "Workyard", detail: "Custom quote, after a 30-minute call" },
  { name: "Procore", detail: "Custom quote, based on volume" },
  { name: "Buildertrend", detail: "Custom quote" },
  { name: "Sage Intacct Construction", detail: "Quote only" },
  { name: "FOUNDATION", detail: "No published pricing, custom quote" },
  { name: "HCSS HeavyJob", detail: "No published pricing, custom quote" },
  { name: "CMiC", detail: "Custom quote" },
] as const;

export const HIDDEN_PRICING_VERIFIED_ON = "2026-12-22";

export const HIDDEN_PRICING_SOURCE = "https://www.workyard.com/compare/job-costing-software";

/**
 * Stroyka's own ladder. Kept in sync with `src/data/pricing.ts` and, upstream
 * of both, `lib/features/auth/auth_providers.dart` in the app repo — the plan
 * gates there are the real contract. If those disagree with this file, this
 * file is wrong.
 */
export type StroykaPlan = {
  readonly name: "Free" | "Starter" | "Pro";
  readonly monthly: number;
  /** Highest crew size this plan covers; Infinity for unlimited. */
  readonly maxWorkers: number;
  readonly caps: string;
};

export const STROYKA_PLANS: readonly StroykaPlan[] = [
  { name: "Free", monthly: 0, maxWorkers: 1, caps: "One active job · one invoice a month" },
  { name: "Starter", monthly: 29, maxWorkers: 15, caps: "Unlimited jobs and invoices" },
  { name: "Pro", monthly: 149, maxWorkers: Infinity, caps: "Unlimited workers" },
] as const;

/** How many people a plan covers, in words. */
export function crewWords(p: StroykaPlan): string {
  if (p.maxWorkers === Infinity) return "Unlimited workers";
  return p.maxWorkers === 1 ? "You and one worker" : `You and up to ${p.maxWorkers} workers`;
}

/** The cheapest Stroyka plan that actually covers a crew of `n`. */
export function stroykaPlanFor(n: number): StroykaPlan {
  return STROYKA_PLANS.find((p) => n <= p.maxWorkers) ?? STROYKA_PLANS[STROYKA_PLANS.length - 1];
}

export const MAX_CREW = 25;
export const DEFAULT_CREW = 10;
