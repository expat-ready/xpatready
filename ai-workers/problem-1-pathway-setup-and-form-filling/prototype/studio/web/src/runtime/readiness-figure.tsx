// C7.10 readiness figure, by screens (runtime lane, row B143; AG-7-27, BR-30; founder P-406 (2): ours, on Ready to file,
// beside C7.6). Shows the server's state from GET /runtime/cases/:id/prepare (`figures[]`, `case_figure`) and never works
// it out here. R1.82 (founder P-1095 (2); the team's rule AG07-D51): readiness is a state, never a percentage: Not ready,
// Attention or Ready, with what is blocking it. The API keeps its `score` fields (no contract breaks); no screen shows them.
// Each filing's block in Ready to file gets one row with "How this is worked out" (the counted items and the rule in the
// server's words); the case's chip gets the lowest state, naming its filing and what blocks it.
// The state never gates an action (BR-19): Ready to file still asks the server. Types live here only.
import * as React from "react";
import { useApi } from "@/lib/api";
import { Pill } from "@/components/ui/controls";
import { noRetryOnRefusal } from "./questionnaire";
import { FoldOut } from "@/components/fold-out";

export type FigureState = "not_ready" | "attention" | "ready";
export type FigureItem = { kind: "form" | "document" | "facts" | "review" | "check"; key: string; label: string; done: boolean; passed: boolean; blocking?: boolean };
export type Figure = { filing: string; state: FigureState; score: number; done: number; countable: number; passed: number; items: FigureItem[]; rule: string; submitted?: boolean };
export type CaseFigure = { state: FigureState; state_filing: string; score: number; score_filing: string };

/** The state words and tones (BR-30's NOT_READY, ATTENTION, READY), each with a title that says what it means. */
export const FIGURE_STATE: Record<FigureState, { words: string; tone: string; title: string }> = {
  // Challenge m8: Not ready is the normal state of a case in progress, so amber, never the error red (BIC-19).
  not_ready: { words: "Not ready", tone: "warn", title: "A block, a CRITICAL warning or a CRITICAL finding is open" },
  attention: { words: "Attention", tone: "info", title: "Only other warnings are open: fix them or pass them with a reason" },
  ready: { words: "Ready", tone: "ok", title: "Nothing stands before Ready to file" },
};
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** R1.82: what holds a filing, in the server's own item words. Not ready: the items the server marks `blocking` (a block,
 *  a CRITICAL warning or finding stands on them), two named, the rest counted ("Blocking: The representative's review");
 *  the other items not done are in "n of m done" and "How this is worked out". Attention: the items not done. Ready → "Nothing stands
 *  before Ready to file". */
export function blockingOf(g: Pick<Figure, "state" | "items">): string {
  if (g.state === "ready") return "Nothing stands before Ready to file";
  const open = g.items.filter((i) => !i.done);
  const hold = g.state === "not_ready" ? open.filter((i) => i.blocking) : open;
  if (!hold.length) return g.state === "attention" ? "A warning is open" : "A block is open";
  const named = hold.slice(0, 2).map((i) => i.label), more = hold.length - named.length;
  return `${g.state === "attention" ? "Needs attention" : "Blocking"}: ${named.join("; ")}${more ? ` and ${more} more` : ""}`;
}

/** One filing's readiness: the state, what is blocking it, "n of m done", passes, and the counted items with the rule folded below. */
export function FigureRow({ g }: { g: Figure }) {
  const s = FIGURE_STATE[g.state];
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2" data-figure={g.filing} data-figure-state={g.state}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Pill tone={s.tone} title={s.title}>{s.words}</Pill>
        <span className="min-w-0 text-sm font-medium [overflow-wrap:anywhere]" data-figure-reason>{blockingOf(g)}</span>
        <span className="text-sm text-text-muted" data-figure-count>{g.done} of {g.countable} done{g.passed ? ` · ${g.passed} passed with a reason` : ""}</span>
      </div>
      <FoldOut className="mt-1 text-sm" data-figure-how summaryClassName="flex min-h-6 items-center text-text-link" summary="How this is worked out">
        <ul className="mt-1 space-y-0.5 pl-1">{g.items.map((i) => (
          <li key={i.key} className="flex items-start gap-2 [overflow-wrap:anywhere]" data-figure-item={i.kind} data-done={i.done ? "yes" : "no"}>
            <span className={i.done ? "text-text-ok" : "text-text-muted"} aria-hidden>{i.done ? "✓" : "○"}</span>
            <span className="min-w-0 flex-1">{i.label}</span>
            <span className="shrink-0 text-text-muted">{i.done ? (i.passed ? "Passed with a reason" : "Done") : "Not done"}</span>
          </li>
        ))}</ul>
        <p className="mt-2 text-text-muted" data-figure-rule>{g.rule}</p>
      </FoldOut>
    </div>
  );
}

type Filing = { id: string; label: string };
type PrepareView = { derived: boolean; filings: Filing[]; figures?: Figure[]; case_figure?: CaseFigure | null };

/** The case's readiness chip, in the Overview's Readiness card (its heading names it): the lowest state of the case's
 *  open filings (BR-30 rule 6), naming that filing, and what blocks it on its own line (R1.82: never a percentage; no
 *  "·" or repeated "Readiness", so PL-22-K5's first screen stays within 120 words); it reads the same /prepare query as Ready to file, so the page fetches it once.
 *  Hidden while loading or on error. */
export function CaseReadinessPill({ caseId }: { caseId: string }) {
  const q = useApi<PrepareView>(["runtime", "view", caseId, "prepare"], `/runtime/cases/${caseId}/prepare`, { retry: noRetryOnRefusal });
  const v = q.data, c = v?.case_figure;
  if (!v?.derived || !c) return null;
  const label = (id: string) => v.filings.find((f) => f.id === id)?.label ?? "a filing";
  const s = FIGURE_STATE[c.state], filing = label(c.state_filing);
  const g = (v.figures ?? []).find((x) => x.filing === c.state_filing);
  const open = (v.figures ?? []).filter((x) => !x.submitted).length;
  const why = g ? blockingOf(g) : s.title;
  const title = `Lowest of ${plural(open, "filing")} not yet submitted: ${filing}. ${s.title}. ${why}.`;
  return (
    <Pill tone={s.tone} title={title} className="whitespace-normal text-xs [overflow-wrap:anywhere]">
      <span data-case-figure data-figure-state={c.state} data-state-filing={c.state_filing}>
        {s.words}<span className="font-normal"> ({filing})</span>
        <span className="block font-normal" data-case-figure-reason>{why}</span>
      </span>
    </Pill>
  );
}
