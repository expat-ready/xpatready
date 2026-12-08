// PL-3 (G12): a plan's "What's included", read from the plan table (GET /api/public/plans: seats_limit and the plan's
// platform_plan_limit rows), never typed. null = Unlimited, 0 = none (PF-15's catalogue rule); an unknown metric shows
// nothing rather than a guessed word. Plain .ts so the browser check imports the same words.
export type PlanFacts = { seatsLimit: number | null; limits?: readonly { metric: string; limit: number | null }[] };
export type Included = { key: string; words: string };

const n = (v: number) => v.toLocaleString("en-CA");
const count = (limit: number | null, one: string, many: string) =>
  limit === null ? `Unlimited ${many}` : limit === 0 ? `No ${many}` : `Up to ${n(limit)} ${limit === 1 ? one : many}`;
const storage = (mb: number | null) =>
  mb === null ? "Unlimited file storage" : mb === 0 ? "No file storage" : mb % 1024 === 0 ? `${n(mb / 1024)} GB of file storage` : `${n(mb)} MB of file storage`;

const METRIC: Record<string, (limit: number | null) => string> = {
  ACTIVE_INDIVIDUAL_CASES: (l) => count(l, "active individual case", "active individual cases"),
  ACTIVE_CORPORATE_CASES: (l) => count(l, "active corporate case", "active corporate cases"),
  STORAGE_MB: storage,
};

export function included(p: PlanFacts): Included[] {
  const out: Included[] = [{ key: "seats", words: count(p.seatsLimit, "seat", "seats") }];
  for (const l of p.limits ?? []) { const w = METRIC[l.metric]; if (w) out.push({ key: l.metric, words: w(l.limit) }); }
  return out;
}

/** The Sample catalogue's names end in "(Sample)"; Pricing shows the plain name under the Sample data ribbon (IR-2a). */
export const plainPlanName = (name: string) => name.replace(/\s*\(Sample\)\s*$/, "");
