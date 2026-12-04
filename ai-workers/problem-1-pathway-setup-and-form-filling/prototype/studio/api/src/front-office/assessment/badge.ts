// FO-15b (R1.106; AG-3-36, AG02-P79): the one verdict badge on a person, rolled up from their current results. AG-3-36:
// the outcome is published to the lead and the prospect as the verdict badge only (no numeric score, no next-best-action).
// AG-02 shows one badge per person: likely eligible, close - missing X, not assessed, not eligible (AG02-P79 asks AG-03 to
// state the roll-up). The rule here, a proposal put to the tech lead on the PR ("Question 4's rule" is not found in the
// records): per program, the newest run is current (a re-run replaces it, BR-12: an override does not carry over), its
// outcome is the consultant's override when one was made on that run (the newest override), else the engine's; then the
// best of those across programs: LIKELY over POSSIBLY over NOT; no run at all is NOT_ASSESSED. A POSSIBLY badge names
// the missing facts of the programs that gave it. Pure: no database, no port.
import type { EligibilityOutcome } from "../../../../ports/eligibility.port.ts";

export type Badge = { badge: "LIKELY_ELIGIBLE" | "POSSIBLY_ELIGIBLE" | "NOT_ELIGIBLE" | "NOT_ASSESSED"; missing: { role: string; key: string }[]; programs: number };
/** One run as the roll-up reads it: its program, when it ran, the engine's outcome, the newest override's label, and the facts it missed. */
export type BadgeRun = { program: string; createdAt: Date; outcome: EligibilityOutcome; override: EligibilityOutcome | null; missing: { role: string; key: string }[] };

const RANK: Record<EligibilityOutcome, number> = { LIKELY_ELIGIBLE: 3, POSSIBLY_ELIGIBLE: 2, NOT_ELIGIBLE: 1 };

/** The newest run of each program (ties broken by the later in the list, which the caller gives newest first: the first wins). */
export function currentRuns<T extends { program: string; createdAt: Date }>(runs: readonly T[]): T[] {
  const by = new Map<string, T>();
  for (const r of runs) { const was = by.get(r.program); if (!was || r.createdAt > was.createdAt) by.set(r.program, r); }
  return [...by.values()];
}

export function badgeOf(runs: readonly BadgeRun[]): Badge {
  const current = currentRuns(runs);
  if (!current.length) return { badge: "NOT_ASSESSED", missing: [], programs: 0 };
  const eff = current.map((r) => ({ ...r, eff: r.override ?? r.outcome }));
  const best = eff.reduce((a, r) => (RANK[r.eff] > RANK[a] ? r.eff : a), "NOT_ELIGIBLE" as EligibilityOutcome);
  const seen = new Set<string>(), missing: { role: string; key: string }[] = [];
  if (best === "POSSIBLY_ELIGIBLE") for (const r of eff.filter((x) => x.eff === best)) for (const m of r.missing) { const k = `${m.role}|${m.key}`; if (!seen.has(k)) { seen.add(k); missing.push(m); } }
  return { badge: best, missing, programs: current.length };
}
