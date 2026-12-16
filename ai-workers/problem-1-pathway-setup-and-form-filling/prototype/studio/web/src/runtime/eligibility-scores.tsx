// CS-106c (R1.106; contract v0.1 §3.2; AG-3-20, AG-3-21, AG-3-36, AG-3-37; BR-12, BR-14): the case check's score
// breakdown and the lead's frozen result beside it, on the C6.9 page (eligibility.tsx).
//   • ScoreTable: one table per grid the release carries, with the columns FO-15s's lead panel uses: factor, points,
//     maximum, "—" for a line still waiting for a fact (never an earned 0, BR-7); under it the pass-mark grid's gap to
//     pass, or the ranking grid's total (no cut-off predicted, P-236). Every number comes from the run; none is written
//     here (P-319).
//   • FromLead: "From the lead (release N, <date>)", the front office's result kept at the win, read-only. A lead
//     override shows as the lead's; the case's own result above stays the engine's (BR-12).
import * as React from "react";
import { outcomeWord } from "../../../contracts/case-check-words";

export type ScoreLine = { factor: string; role?: "PRINCIPAL" | "SPOUSE"; points: number | null; max: number | null; source_ref: string | null; state?: "earned" | "missing" | "not_counted"; missing?: string[] };
export type GridScore = { grid: string; label?: string | null; selectionModel?: "FIXED_PASS_MARK" | "DRAW_RANKING" | string | null; total: number; maximum?: number | null; passMark?: number | null; gapToPass?: number | null; complete?: boolean; lines: ScoreLine[]; words?: string };
export type FromLead = {
  frozen_at: string; prospect_id: string; person: string;
  results: { name: string; version: number; release_label: string; release_id: string; assessed_at: string; outcome: string; outcome_words: string; scores: GridScore[]; missing_facts: { role: "principal" | "spouse"; key: string }[]; disclaimer: string; overrides: { label: string; label_words?: string; reason: string; by: string; at: string }[] }[];
};

/** A fact key in words, as eligibility.tsx's factWords (not imported: that file imports this one). */
const factWords = (f: string) => { const w = f.replace(/^[a-z]+\./, "").replace(/_/g, " "); return w.charAt(0).toUpperCase() + w.slice(1); };
/** A date in words ("5 Dec 2026"); a value that is not a date reads "date not known", never "Invalid Date" (breaker N3). */
const day = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "date not known" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); };
/** A factor key in words: "spouse.language" → "Spouse: language"; "age" → "Age". */
const factorWords = (k: string) => { const spouse = k.startsWith("spouse."); const w = k.replace(/^spouse\./, "").replace(/[._]/g, " "); const s = w.charAt(0).toUpperCase() + w.slice(1); return spouse ? `Spouse: ${s.toLowerCase()}` : s; };
const pointsWords = (l: ScoreLine) => (l.state === "not_counted" ? "not counted" : l.points === null ? "—" : String(l.points));

/** The breakdown of one run's grids (the case's own, or the lead's), in one table per grid. */
export function ScoreTable({ scores, caption }: { scores: GridScore[]; caption?: string }) {
  if (!scores.length) return null;
  return (
    <div className="space-y-3" data-scores>
      {scores.map((g) => {
        // Breaker I2: only a grid known to rank says "ranking"; one whose model is not known here claims neither.
        const fixed = g.selectionModel === "FIXED_PASS_MARK", ranking = g.selectionModel === "DRAW_RANKING";
        const name = g.label ?? factorWords(g.grid);
        return (
          <div key={g.grid} data-grid={g.grid}>
            <table className="w-full border-collapse text-sm">
              <caption className="mb-1 text-left text-sm font-semibold">{caption ? `${caption}: ` : ""}{name}</caption>
              <thead><tr className="border-b border-border text-left text-xs text-text-muted"><th scope="col" className="py-1 pr-2 font-medium">Factor</th><th scope="col" className="py-1 pr-2 text-right font-medium">Points</th><th scope="col" className="py-1 text-right font-medium">Maximum</th></tr></thead>
              <tbody>
                {g.lines.map((l) => (
                  <tr key={`${l.role ?? ""}${l.factor}`} className="border-b border-border/60" data-line={l.factor} data-state={l.state ?? (l.points === null ? "missing" : "earned")}>
                    <th scope="row" className="py-1 pr-2 text-left font-normal [overflow-wrap:anywhere]">{factorWords(l.role === "SPOUSE" && !l.factor.startsWith("spouse.") ? `spouse.${l.factor}` : l.factor)}{l.missing?.length ? <span className="block text-xs text-text-warn">waiting for {l.missing.map((f) => factWords(f.replace(/^spouse:/, ""))).join(", ")}</span> : null}{l.source_ref === "Sample" ? <span className="ml-1 text-xs text-text-muted">(Sample)</span> : null}</th>
                    <td className="py-1 pr-2 text-right tabular-nums">{pointsWords(l)}</td>
                    <td className="py-1 text-right tabular-nums">{l.max ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-medium"><th scope="row" className="py-1 pr-2 text-left">{ranking ? "Ranking total" : "Total"}{g.complete === false ? " so far" : ""}</th><td className="py-1 pr-2 text-right tabular-nums" data-total>{g.total}</td><td className="py-1 text-right tabular-nums">{g.maximum ?? "—"}</td></tr>
              </tfoot>
            </table>
            {fixed && g.passMark !== null && g.passMark !== undefined ? (
              <p className="mt-1 text-xs" data-gap>{g.gapToPass === null || g.gapToPass === undefined ? `Pass mark ${g.passMark}: the gap to pass is worked out once every line is answered.` : g.gapToPass > 0 ? `Pass mark ${g.passMark}: ${g.gapToPass} points below it.` : `Pass mark ${g.passMark}: at or above it.`}</p>
            ) : ranking ? <p className="mt-1 text-xs text-text-muted" data-ranking>A ranking total: no pass mark, and a draw's cut-off is not predicted.</p> : null}
          </div>
        );
      })}
    </div>
  );
}

/** "From the lead (Release N, <date>)": the front office's result at the win, beside the case's own runs. Read-only. */
export function FromLeadBlock({ lead }: { lead: FromLead }) {
  const first = lead.results[0];
  return (
    <section aria-labelledby="from-lead" className="space-y-3 rounded-lg border border-border bg-surface px-3 py-3" data-from-lead>
      <h3 id="from-lead" className="text-sm font-semibold">From the lead{first ? ` (${first.release_label}, ${day(first.assessed_at)})` : ""}</h3>
      <p className="text-xs text-text-muted">The front office's result, kept as it was when the prospect was won. It cannot be changed here, and it is not this case's result: run the case check for that.</p>
      {lead.results.map((r) => (
        <div key={r.release_id + r.assessed_at} className="space-y-2 border-t border-border pt-2" data-lead-result>
          <p className="text-sm [overflow-wrap:anywhere]"><span className="font-medium">{r.name}</span> <span className="text-text-muted">(<span data-lead-release>{r.release_label}</span>, {day(r.assessed_at)})</span>: {r.outcome_words || outcomeWord(r.outcome)}</p>
          {r.overrides.map((o) => <p key={o.at + o.label} className="rounded-lg border border-border px-2 py-1 text-sm [overflow-wrap:anywhere]" data-lead-override><span className="font-medium">The lead's override: {o.label_words ?? outcomeWord(o.label)}</span> — {o.reason} <span className="text-xs text-text-muted">({day(o.at)}; the front office's, not copied onto this case)</span></p>)}
          {r.missing_facts.length ? <p className="text-xs">Missing at the time: {r.missing_facts.map((f) => `${f.role === "spouse" ? "spouse's " : ""}${factWords(f.key).toLowerCase()}`).join(", ")}</p> : null}
          <ScoreTable scores={r.scores} />
          <p className="text-xs text-text-muted">{r.disclaimer}</p>
        </div>
      ))}
    </section>
  );
}
