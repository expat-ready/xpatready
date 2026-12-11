// FO-15s (concept product/screens/FO-15s/concept.md, BR-1..BR-10; R1.106, R1.107; AG-3-20, -21, -27, -32, -33, -34, -36):
// the Assessment section on a lead or prospect. FO-15b's routes hold every rule; this screen shows them:
//   * the badge and Assess (key run) in the header; Assess opens run-sheet.tsx (BR-1..BR-3);
//   * one card per program's current run (BR-4): outcome word, reasons, missing answers as links to their field, the rules
//     with the official page and date or "Sample", the score grids ("—" for a missing point, never 0), the release and
//     the day it was assessed, "Out of date" when the server says so;
//   * the disclaimer inside every card, with no close control (BR-5, AG-3-32);
//   * Override with a required reason (key override, BR-6) and Mark reviewed (key review, BR-7), each in a side panel;
//   * History, newest first, a page at a time (BR-8).
// No `view` key: nothing is drawn and nothing is asked (BR-10).
// AS-2cs (product/screens/AS-2cs/concept.md): Share with client on each card (key share; share/share-dialog.tsx), hidden on
// a neutral lead with the line "Engage the lead to share an assessment"; the copies made, under "Documents".
import * as React from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Field, Notice, Panel, Pill, Select, Table, Textarea } from "@/components/ui/controls";
import { FoldOut } from "@/components/fold-out";
import { useToast } from "@/lib/api";
import { staffApi, StaffApiError } from "@/modules/platform/session";
import { can } from "../sales/contract";
import { useLock, useOwners } from "../sales/prospect-actions";
import { useStaff } from "../sales/sales-frame";
import { Loading } from "../sales/loading";
import { ASSESS_KEY, base, day, History, Outcome, OUTCOME_TONE, OUTCOME_WORDS, points, ROLE_WORDS, Run, staffIdOf, totalWords, type Grid, type RuleLine } from "./contract";
import { RunSheet, type Opening } from "./run-sheet";
import { ENGAGE_LINE, SHARE_KEY, Standing } from "./share/contract";
import { ShareDialog } from "./share/share-dialog";
import { ShareDocuments } from "./share/documents";
import { NewTabLink } from "@/components/new-tab-link";

export const READ_ONLY = "Running an assessment needs a role that may run assessments: ask your firm's Owner or Admin.";
const RULE_STATE = { met: ["Met", "ok"], not_met: ["Not met", "danger"], not_answered: ["Not answered", "warn"] } as const;

export function AssessmentPanel({ personId, prospectId, name }: { personId: string; prospectId?: string; name: string }) {
  const me = useStaff();
  if (!can(me, ASSESS_KEY.view)) return null;
  return <PanelBody personId={personId} prospectId={prospectId} name={name} />;
}

function PanelBody({ personId, prospectId, name }: { personId: string; prospectId?: string; name: string }) {
  const me = useStaff(), owners = useOwners();
  const who = (actor: string) => owners.name(staffIdOf(actor));
  const history = useInfiniteQuery({
    queryKey: ["fo", "assessment", personId, "history"], retry: false, initialPageParam: "",
    queryFn: async ({ pageParam }) => History.parse(await staffApi(`${base(personId)}/history?limit=50${pageParam ? `&before=${encodeURIComponent(pageParam)}` : ""}`)),
    getNextPageParam: (last) => last.next_before ?? undefined,
  });
  // AS-2cs: whether this person may be given a copy, the firm's review setting and the copies made (the server's words).
  const standing = useQuery({ queryKey: ["fo", "assessment", personId, "shares"], retry: false, queryFn: async () => Standing.parse(await staffApi(`${base(personId)}/shares`)) });
  const mayShare = can(me, SHARE_KEY);
  const [sheet, setSheet] = React.useState<{ kind: "run"; opening: Opening } | { kind: "override" | "review"; run: Run } | { kind: "share"; run: Run } | null>(null);
  const opener = React.useRef<HTMLElement | null>(null);
  const open = (e: React.MouseEvent<HTMLElement>, s: NonNullable<typeof sheet>) => { opener.current = e.currentTarget; setSheet(s); };
  const back = () => (opener.current?.isConnected ? opener.current : document.querySelector<HTMLElement>("[data-assess-open]"));
  const mayRun = can(me, ASSESS_KEY.run);
  const runs = history.data?.pages.flatMap((p) => p.items) ?? [];
  const current = history.data?.pages[0]?.current ?? [];
  // Breaker minor 3: from every program's current run (all of them, whatever page), not the History pages loaded so far.
  const ranBefore = new Set((history.data?.pages[0]?.current ?? []).map((r) => r.program?.combination_id).filter((x): x is string => !!x));
  const badge = history.data?.pages[0]?.badge.badge;
  return (
    <section aria-labelledby="fo15s-assessment" data-assessment-panel className="rounded-xl border border-border bg-surface-raised p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="fo15s-assessment" className="text-sm font-semibold">Assessment</h2>
        {badge ? <Pill tone={OUTCOME_TONE[badge]}><span data-assessment-badge={badge}>{OUTCOME_WORDS[badge]}</span></Pill> : null}
        <span className="flex-1" />
        {mayRun ? <Button size="sm" data-assess-open onClick={(e) => open(e, { kind: "run", opening: {} })}>Assess</Button> : null}
      </div>
      {!mayRun ? <p data-assess-read-only className="mt-1 text-xs text-text-muted">{READ_ONLY}</p> : null}
      {mayShare && standing.data && !standing.data.can_share && current.some((r) => !r.erased) ? <p data-share-engage-line className="mt-1 text-xs text-text-muted">{ENGAGE_LINE}</p> : null}
      <div className="mt-3 flex flex-col gap-3">
        {history.isPending ? <Loading label="Loading the assessment" rows={1} />
          : history.isError ? <Notice tone="danger" title={history.error instanceof StaffApiError ? history.error.message : "Could not load the assessment."} action={<Button variant="link" size="sm" onClick={() => history.refetch()}>Try again</Button>} />
            : !current.length ? <p data-assess-empty className="text-sm text-text-muted">Not assessed yet.{mayRun ? " Choose Assess to check this person against a program." : ""}</p>
              : current.map((r) => <ResultCard key={r.id} run={r} who={who} mayRun={mayRun}
                  onAnswer={(e, m) => open(e, { kind: "run", opening: { programs: r.program ? [r.program.combination_id] : [], focus: m } })}
                  onOverride={can(me, ASSESS_KEY.override) ? (e) => open(e, { kind: "override", run: r }) : undefined}
                  onReview={can(me, ASSESS_KEY.review) ? (e) => open(e, { kind: "review", run: r }) : undefined}
                  onShare={mayShare && standing.data?.can_share ? (e) => open(e, { kind: "share", run: r }) : undefined} />)}
        {/* Fresh review I1: the client copies read has its loading and error states (the button and the list depend on it). */}
        {standing.isPending && current.length ? <Loading label="Loading the client copies" rows={1} />
          : standing.isError ? <Notice tone="danger" title={standing.error instanceof StaffApiError ? standing.error.message : "Could not load the client copies."} action={<Button variant="link" size="sm" onClick={() => standing.refetch()} data-share-standing-retry>Try again</Button>}>Sharing with the client and the person's client copies are shown once this loads.</Notice> : null}
        {standing.data && (standing.data.items.length || standing.data.can_share) ? <ShareDocuments personId={personId} items={standing.data.items} who={who} /> : null}
        {runs.length ? <HistoryList runs={runs} who={who} more={history.hasNextPage ? () => history.fetchNextPage() : undefined} loadingMore={history.isFetchingNextPage} /> : null}
      </div>
      {mayRun && sheet?.kind === "run" ? <RunSheet personId={personId} prospectId={prospectId} name={name} opening={sheet.opening} ranBefore={ranBefore}
        onOpenChange={(o) => { if (!o) setSheet(null); }} returnFocus={back} /> : null}
      {sheet?.kind === "share" && standing.data ? (() => {
        // Breaker M2: the live run while it is current (a review shows at once); else the run as opened, said "no longer current".
        const live = current.find((x) => x.id === sheet.run.id);
        return <ShareDialog personId={personId} name={name} run={live ?? sheet.run} gone={!live || !!live.erased} standing={standing.data} mayReview={can(me, ASSESS_KEY.review)} who={who} onClose={() => setSheet(null)} returnFocus={back} />;
      })() : null}
      {sheet && (sheet.kind === "override" || sheet.kind === "review") ? <ActionSheet personId={personId} kind={sheet.kind} run={sheet.run} onClose={() => setSheet(null)} returnFocus={back} /> : null}
    </section>
  );
}

function ResultCard({ run, who, mayRun, onAnswer, onOverride, onReview, onShare }: { run: Run; who: (a: string) => string; mayRun: boolean;
  onAnswer: (e: React.MouseEvent<HTMLElement>, m: { role: string; key: string }) => void; onOverride?: (e: React.MouseEvent<HTMLElement>) => void; onReview?: (e: React.MouseEvent<HTMLElement>) => void; onShare?: (e: React.MouseEvent<HTMLElement>) => void }) {
  const title = run.program ? run.program.name : "Erased assessment";
  if (run.erased || !run.outcome_shown) return <article data-assessment-card className="rounded-lg border border-border p-3 text-sm text-text-muted">This run was erased: its answers and result are no longer kept.</article>;
  const overridden = run.overrides[0];
  const missingWords = (key: string) => run.reasons.find((x) => x.kind === "FACT_MISSING" && x.ref === key)?.words ?? key;
  const reasons = run.reasons.filter((x) => x.kind !== "FACT_MISSING");
  return (
    <article aria-labelledby={`fo15s-card-${run.id}`} data-assessment-card={run.program?.name} className="flex flex-col gap-3 rounded-lg border border-border p-3">
      <header className="flex flex-wrap items-center gap-2">
        <h3 id={`fo15s-card-${run.id}`} className="text-sm font-semibold [overflow-wrap:anywhere]">{title}</h3>
        <Pill tone={OUTCOME_TONE[run.outcome_shown]}><span data-outcome={run.outcome_shown}>{OUTCOME_WORDS[run.outcome_shown]}</span></Pill>
        {overridden && run.outcome ? <span data-engine-outcome className="text-xs text-text-muted">Consultant's outcome · engine: {OUTCOME_WORDS[run.outcome]}</span> : null}
      </header>
      <p className="text-xs text-text-muted" data-rules-as-of>Release {run.program?.version} · rules as of the run on {day(run.created_at)}, by {who(run.created_by)}{run.run_type === "RERUN" ? " (run again)" : ""}</p>
      {run.out_of_date ? <Notice tone="warn" title="Out of date: a newer release of this program exists.">{mayRun ? "Choose Assess to run it on the newer rules; this run is kept." : null}</Notice> : null}
      {reasons.length ? <ul className="list-disc pl-5 text-sm [overflow-wrap:anywhere]" data-reasons>{reasons.map((x, i) => <li key={i}>{x.words}{x.kind === "GATE_NEEDS_REVIEW" ? <span className="text-text-muted"> (needs a consultant's review)</span> : null}</li>)}</ul> : null}
      {run.missing_facts.length ? (
        <div data-missing>
          <p className="text-xs font-medium">Missing answers</p>
          <ul className="mt-1 flex flex-col gap-1 text-sm [overflow-wrap:anywhere]">
            {run.missing_facts.map((m) => <li key={`${m.role}|${m.key}`}>{mayRun
              ? <button type="button" data-missing-link={m.key} className="inline-flex min-h-6 items-center text-left text-text-link underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2" onClick={(e) => onAnswer(e, m)}>Answer: {missingWords(m.key)}</button>
              : <span>{missingWords(m.key)}</span>}{m.role === "spouse" ? <span className="text-text-muted"> ({ROLE_WORDS.spouse})</span> : null}</li>)}
          </ul>
        </div>
      ) : null}
      {run.rules.length ? <Rules rules={run.rules} /> : null}
      {run.scores.map((g) => <ScoreGrid key={g.grid} g={g} />)}
      {/* BR-5 (AG-3-27, AG-3-32): part of the card, with no close control. */}
      <div role="note" aria-label="Disclaimer" data-disclaimer className="rounded-md border border-border bg-surface px-3 py-2 text-xs">
        {/* Challenge M4: the wording is Sample until the immigration expert's (the row; AG-3-32's exact wording is open). */}
        <p className="font-medium">Not a guarantee <Pill>Sample wording</Pill></p>
        <p className="mt-0.5 text-text-muted">{run.disclaimer.text}</p>
      </div>
      {run.overrides.length ? <ul className="text-xs text-text-muted [overflow-wrap:anywhere]" data-overrides>{run.overrides.map((o) => <li key={o.id}>Changed to {OUTCOME_WORDS[o.label as Outcome] ?? o.label} by {who(o.by)} on {day(o.at)}: {o.reason}{o.note ? ` · ${o.note}` : ""}</li>)}</ul> : null}
      {run.reviews.length ? <ul className="text-xs text-text-muted [overflow-wrap:anywhere]" data-reviews>{run.reviews.map((v) => <li key={v.id}>Reviewed by {who(v.reviewer)} on {day(v.at)}{v.note ? `: ${v.note}` : ""}</li>)}</ul> : null}
      {onOverride || onReview || onShare ? <div className="flex flex-wrap gap-2">
        {onShare ? <Button size="sm" variant="outline" data-share-open onClick={onShare}>Share with client</Button> : null}
        {onOverride ? <Button size="sm" variant="outline" data-override-open onClick={onOverride}>Override</Button> : null}
        {onReview ? <Button size="sm" variant="outline" data-review-open onClick={onReview}>Mark reviewed</Button> : null}
      </div> : null}
    </article>
  );
}

function Rules({ rules }: { rules: RuleLine[] }) {
  return (
    <FoldOut data-rules className="text-sm" summaryClassName="text-xs font-medium" summary={<>Rules ({rules.filter((r) => r.state === "met").length} of {rules.length} met)</>}>
      <ul className="mt-2 flex flex-col gap-2">
        {rules.map((r, i) => {
          const [word, tone] = RULE_STATE[r.state];
          return (
            <li key={i} data-rule={r.ref} className="flex flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-2"><Pill tone={tone}>{word}</Pill><span className="min-w-0 [overflow-wrap:anywhere]">{r.words}</span></span>
              <span className="text-xs text-text-muted">{!r.source ? "No source named." : "sample" in r.source ? <Pill>Sample</Pill>
                : <>Source: <NewTabLink href={r.source.url} reason="outside site: the official source a rule cites" className="[overflow-wrap:anywhere]">{r.source.url}</NewTabLink>{r.source.section ? <>, {r.source.section}</> : null} (read {r.source.date}){r.source.quote ? <span data-rule-quote className="block [overflow-wrap:anywhere]">“{r.source.quote}”</span> : null}</>}</span>
            </li>
          );
        })}
      </ul>
    </FoldOut>
  );
}

/** One grid (BR-4, AG-3-20, AG-3-21): factor, points, maximum; a missing point is "—", never 0; the total, "—" or "so
 *  far" while a fact is missing (QA-902). The factor and the grid in words, from the release (QA-899; the key only on a
 *  run stored before words); where each line's points come from, as stored (QA-900). The gap to a pass mark is not
 *  shown: the port carries no pass mark yet (concept Question 1), so none is invented. */
function ScoreGrid({ g }: { g: Grid }) {
  const name = g.words ?? g.grid;
  // QA-900: each line's source, grouped by its official page (the address once, then each line's section, date and the
  // words quoted); a Sample line says so; a run stored before `source` shows the short words it stored.
  const cited = g.lines.filter((l) => l.source || l.source_ref);
  const pages = new Map<string, typeof cited>();
  for (const l of cited) { const k = l.source && "url" in l.source ? l.source.url : ""; pages.set(k, [...(pages.get(k) ?? []), l]); }
  return (
    <div data-score-grid={g.grid} className="flex flex-col gap-1">
      <p className="text-xs font-medium [overflow-wrap:anywhere]">Score: {name}</p>
      <Table dense label={`Score breakdown: ${name}`} head={["Factor", "Points", "Maximum"]}>
        {g.lines.map((l) => <tr key={l.factor} data-score-line={l.factor}><td className="[overflow-wrap:anywhere]">{l.words ?? l.factor}</td><td>{points(l.points)}</td><td>{l.max === null ? "—" : points(l.max)}</td></tr>)}
        <tr data-score-total><td className="font-semibold">Total</td><td className="font-semibold">{totalWords(g)}</td><td /></tr>
      </Table>
      {cited.length ? (
        <FoldOut data-score-sources className="text-xs" summaryClassName="text-xs font-medium" summary={<>Sources of the points ({cited.length})</>}>
          <div className="mt-1 flex flex-col gap-2">
            {[...pages].map(([url, ls]) => (
              <div key={url || "other"} className="flex flex-col gap-1">
                {url ? <p className="[overflow-wrap:anywhere]">Source: <NewTabLink href={url} reason="outside site: the official source a rule cites">{url}</NewTabLink></p>
                  : pages.size > 1 ? <p>Sample, or no page named:</p> : null}
                <ul className="flex flex-col gap-1">
                  {ls.map((l) => <li key={l.factor} data-score-source={l.factor} className="[overflow-wrap:anywhere]"><span className="font-medium">{l.words ?? l.factor}:</span>{" "}
                    {l.source && "url" in l.source ? <span className="text-text-muted">{l.source.section} (read {l.source.date}) <span data-score-quote>“{l.source.quote}”</span></span>
                      : l.source ? <Pill>Sample</Pill> : <span className="text-text-muted">{l.source_ref === "Sample" ? "Sample" : l.source_ref}</span>}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </FoldOut>
      ) : null}
    </div>
  );
}

function HistoryList({ runs, who, more, loadingMore }: { runs: Run[]; who: (a: string) => string; more?: () => void; loadingMore: boolean }) {
  return (
    <FoldOut data-history className="text-sm" summaryClassName="text-xs font-medium" summary={<>History ({runs.length}{more ? "+" : ""} runs)</>}>
      <ol className="mt-2 flex flex-col gap-1.5">
        {runs.map((r) => (
          <li key={r.id} data-history-run={r.run_type} className="text-xs [overflow-wrap:anywhere]">
            <span className="font-medium">{day(r.created_at)}</span> · {r.program?.name ?? "Erased"} · {r.outcome_shown ? OUTCOME_WORDS[r.outcome_shown] : "—"} · {r.run_type === "RERUN" ? "Run again" : "First run"} by {who(r.created_by)}
            {r.reason ? <span className="text-text-muted"> · Why: {r.reason}</span> : null}{r.current ? null : <span className="text-text-muted"> · replaced</span>}
          </li>
        ))}
      </ol>
      {more ? <Button variant="link" size="sm" busy={loadingMore} onClick={more}>Show older</Button> : null}
    </FoldOut>
  );
}

/** Override (BR-6) or Mark reviewed (BR-7) for one run, in the right panel; the server's words under the field they name. */
function ActionSheet({ personId, kind, run, onClose, returnFocus }: { personId: string; kind: "override" | "review"; run: Run; onClose: () => void; returnFocus: () => HTMLElement | null | undefined }) {
  const qc = useQueryClient(), toast = useToast(), lock = useLock();
  const engine = run.outcome ?? "POSSIBLY_ELIGIBLE";
  const [label, setLabel] = React.useState<string>(Outcome.options.find((o) => o !== (run.outcome_shown ?? engine)) ?? engine);
  const [reason, setReason] = React.useState(""), [note, setNote] = React.useState("");
  const [err, setErr] = React.useState<Record<string, string>>({});
  const act = useMutation({
    mutationFn: async () => staffApi(`${base(personId)}/${encodeURIComponent(run.id)}/${kind}`, { method: "POST", json: kind === "override" ? { consultant_label: label, reason, ...(note.trim() ? { note } : {}) } : (note.trim() ? { note } : {}) }),
    onSuccess: () => { toast.push({ tone: "ok", text: kind === "override" ? "Outcome overridden. The engine's result is kept beside it." : "Marked reviewed." }); void qc.invalidateQueries({ queryKey: ["fo", "assessment", personId] }); void qc.invalidateQueries({ queryKey: ["fo", "prospects"] }); onClose(); },
    onError: (e) => setErr(e instanceof StaffApiError ? (e.problem.fields as Record<string, string> | undefined) ?? { general: e.message } : { general: "Could not save. Please try again." }),
    onSettled: () => lock.free(),
  });
  const submit = (e?: React.FormEvent) => { e?.preventDefault(); if (lock.take()) act.mutate(); };
  const program = run.program?.name ?? "";
  return (
    <Panel open onOpenChange={(o) => { if (!o) onClose(); }} title={kind === "override" ? "Override the outcome" : "Mark reviewed"} returnFocus={returnFocus}
      description={kind === "override" ? `${program}. The engine's result (${OUTCOME_WORDS[engine]}) is kept; yours is shown beside it and is not carried to a later run.` : `${program}. Your name and today's date are recorded with the run.`}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button busy={act.isPending} onClick={() => submit()} data-action-save>{kind === "override" ? "Override" : "Mark reviewed"}</Button></>}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4" data-action-form={kind}>
        {err.general ? <Notice tone="danger" title={err.general} /> : null}
        {kind === "override" ? <>
          <Field label="Outcome" error={err.consultant_label ?? null}><Select value={label} onChange={(e) => setLabel(e.target.value)}>{Outcome.options.map((o) => <option key={o} value={o}>{OUTCOME_WORDS[o]}</option>)}</Select></Field>
          <Field label="Reason" error={err.reason ?? null} hint={err.reason ? undefined : "Required. Kept with the run and shown on the card."}><Textarea rows={3} maxLength={2000} value={reason} onChange={(e) => { setReason(e.target.value); setErr({}); }} data-override-reason /></Field>
        </> : null}
        <Field label="Note (optional)" error={err.note ?? null}><Textarea rows={3} maxLength={4000} value={note} onChange={(e) => { setNote(e.target.value); setErr({}); }} /></Field>
      </form>
    </Panel>
  );
}
