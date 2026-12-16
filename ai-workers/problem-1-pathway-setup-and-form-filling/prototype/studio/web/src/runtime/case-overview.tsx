// IR-6 (concept screens/IR-6/concept.md §1 S1, §3 BR-1 to BR-8, §4): the case page's Overview, the first thing on the page.
// Three cards at 1440 px (readiness ring · next step · deadline); PL-22-K5: the people cards and the client questionnaire
// card under them, the IDs and the rest of the old header in Details. Every value is the server's: the ring is the lowest filing's figure from /prepare (C7.10),
// the counts are the filings' own states, the next step is the client card's rule (client-card.ts) plus a closed case and
// a government step due, the deadline is the stages read's (stage deadline and open steps with the server's days left).
// Each card draws its own loading, empty and error state (BIC-18); one primary button in the whole Overview (BIC-11).
import * as React from "react";
import { Button, Pill } from "@/components/ui/controls";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/lib/api";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { staffApi, useStaffToken } from "@/modules/platform/session";
import { noRetryOnRefusal } from "./questionnaire";
import { FIGURE_STATE, CaseReadinessPill, type CaseFigure, type Figure } from "./readiness-figure";
import { useCaseNotes } from "./case-notes";
import { dueWords } from "./milestones";
import { figureCounts, type Due, type NextStep } from "./case-overview-rules";
import { HelpTip } from "@/modules/platform/help/help-tip";   // PL-9: the "?" beside this step
import { FoldOut } from "@/components/fold-out";   // BK-2: the one fold-out (PL-22-K5 Details)

const CARD = "flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-surface-raised px-4 py-3";
const day = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
type PrepareView = { derived: boolean; why?: string; filings: { id: string; label: string }[]; figures?: Figure[]; case_figure?: CaseFigure | null };

/** BR-2: the ring draws the server's lowest figure; the counts are the filings' states as words. Never 0 % on an error. */
function ReadinessCard({ caseId }: { caseId: string }) {
  const q = useApi<PrepareView>(["runtime", "view", caseId, "prepare"], `/runtime/cases/${caseId}/prepare`, { retry: noRetryOnRefusal });
  const v = q.data, c = v?.case_figure, figures = v?.figures ?? [];
  const counts = figureCounts(figures);
  let body: React.ReactNode;
  if (q.isLoading) body = <div className="flex items-center gap-3" data-overview-readiness="loading"><Skeleton className="size-16 rounded-full" /><Skeleton className="h-4 w-40" /></div>;
  else if (q.isError || !v) body = <div className="text-sm" data-overview-readiness="error"><p className="text-text-muted">Readiness could not be read.</p><Button size="sm" variant="secondary" className="mt-1.5" onClick={() => void q.refetch()}>Retry</Button></div>;
  else if (!v.derived) body = <p className="text-sm text-text-muted" data-overview-readiness="none">{v.why ?? "Readiness is shown once the case has filings."}</p>;
  else if (!c) body = <p className="text-sm" data-overview-readiness="all-submitted">{figures.length ? "All applications submitted" : "No filing to count yet"}{counts ? <span className="block text-text-muted" data-overview-counts>{counts}</span> : null}</p>;
  else {
    const s = FIGURE_STATE[c.state], r = 26, len = 2 * Math.PI * r, label = v.filings.find((f) => f.id === c.score_filing)?.label ?? "a filing";
    const stroke = c.state === "ready" ? "var(--color-text-ok)" : c.state === "attention" ? "var(--color-primary)" : "var(--color-warn)";
    body = (
      <div className="flex items-center gap-3" data-overview-readiness={c.state}>
        <svg viewBox="0 0 64 64" className="size-16 shrink-0" role="img" aria-label={`Readiness ${c.score}%, ${s.words}: lowest of the filings not yet submitted, ${label}`} data-overview-ring={c.score}>
          <circle cx="32" cy="32" r={r} fill="none" stroke="currentColor" strokeWidth="6" className="text-border" />
          {c.score > 0 ? <circle cx="32" cy="32" r={r} fill="none" stroke={stroke} strokeWidth="6" strokeLinecap="round" strokeDasharray={`${(len * c.score) / 100} ${len}`} transform="rotate(-90 32 32)" /> : null}
          <text x="32" y="36" textAnchor="middle" className="fill-current text-sm font-semibold tabular-nums" aria-hidden>{c.score}%</text>
        </svg>
        <div className="min-w-0 text-sm">
          <CaseReadinessPill caseId={caseId} />
          {counts ? <p className="mt-1 text-text-muted" data-overview-counts>{counts}</p> : null}
          <a href="#readiness-h" className="mt-0.5 inline-flex min-h-6 items-center text-text-link hover:underline" data-overview-how>How this is worked out</a>
        </div>
      </div>
    );
  }
  return <section aria-labelledby="overview-readiness-h" className={CARD}><h3 id="overview-readiness-h" className="text-sm font-semibold">Readiness</h3>{body}</section>;
}

/** BR-3: one line, one button (the Overview's only primary one). Loading and a failed read say so. */
function NextStepCard({ step, onRetry }: { step: NextStep; onRetry: () => void }) {
  return (
    <section aria-labelledby="overview-next-h" className={CARD} data-overview-next={step.key}>
      <h3 id="overview-next-h" className="text-sm font-semibold">Next step</h3>
      {step.key === "loading" ? <Skeleton className="h-8 w-56" />
        : step.key === "failed" ? <div className="text-sm" data-client-card-next><p className="text-text-muted">Where the case stands could not be read.</p><Button size="sm" variant="secondary" className="mt-1.5" onClick={onRetry}>Try again</Button></div>
        : <>
            <p className="text-sm [overflow-wrap:anywhere]" data-client-card-next>{step.words}</p>
            {step.button ? <Button asChild size="sm" className="self-start"><a href={step.button.href} data-overview-next-go>{step.button.label}</a></Button> : null}
          </>}
    </section>
  );
}

/** BR-4: the nearest date with what it is; overdue in words and colour (never colour alone); none → "No deadline set". */
function DeadlineCard({ due, loading, failed, onRetry }: { due: Due | null; loading: boolean; failed: boolean; onRetry: () => void }) {
  const overdue = !!due && (due.missed || (due.daysLeft !== null && due.daysLeft < 0));
  return (
    <section aria-labelledby="overview-deadline-h" className={CARD} data-overview-deadline={loading ? "loading" : failed ? "error" : due ? (overdue ? "overdue" : "set") : "none"}>
      <h3 id="overview-deadline-h" className="text-sm font-semibold">Deadline</h3>
      {loading ? <Skeleton className="h-8 w-48" />
        : failed ? <div className="text-sm"><p className="text-text-muted">The deadline could not be read.</p><Button size="sm" variant="secondary" className="mt-1.5" onClick={onRetry}>Retry</Button></div>
        : !due ? <p className="text-sm text-text-muted">No deadline set</p>
        : <div className="text-sm">
            <p className="font-medium" title={due.kind === "stage" ? "The current stage's deadline (Sample)" : "The due date on the government's letter"}>{due.shown ?? day(due.due)}
              {overdue ? <> <Pill tone="warn">Overdue</Pill></> : due.daysLeft !== null ? <span className="font-normal text-text-muted"> · {dueWords(due.daysLeft)}</span> : null}</p>
            <p className="text-text-muted [overflow-wrap:anywhere]">{due.label}</p>
            <a href={due.kind === "step" ? "#gov-steps-h" : "#steps"} className="inline-flex min-h-6 items-center text-text-link hover:underline">{due.kind === "step" ? "Government steps" : "Stages"}</a>
          </div>}
    </section>
  );
}

/** BR-7: the note count and the latest date; notes need the staff sign-in, and without it the line says so. */
export function NotesLine({ caseId }: { caseId: string }) {
  const token = useStaffToken(), q = useCaseNotes(caseId);
  const notes = q.data?.notes ?? [], latest = notes.map((n) => n.writtenAt).sort().at(-1);
  const words = !token ? "Sign in to see notes" : q.isLoading ? "Notes loading" : q.isError ? "Notes could not be read"
    : notes.length ? `${notes.length} note${notes.length === 1 ? "" : "s"} · latest ${day(latest!)}` : "No notes yet";
  return <a href="#notes" className="inline-flex min-h-6 items-center text-text-link hover:underline" data-overview-notes={!token ? "sign-in" : notes.length}>{words}</a>;
}

/** PL-22-K5 (A631; K-16 "record home", ledger A630): the Details fold-out under the title. Closed by default; its open
 *  state is kept per case in this browser (a private window: it starts closed each time). Native <details> (FoldOut):
 *  Tab reaches it, Enter or Space opens it, a screen reader says expanded or collapsed. The IDs, the client line, the
 *  case team, the employer link, the household's question counts and the notes line live inside: moved, never removed. */
export const detailsKey = (caseId: string) => `xr-case-details:${caseId}`;
export function CaseDetails({ caseId, children }: { caseId: string; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(() => { try { return localStorage.getItem(detailsKey(caseId)) === "open"; } catch { return false; } });
  const onToggle = (e: React.SyntheticEvent<HTMLDetailsElement>) => {
    const now = e.currentTarget.open; setOpen(now);
    try { if (now) localStorage.setItem(detailsKey(caseId), "open"); else localStorage.removeItem(detailsKey(caseId)); } catch { /* private window */ }
  };
  return (
    <FoldOut open={open} onToggle={onToggle} data-case-details={open ? "open" : "closed"} className="text-sm"
      summary={<><span className="font-medium">Details</span><span className="whitespace-pre text-text-muted"> · IDs, client, team, questions, portal</span></>}
      summaryClassName="inline-flex min-h-6 items-center rounded-sm text-text-link outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40">
      <div className="mt-2 space-y-1.5 border-l-[3px] border-border pl-3" hidden={!open} data-case-details-body>{children}</div>
    </FoldOut>
  );
}

/** PL-22-K5: the people cards, one per person on the case (name and role; changed only in People and filings), and the
 *  client questionnaire card beside them (its hand-off stays one click away). */
export function PeopleCards<P extends { label: string; role: string }>({ people, roleOf, aside }: { people: P[]; roleOf: (p: P) => string; aside?: React.ReactNode }) {
  const rest = people.filter((p) => p.role !== "case");
  return (
    <section aria-labelledby="overview-people-h" className="space-y-2" data-case-people-cards>
      <h3 id="overview-people-h" className="text-sm font-semibold">People</h3>
      <div className="flex flex-wrap items-stretch gap-3">
        {rest.length ? <ul className="grid min-w-0 flex-[2_1_24rem] grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3" data-overview-people={rest.length}>
          {rest.map((p, i) => <li key={i} className={CARD} data-overview-person={p.role}><span className="font-medium [overflow-wrap:anywhere]">{p.label}</span><span className="text-sm text-text-muted">{roleOf(p)}</span></li>)}
        </ul> : <p className="flex-[2_1_24rem] text-sm text-text-muted" data-overview-people={0}>No people on this case yet</p>}
        {aside ? <div className="min-w-0 flex-[1_1_20rem]">{aside}</div> : null}
      </div>
    </section>
  );
}

/** CORP-NAV (R1.80; founder P-1040): a worker's case names its employer, with the way back to the employer's page. The
 *  server answers (an employer file's position or worker-permit link names this case; null when none, or when the firm's
 *  plan does not include the corporate module): no employer, no line. Staff only: a client never sees it. */
function EmployerLine({ caseId }: { caseId: string }) {
  const token = useStaffToken();
  const q = useQuery({ queryKey: ["pf", "corporate", "case-employer", caseId, token], enabled: !!token, retry: false,
    queryFn: async () => (await staffApi<{ employers?: { id: string; number: string; name: string }[] }>(`/runtime/cases/${caseId}/corporate-employer`)).employers ?? [] });
  const list = q.data ?? [];
  if (!list.length) return null;
  // Break m6: a case named by two employers' filings names both, each with its own way back.
  return <p className="text-sm" data-case-employer={list.map((e) => e.id).join(" ")}><span className="text-text-muted">{list.length === 1 ? "Employer: " : "Employers: "}</span>
    {list.map((e, i) => <React.Fragment key={e.id}>{i ? ", " : null}<Link to={`/corporate/employers/${e.id}`} className="inline-flex min-h-6 items-center font-medium text-text-link hover:underline [overflow-wrap:anywhere]">{e.name}</Link></React.Fragment>)}</p>;
}

/** The Overview: the Next step panel (readiness · next step · deadline). `id="overview"` is the index's first stop. */
export function CaseOverview({ caseId, step, onRetry, due, dueLoading, dueFailed, onDueRetry }: {
  caseId: string; step: NextStep; onRetry: () => void; due: Due | null; dueLoading: boolean; dueFailed: boolean; onDueRetry: () => void;
}) {
  return (
    <section id="overview" aria-labelledby="overview-h" tabIndex={-1} className="space-y-2 outline-none" data-case-section="overview">
      <h2 id="overview-h" className="sr-only">Overview</h2>
      <div className="-mb-1 flex items-center justify-between gap-3"><div className="min-w-0"><EmployerLine caseId={caseId} /></div><HelpTip id="case-overview" /></div>
      <div className="grid gap-3 md:grid-cols-3">
        <ReadinessCard caseId={caseId} />
        <NextStepCard step={step} onRetry={onRetry} />
        <DeadlineCard due={due} loading={dueLoading} failed={dueFailed} onRetry={onDueRetry} />
      </div>
    </section>
  );
}
