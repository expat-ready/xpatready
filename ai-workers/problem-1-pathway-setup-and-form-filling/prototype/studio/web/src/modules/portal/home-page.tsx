// PF-4ps (b3) (R1.62; concept screens/R1.62/concept.md §4 "Home", BR-1, BR-7, BR-8): the client's Home behind the portal's
// gate: their own cases (open first, closed under "Closed cases"; each card is one link to its Case page) and "Updates from
// <firm>" with "Last update: <date>". Three reads (me through the gate, cases, stream), never one per card. Pages show only
// what /api/portal/* answers (BR-1); every answer lives under ["portal", …] (BR-2, session.ts). The stream's answers are the
// merged (b1) read: `date` is already the firm's day (YYYY-MM-DD in platform.time_zone), so the page formats it and never
// moves it to the browser's zone; "last update" is the person's newest delivered update (FO-14 as merged; Lead 36 on #5333 Q2).
// Not built (concept §6b): links to other modules' pages, per-case "last update", French.
// CP1-PORTAL-TODO (R1.62): "To do" above the cases: the open to-dos of every open case whose portal is on (GET /api/portal/todos),
// earliest due first, undated last; each opens its case's page, where the same item is listed (no new flow). The questionnaire,
// signing and pay doors are rows of their own (none can issue a fresh link from a portal session yet).
// CP1-PORTAL-PAY (R1.62; CP-1-60): a "To pay" to-do (door "pay") shows its amount due and opens the same no-login pay page as
// the emailed link: its button asks POST /api/portal/todos/:id/pay for the page's path, then goes there.
// CP1-PORTAL-SIGN (R1.62; CP-1-53): a "To sign" to-do (door "sign") opens the same signing page as the emailed link: its
// button asks POST /api/portal/cases/:caseId/agreements/:requestId/link for the page's path (it carries `?back=` this
// portal's Home), then goes there; once signed, the sign page comes back to Home and the to-do is gone.
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { z } from "zod";
import { FoldArrow } from "@/components/fold-out";
import { Button } from "@/components/ui/controls";
import { Loading } from "@/modules/front-office/sales/loading";
import { KEEPS_SESSION, type Problem } from "./contract";
import { COPY } from "./copy";
import { PageHeading } from "./frame";
import { keepAcrossStay, portalApi } from "./session";
import type { SignedIn } from "./states";

/** `GET /api/portal/cases` and `/cases/:id` (PF-4p part 1, CaseSummaryPort's shape). */
export const PortalCase = z.object({ caseId: z.string(), caseNumber: z.string(), title: z.string(), stage: z.string().nullable(), open: z.boolean(), openedAt: z.string(), closedAt: z.string().nullable() });
export type PortalCase = z.infer<typeof PortalCase>;
/** `GET /api/portal/stream[?caseId=]` (PF-4ps (b1)): no `activity`, a case named only when it is the client's own. */
export const PortalStream = z.object({
  lastUpdate: z.string().nullable(),
  updates: z.array(z.object({ at: z.string(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), text: z.string(), caseId: z.string().nullable(), caseNumber: z.string().nullable() })),
});
export type PortalStream = z.infer<typeof PortalStream>;

/** `GET /api/portal/todos` (CP1-PORTAL-TODO): `dueOn` a day (YYYY-MM-DD) or null; `reason` the firm's, when sent back. */
export const PortalTodo = z.object({ id: z.string(), caseId: z.string(), caseNumber: z.string(), caseTitle: z.string(), kind: z.string(), title: z.string(), person: z.string(),
  dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(), status: z.string(), statusWords: z.string(), reason: z.string().nullable(), door: z.enum(["questions", "pay", "sign"]).optional(),
  amountDueMinor: z.number().int().optional(), currency: z.enum(["CAD", "USD"]).optional() });
/** `POST /api/portal/todos/:id/pay` (CP1-PORTAL-PAY): the no-login pay page's path for a payment to-do. */
const PayDoor = z.object({ path: z.string().regex(/^\/money\/pay\/[0-9a-f]{32}\.[A-Za-z0-9_-]{43}$/) });
/** `POST /api/portal/cases/:id/agreements/:requestId/link` (CP1-PORTAL-SIGN): the sign page's path, its return a portal path. */
const SignDoor = z.object({ path: z.string().regex(/^\/sign\/[0-9a-f]{32}\.[A-Za-z0-9_-]{43}\?back=%2Fportal%2F[A-Za-z0-9%._~-]+$/) });
export type PortalTodo = z.infer<typeof PortalTodo>;

/** The pages' own words (concept §5; English only, AG-15-37). copy.ts is (b2)'s; these are (b3)'s two pages. */
export const HOME = {
  title: "Your cases",
  yourCases: "Your cases",
  closedCases: "Closed cases",
  noCases: "Your firm hasn't opened a case for you yet.",
  stage: (s: string | null) => (s ? `Stage: ${s}` : "Stage: not shown yet"),
  open: "Open", closed: "Closed",
  updatesFrom: (firm: string | null) => `Updates from ${firm ?? "your firm"}`,
  lastUpdate: (d: string) => `Last update: ${d}`,
  noUpdates: (firm: string | null) => `No updates from ${firm ?? "your firm"} yet.`,
  general: "General",
  showAll: "Show all", showLess: "Show less",
  caseTitle: "Your case",
  stageLabel: "Stage", stageNotShown: "Not shown yet",
  back: "Your cases",
  caseNumber: "Case number",
  opened: "Opened", closedOn: "Closed",
  caseUpdates: "Updates on this case",
  noCaseUpdates: "No updates on this case yet.",
  notFoundTitle: "We can't find that case",
  caseErrorTitle: "Your case",
  notFoundBody: "Check the link, or go to your cases.",
  pageNotFoundTitle: "We can't find that page",
  goToCases: "Go to your cases",
  toDo: "To do",
  noTodos: "Nothing to do right now.",
  due: (d: string) => `Due ${d}`,
  noDue: "No due date",
  firmReason: "Your firm's reason:",
  openTodo: (title: string, person: string) => (person ? `Open ${title}, ${person}` : `Open ${title}`),
  amountDue: (amount: string) => `Amount due ${amount}`,
  payTodo: (title: string) => `Pay ${title}`,
  paying: "Opening the payment page…",
  payGone: (title: string) => `${title} can't be paid here now: it may be paid already. Your to-dos are up to date.`,
  payFailed: "We couldn't open the payment page. Check your connection and try again.",
  payTooMany: "Too many tries just now. Wait a minute and try again.",
  signTodo: (title: string) => `Sign ${title}`,
  signing: "Opening the signing page…",
  signGone: (title: string) => `${title} can't be signed here now: it may be signed already. Your to-dos are up to date.`,
  signFailed: "We couldn't open the signing page. Check your connection and try again.",
  showAllTodos: (n: number) => `Show all ${n}`,
} as const;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** A firm-zone day (YYYY-MM-DD, as the stream sends it) as "6 Dec 2026", with no time-zone move (BR-7). */
export function dayWords(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return MONTHS[m - 1] ? `${d} ${MONTHS[m - 1]} ${y}` : ymd;
}
/** An instant (a case's opened or closed time) as "6 Dec 2026" in this device's zone: the cases read carries no firm-zone day. */
export function instantWords(iso: string): string {
  const t = new Date(iso);
  return Number.isNaN(t.getTime()) ? "" : `${t.getDate()} ${MONTHS[t.getMonth()]} ${t.getFullYear()}`;
}

const portalRead = { retry: false, refetchOnWindowFocus: true, placeholderData: keepAcrossStay } as const;   // QA-1421: kept across "Stay signed in"
export function usePortalCases({ firmKey, token }: SignedIn) {
  return useQuery({ ...portalRead, queryKey: ["portal", firmKey, "cases", token], queryFn: async () => z.array(PortalCase).parse(await portalApi("/cases", { token })) });
}
export function usePortalTodos({ firmKey, token }: SignedIn) {
  return useQuery({ ...portalRead, queryKey: ["portal", firmKey, "todos", token], queryFn: async () => z.object({ todos: z.array(PortalTodo) }).parse(await portalApi("/todos", { token })).todos });
}
export function usePortalStream({ firmKey, token }: SignedIn, caseId?: string, enabled = true) {
  return useQuery({ ...portalRead, enabled, queryKey: ["portal", firmKey, "stream", caseId ?? null, token],
    queryFn: async () => PortalStream.parse(await portalApi(`/stream${caseId ? `?caseId=${encodeURIComponent(caseId)}` : ""}`, { token })) });
}

/** A read that failed: "We couldn't load this. Try again." and the button (concept §4 States). A paused account or a portal the
 *  firm switched off (KEEPS_SESSION: the token is kept) is a session state, not a failed read (BR-6; review b3 I1): the gate's
 *  /me is read again, so the gate draws "Your access is paused" (or "Not available") in place of the page, whichever page the
 *  client moved to inside the portal. Every other session code has already ended the session (session.ts), so the gate redraws. */
export function ReadFailed({ problem, retry, what, headingId }: { problem: unknown; retry: () => void; what: string; /** Takes focus on Try again, so the
  keyboard keeps its place when the button goes (breaker b3 Minor 3). */ headingId: string }) {
  const p = problem as Problem | undefined;
  const qc = useQueryClient(), { firmKey = "" } = useParams();
  const sessionState = KEEPS_SESSION.has(p?.code ?? "");
  React.useEffect(() => { if (sessionState) void qc.invalidateQueries({ queryKey: ["portal", firmKey, "me"] }); }, [sessionState, qc, firmKey]);
  if (sessionState) return <Loading label={COPY.loading} rows={1} />;
  return (
    <div className="flex flex-col items-start gap-2 rounded-lg border border-border bg-surface-raised p-4" data-portal-read-error={what}>
      <p className="text-base">{p?.status === 0 ? COPY.noAnswer : COPY.loadFailed}</p>
      <Button type="button" variant="secondary" className="min-h-11" onClick={() => { document.getElementById(headingId)?.focus(); retry(); }} data-portal-retry>{COPY.tryAgain}</Button>
    </div>
  );
}

/** One update's words: plain text, folded after 6 lines with "Show all" (concept §4 "long"). */
function UpdateWords({ text }: { text: string }) {
  const ref = React.useRef<HTMLParagraphElement>(null);
  const [long, setLong] = React.useState(false), [open, setOpen] = React.useState(false);
  React.useLayoutEffect(() => { const p = ref.current; if (p && !open) setLong(p.scrollHeight > p.clientHeight + 1); }, [text, open]);
  return (
    <>
      <p ref={ref} dir="auto" className={`whitespace-pre-wrap text-base [overflow-wrap:anywhere] ${open ? "" : "line-clamp-6"}`} data-update-text>{text}</p>
      {long || open ? <button type="button" className="min-h-11 self-start text-sm font-medium text-text-link underline" aria-expanded={open} onClick={() => setOpen(!open)} data-update-fold><FoldArrow open={open} />{open ? HOME.showLess : HOME.showAll}</button> : null}
    </>
  );
}

/** The stream, newest first, at most 20 (the server's cap): each line its day, its case number or "General", its words. */
export function UpdateList({ updates, showCase }: { updates: PortalStream["updates"]; showCase: boolean }) {
  return (
    <ol className="flex flex-col gap-3" data-portal-updates>
      {updates.map((u, i) => (
        <li key={`${u.at}-${i}`} className="flex flex-col gap-1 rounded-lg border border-border bg-surface-raised p-3" data-portal-update>
          <p className="text-sm text-text-muted"><time dateTime={u.date} data-update-date>{dayWords(u.date)}</time>{showCase ? <> · <span className="tabular-nums" data-update-case>{u.caseNumber ?? HOME.general}</span></> : null}</p>
          <UpdateWords text={u.text} />
        </li>
      ))}
    </ol>
  );
}

/** "CAD 1,385.00" (the pay page's formatter, as written there; no import from another module's page). */
const moneyWords = (minor: number, currency: string) => `${currency} ${Math.trunc(minor / 100).toLocaleString("en-CA")}.${String(minor % 100).padStart(2, "0")}`;

/** CP1-PORTAL-PAY: a payment to-do's door: one button that asks for the portal's pay link, then opens the pay page. */
// Review I3-I4 (#7188): 44 px tall on a phone (UXL-09); never `disabled` while busy (focus stays on the button, WCAG 2.4.3:
// a click while busy is ignored, `aria-disabled` says so); no aria-label over the visible words (WCAG 2.5.3); a failure
// moves focus to its message. Review R2-1: a 404 (paid or ended since the list was read) is told by the To do section
// itself (`onGone`: the row goes when the to-dos refetch, so its message cannot live in the row); a 429 says wait; any
// other failure says retry, in the row.
// Break I1 (#6838): the button's words carry the firm's own title (up to 200 characters), so they wrap inside the row
// (WCAG 1.4.10: no sideways scroll at 375 px or at 200 % zoom); the button grows taller, never wider than its row.
// CP1-PORTAL-SIGN: an agreement to-do's door is the same button with its own words and its own issue (signing's link).
const DOORS = {
  pay: { words: HOME.payTodo, busy: HOME.paying, failed: HOME.payFailed, gone: HOME.payGone,
    path: async (t: PortalTodo, token: string) => PayDoor.parse(await portalApi(`/todos/${encodeURIComponent(t.id)}/pay`, { method: "POST", token })).path },
  sign: { words: HOME.signTodo, busy: HOME.signing, failed: HOME.signFailed, gone: HOME.signGone,
    path: async (t: PortalTodo, token: string) => SignDoor.parse(await portalApi(`/cases/${encodeURIComponent(t.caseId)}/agreements/${encodeURIComponent(t.id.slice(t.id.indexOf("~sign:") + 6))}/link`, { method: "POST", token })).path },
} as const;
type DoorKind = keyof typeof DOORS;
function DoorButton({ t, door, token, onGone }: { t: PortalTodo; door: DoorKind; token: string; onGone: (said: string) => void }) {
  const d = DOORS[door];
  const [state, setState] = React.useState<"idle" | "busy" | "failed" | "tooMany">("idle");
  const said = React.useRef<HTMLParagraphElement>(null);
  React.useEffect(() => { if (state === "failed" || state === "tooMany") said.current?.focus(); }, [state]);
  const go = async () => {
    if (state === "busy") return;
    setState("busy");
    try { window.location.assign(await d.path(t, token)); }
    catch (e) {
      const status = (e as Problem | null)?.status;
      if (status === 404) { setState("idle"); onGone(d.gone(t.title)); } else setState(status === 429 ? "tooMany" : "failed");
    }
  };
  return (
    <>
      <Button type="button" className="h-auto min-h-9 max-w-full self-start whitespace-normal py-2 text-left [overflow-wrap:anywhere] max-sm:min-h-11 max-sm:px-6" aria-busy={state === "busy" || undefined} aria-disabled={state === "busy" || undefined} onClick={() => void go()} data-todo-door={door} data-todo-title>{state === "busy" ? d.busy : d.words(t.title)}</Button>
      {state === "failed" || state === "tooMany" ? <p ref={said} tabIndex={-1} role="alert" className="text-base outline-none focus-visible:ring-2 focus-visible:ring-primary" data-todo-pay-failed={state}>{state === "tooMany" ? HOME.payTooMany : d.failed}</p> : null}
    </>
  );
}

/** One to-do: what, whose and which case, its due day and status, the firm's reason when sent back; one link to its case
 *  (a payment to-do: its amount due and its Pay button instead; an agreement to-do: its Sign button). */
function TodoRow({ t, firmKey, token, onGone }: { t: PortalTodo; firmKey: string; token: string; onGone: (said: string) => void }) {
  return (
    <li className="flex flex-col gap-1 rounded-lg border border-border bg-surface-raised p-4" data-portal-todo={t.id} data-todo-status={t.status}>
      {t.door === "pay" || t.door === "sign" ? <DoorButton t={t} door={t.door} token={token} onGone={onGone} /> : <Link to={`/portal/${encodeURIComponent(firmKey)}/cases/${encodeURIComponent(t.caseId)}${t.door === "questions" ? `/questions?todo=${encodeURIComponent(t.id)}` : ""}`} aria-label={HOME.openTodo(t.title, t.person)} data-todo-door={t.door ?? "case"}
        className="inline-flex min-h-11 items-center self-start text-base font-semibold text-text-link underline outline-none [overflow-wrap:anywhere] focus-visible:ring-2 focus-visible:ring-primary" dir="auto" data-todo-title>{t.title}</Link>}
      {t.door === "pay" && t.amountDueMinor !== undefined && t.currency ? <p className="text-base font-medium tabular-nums" data-todo-amount={t.amountDueMinor}>{HOME.amountDue(moneyWords(t.amountDueMinor, t.currency))}</p> : null}
      <p className="text-sm text-text-muted [overflow-wrap:anywhere]">{t.person ? <><span dir="auto">{t.person}</span> · </> : null}<span className="whitespace-nowrap tabular-nums" data-todo-case>{t.caseNumber}</span> · <span dir="auto">{t.caseTitle}</span></p>
      <p className="flex flex-wrap gap-2 text-sm">
        <span className="rounded-full border border-border px-2 py-0.5" data-todo-status-words>{t.statusWords}</span>
        {t.dueOn ? <time dateTime={t.dueOn} data-todo-due={t.dueOn}>{HOME.due(dayWords(t.dueOn))}</time> : <span data-todo-due="">{HOME.noDue}</span>}
      </p>
      {t.reason ? <p className="text-base [overflow-wrap:anywhere]" dir="auto" data-todo-reason><span className="font-medium">{HOME.firmReason}</span> {t.reason}</p> : null}
    </li>
  );
}

/** The first TODO_FOLD to-dos (the soonest due), the rest behind "Show all n" (a fresh case misses many answers). */
const TODO_FOLD = 5;
function TodoList({ todos, firmKey, token, onGone }: { todos: PortalTodo[]; firmKey: string; token: string; onGone: (said: string) => void }) {
  const [all, setAll] = React.useState(false);
  const shown = all ? todos : todos.slice(0, TODO_FOLD);
  return (
    <>
      <ol id="portal-todo-list" className="flex flex-col gap-3" data-portal-todo-count={todos.length}>{shown.map((t) => <TodoRow key={t.id} t={t} firmKey={firmKey} token={token} onGone={onGone} />)}</ol>
      {todos.length > TODO_FOLD ? <button type="button" className="min-h-11 self-start text-sm font-medium text-text-link underline" aria-expanded={all} aria-controls="portal-todo-list" onClick={() => setAll(!all)} data-todo-fold>
        <FoldArrow open={all} />{all ? HOME.showLess : HOME.showAllTodos(todos.length)}</button> : null}
    </>
  );
}

function CaseCard({ c, firmKey }: { c: PortalCase; firmKey: string }) {
  return (
    <li>
      <Link to={`/portal/${encodeURIComponent(firmKey)}/cases/${encodeURIComponent(c.caseId)}`} data-portal-case={c.caseNumber}
        className="flex min-h-11 flex-col gap-1 rounded-lg border border-border bg-surface-raised p-4 outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-primary">
        <span className="flex flex-wrap items-start justify-between gap-2">
          <span dir="auto" className="min-w-0 flex-1 text-base font-semibold text-text-link underline [overflow-wrap:anywhere]" data-case-title>{c.title}</span>
          <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-sm" data-case-status={c.open ? "open" : "closed"}>{c.open ? HOME.open : HOME.closed}</span>
        </span>
        <span className="text-sm text-text-muted"><span className="tabular-nums" data-case-number>{c.caseNumber}</span> · <span data-case-stage>{HOME.stage(c.stage)}</span></span>
      </Link>
    </li>
  );
}

/** Home (concept §4): who is signed in, their cases, then the firm's updates with "Last update". */
export function HomePage(s: SignedIn) {
  const { me, firmKey } = s;
  const cases = usePortalCases(s), stream = usePortalStream(s), todos = usePortalTodos(s);
  // Review R2-1 (#7188): a Pay that answers 404 is told here, above the list (its row goes at the refetch), and takes focus.
  const qc = useQueryClient(), [gone, setGone] = React.useState<string | null>(null), goneRef = React.useRef<HTMLParagraphElement>(null);
  React.useEffect(() => { if (gone) goneRef.current?.focus(); }, [gone]);
  const payGone = React.useCallback((said: string) => { setGone(said); void qc.invalidateQueries({ queryKey: ["portal", firmKey, "todos"] }); }, [qc, firmKey]);
  const firm = me.firm.name;
  // "Last update" is the server's lastUpdate; its firm-zone day is that update's own `date` (the newest delivered one).
  const last = stream.data?.lastUpdate ? stream.data.updates.find((u) => u.at === stream.data!.lastUpdate) ?? null : null;
  const open = cases.data?.filter((c) => c.open) ?? [], closed = cases.data?.filter((c) => !c.open) ?? [];
  return (
    <div className="flex flex-col gap-8" data-portal-home>
      <PageHeading>{COPY.welcome(me.name)}</PageHeading>
      <section aria-labelledby="portal-todos" className="flex flex-col gap-3" data-portal-todos={todos.isPending ? "loading" : todos.isError ? "error" : todos.data.length ? "todos" : "empty"}>
        <h2 id="portal-todos" tabIndex={-1} className="text-lg font-semibold outline-none">{HOME.toDo}</h2>
        {gone ? <p ref={goneRef} tabIndex={-1} role="status" className="text-base outline-none focus-visible:ring-2 focus-visible:ring-primary" data-todo-pay-failed="gone">{gone}</p> : null}
        {todos.isPending ? <Loading label={COPY.loading} rows={2} />
          : todos.isError ? <ReadFailed problem={todos.error} retry={() => void todos.refetch()} what="todos" headingId="portal-todos" />
          : todos.data.length ? <TodoList todos={todos.data} firmKey={firmKey} token={s.token} onGone={payGone} />
          : <p className="text-base" data-portal-no-todos>{HOME.noTodos}</p>}
      </section>
      <section aria-labelledby="portal-cases" className="flex flex-col gap-3" data-portal-cases={cases.isPending ? "loading" : cases.isError ? "error" : cases.data.length ? "cases" : "empty"}>
        <h2 id="portal-cases" tabIndex={-1} className="text-lg font-semibold outline-none">{HOME.yourCases}</h2>
        {cases.isPending ? <Loading label={COPY.loading} rows={2} />
          : cases.isError ? <ReadFailed problem={cases.error} retry={() => void cases.refetch()} what="cases" headingId="portal-cases" />
          : !cases.data.length ? <p className="text-base" data-portal-no-cases>{HOME.noCases}</p>
          : <>
              {open.length ? <ul className="flex flex-col gap-3">{open.map((c) => <CaseCard key={c.caseId} c={c} firmKey={firmKey} />)}</ul> : null}
              {closed.length ? <>
                <h3 className="text-base font-semibold">{HOME.closedCases}</h3>
                <ul className="flex flex-col gap-3" data-portal-closed-cases>{closed.map((c) => <CaseCard key={c.caseId} c={c} firmKey={firmKey} />)}</ul>
              </> : null}
            </>}
      </section>
      <section aria-labelledby="portal-updates" className="flex flex-col gap-3" data-portal-stream={stream.isPending ? "loading" : stream.isError ? "error" : stream.data.updates.length ? "updates" : "empty"}>
        <h2 id="portal-updates" tabIndex={-1} dir="auto" className="text-lg font-semibold outline-none [overflow-wrap:anywhere]">{HOME.updatesFrom(firm)}</h2>
        {stream.isPending ? <Loading label={COPY.loading} rows={2} />
          : stream.isError ? <ReadFailed problem={stream.error} retry={() => void stream.refetch()} what="stream" headingId="portal-updates" />
          : <>
              {last ? <p className="text-base font-medium" data-portal-last-update={last.date}>{HOME.lastUpdate(dayWords(last.date))}</p> : null}
              {stream.data.updates.length ? <UpdateList updates={stream.data.updates} showCase /> : <p className="text-base" data-portal-no-updates>{HOME.noUpdates(firm)}</p>}
            </>}
      </section>
      <Link to={`/portal/${encodeURIComponent(firmKey)}/account`} className="inline-flex min-h-11 items-center self-start text-text-link underline" data-portal-account-link>{COPY.accountLink}</Link>
    </div>
  );
}
