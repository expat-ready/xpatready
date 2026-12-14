// AS-1m (P-588, contract v0.1 §2.6): evalCondition, moved unchanged from engine/render.ts (which re-exports it), so
// engine/eligibility/ never reaches engine/runtime/ (render.ts imports runtime/relatives.ts and compared.ts). One
// condition for one person: contracts/rules.ts evaluate over the person's facts (R6b, the resolver's factsOf).
import { CALCULATIONS, evaluate, type DerivedField, type PredicateNode, type Truth } from "../../../contracts/rules.ts";
import type { Snapshot } from "../snapshot.ts";
import { factsOf, type Known } from "../resolver.ts";

export type Cond = { applies: Truth; missing: string[] };
export function evalCondition(s: Snapshot, known: Known, tree: any, about: string): Cond {
  if (!tree) return { applies: true, missing: [] };
  const { subjectKind: _k, ...node } = tree;
  const text = JSON.stringify(node);
  const derived = (s.derived_fields ?? []).filter((d: any) => d.executable && CALCULATIONS[d.calculation] && text.includes(`"${d.id}"`));
  try { const e = evaluate(node as PredicateNode, factsOf(known, about), derived); return { applies: e.result, missing: e.missing }; }
  catch (e) { return { applies: "cannot_tell", missing: [`(not executable: ${(e as Error).message.slice(0, 80)})`] }; }
}

/** QA-1140: whether a condition is false whatever the date ages are worked out on turns out to be, from `from` on, while
 *  that date is unanswered. An age in whole years goes up by one each year, so reading the date as `from` and each of
 *  the next 130 anniversaries meets each age from today's to 130. From a 29 February the start is 28 February (review
 *  N1: adding a year to 29 February lands on 1 March and could step over one age; a day earlier can only add a sample,
 *  so it never settles more). Only for conditions whose unanswered dates are all age references (a day count can cross
 *  a window between two samples); facts given are never replaced. */
export function falseAtAnyAge(s: Snapshot, known: Known, tree: unknown, about: string, from: Date): boolean {
  if (!tree || typeof tree !== "object") return false;
  const node: Record<string, unknown> = { ...(tree as Record<string, unknown>) };
  delete node.subjectKind;
  const text = JSON.stringify(node);
  const derived = ((s.derived_fields ?? []) as (DerivedField & { executable?: boolean })[]).filter((d) => d.executable && CALCULATIONS[d.calculation] && text.includes(`"${d.id}"`));
  const facts = factsOf(known, about), unset = (v: unknown) => v === undefined || v === null || v === "";
  const open = derived.filter((d) => d.reference && unset(facts[d.reference]));
  if (!open.length || open.some((d) => d.calculation !== "age_in_years")) return false;
  try {
    const start = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
    if (start.getUTCMonth() === 1 && start.getUTCDate() === 29) start.setUTCDate(28);
    for (let k = 0; k <= 130; k++) {
      const on = new Date(start); on.setUTCFullYear(on.getUTCFullYear() + k);
      const at = { ...facts };
      for (const d of open) at[d.reference] = on.toISOString().slice(0, 10); // utc-day: `on` is a constructed midnight-UTC day from today's UTC date, the same UTC day render's ageGate reads `today` in
      if (evaluate(node as unknown as PredicateNode, at, derived).result !== false) return false;
    }
    return true;
  } catch { return false; }
}
