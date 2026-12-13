// PF-29f part p4 (concept screens/tk-tasks/concept.md r2.1 S1-S3, S7, S8; BR-1 to BR-8, BR-14; P-806; R1.75): the Tasks page,
// /tasks in PlatformFrame. Tabs My Tasks · Unassigned tasks · Unassigned cases, each drawn only for its keys (BR-4, BR-7);
// "Assigned to me / by me", "Due today or overdue" and the priority and status filters; the table (Task · On · Due ·
// Priority · Assigned to · action); the bulk bar on Unassigned tasks (`:bulk`, all or nothing, BR-6); Take it (first wins,
// the loser reads the winner's name, BR-5); one task opens in a side panel (BR-10). The tab and filters live in the address,
// so Home's "see all" opens the same set (BR-11). Times in my office zone, named once below the table (BR-2).
import * as React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Field, Input, Notice, Select, Table } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { Loading } from "@/modules/front-office/sales/loading";
import { PlatformFrame, usePlatformStaff } from "../frame";
import { staffApi, StaffApiError } from "../session";
import { actionsFor, CaseQueue, Task, COPY, countOf, dueWords, fromWords, isCaseItem, KEYS, Page, PRIORITIES, PRIORITY_WORDS, STATUS_WORDS, tabsFor, zoneName, type CaseItem, type Tab } from "./contract";
import { change, OnCell, peopleQuery, refusal, TaskPanel } from "./task-panel";
import { AddTaskDialog } from "./add-task-dialog";

const TAB_WORDS: Record<Tab, string> = { mine: COPY.mine, unassigned: COPY.unassigned, cases: COPY.cases };
const BIG = "min-h-11 lg:min-h-8";   // S7, UXL-09: 44 px targets at phone width
/** Review r1 I2 (S7): below 1024 px On, Due and Priority fold under the title (Assigned to is left out), so the row's action stays in view. */
// Break r2 M1: folded below 1024 px, not 640: between them (200 % zoom on most laptops) the full table did not fit beside the menu.
const WIDE = "hidden lg:table-cell";
const STATUS_CHOICES = [{ value: "COMPLETED", label: "Done" }, { value: "CANCELLED", label: "Cancelled" }, { value: "OPEN,IN_PROGRESS,COMPLETED,CANCELLED", label: "All" }] as const;
/** Review r1 I5: the concept's "On" facet (the server's hostType). */
const ON_CHOICES = [{ value: "fo_person", label: "Leads and prospects" }, { value: "case_client", label: "Clients" }, { value: "case", label: "Cases" }, { value: "firm", label: "Firm" }] as const;

/** The filters sent for a tab: only values this page offers (break r1 m2). */
function queryOf(tab: Tab, sp: URLSearchParams): URLSearchParams {
  const q = new URLSearchParams();
  if (tab === "mine" && sp.get("who") === "by") q.set("who", "by");
  if (sp.get("due") === "today") q.set("window", "OVERDUE,TODAY");
  // Break r1 m2: only values this page offers reach the API; anything else typed into the address is ignored.
  const prio = sp.get("priority"), status = sp.get("status"), on = sp.get("on");
  if (prio && (PRIORITIES as readonly string[]).includes(prio)) q.set("priority", prio);
  if (tab === "mine" && status && STATUS_CHOICES.some((c) => c.value === status)) q.set("status", status);
  if (on && ON_CHOICES.some((c) => c.value === on)) q.set("hostType", on);
  return q;
}
const pathOf = (tab: Tab, q: URLSearchParams) => `/platform/tasks/${tab === "mine" ? "mine" : "unassigned"}?${q}`;
/** A tab's whole-list count: one row read, the total said by the server. */
function useCount(tab: Tab, enabled: boolean) {
  const path = pathOf(tab, new URLSearchParams({ limit: "1" }));
  return useQuery({ queryKey: ["pf", "tasks", "list", path], enabled, queryFn: async () => Page.parse(await staffApi(path)) });
}
/** Fresh review I2: the list reads 100 at a time and "Show more" follows the server's cursor, so no task is out of reach. */
function useQueue(tab: Tab, sp: URLSearchParams, enabled: boolean) {
  const q = queryOf(tab, sp);
  q.set("limit", "100");
  const base = pathOf(tab, q);
  return useInfiniteQuery({ queryKey: ["pf", "tasks", "list", base, "pages"], enabled, initialPageParam: "",
    queryFn: async ({ pageParam }) => Page.parse(await staffApi(pageParam ? `${base}&cursor=${encodeURIComponent(pageParam)}` : base)),
    getNextPageParam: (last) => last.next ?? undefined });
}
type Pages = { pages: Page[] } | undefined;
const flat = (d: Pages) => d ? { items: d.pages.flatMap((p) => p.items), total: d.pages[0]!.total, totalCapped: d.pages[0]!.totalCapped, zone: d.pages[0]!.zone } : undefined;

function TaskRow({ t, zone, me, keys, pick, picked, onOpen, onTake, onDone, busy, by }: { t: Task; zone: string; me: string; keys: readonly string[]; pick?: (on: boolean) => void; picked?: boolean; by: boolean;
  onOpen: (t: Task, from: HTMLElement) => void; onTake: (t: Task) => void; onDone: (t: Task) => void; busy: boolean }) {
  const a = actionsFor(keys, me, t), overdue = t.window === "OVERDUE";
  return (
    <tr data-task-row={t.id} data-task-window={t.window}>
      {pick ? <td><input type="checkbox" className="size-4" checked={!!picked} onChange={(e) => pick(e.target.checked)} aria-label={`Select ${t.title}`} data-task-pick /></td> : null}
      <td className="lg:min-w-48"><button type="button" className="text-left font-medium text-text-link underline-offset-2 [overflow-wrap:anywhere] hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={(e) => onOpen(t, e.currentTarget)} data-task-open>{t.title}</button>
        {t.status !== "OPEN" && t.status !== "IN_PROGRESS" ? <span className="ml-2 text-xs text-text-muted">{STATUS_WORDS[t.status]}</span> : null}
        {!t.assignee && fromWords(t.handedFrom) ? <span className="ml-2 text-xs text-text-muted" data-handed-from>{fromWords(t.handedFrom)}</span> : null}
        <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-text-muted lg:hidden"><OnCell task={t} /><span className={cn(overdue && "font-medium text-text-danger")}>{overdue ? "Overdue · " : ""}{dueWords(t.dueAt, t.dueZone, zone)}</span><span>{PRIORITY_WORDS[t.priority] ?? t.priority}</span></span></td>
      <td className={WIDE}><OnCell task={t} /></td>
      <td className={cn(WIDE, "whitespace-nowrap", overdue && "font-medium text-text-danger")} data-task-due>{overdue ? <span>Overdue · </span> : null}{dueWords(t.dueAt, t.dueZone, zone)}</td>
      <td className={WIDE}>{PRIORITY_WORDS[t.priority] ?? t.priority}</td>
      <td className={WIDE}>{by ? personWords(t.createdByPerson ?? null, "—") : personWords(t.assignee, "Unassigned")}</td>
      <td className="whitespace-nowrap text-right">
        {a.take ? <Button size="sm" variant="outline" className={BIG} busy={busy} onClick={() => onTake(t)} aria-label={`${COPY.take}: ${t.title}`} data-task-take>{COPY.take}</Button>
          : a.done ? <Button size="sm" variant="outline" className={BIG} busy={busy} onClick={() => onDone(t)} aria-label={`${COPY.done}: ${t.title}`} data-task-done>{COPY.done}</Button> : null}
      </td>
    </tr>
  );
}

const personWords = (p: Task["assignee"], none: string) => (p ? `${p.status === "ACTIVE" ? "" : "(Inactive) "}${p.name}` : none);
/** Fresh review I3: the concept's "By" column (who gave the task) on Assigned to me and Unassigned; "Assigned to" on Assigned by me. */
const byColumn = (tab: Tab, sp: URLSearchParams) => !(tab === "mine" && sp.get("who") === "by");

function CaseItemRow({ c, pickCol }: { c: CaseItem; pickCol: boolean }) {
  return (
    <tr data-task-case-item={c.id}>{pickCol ? <td /> : null}
      <td className="font-medium [overflow-wrap:anywhere]">{c.title}</td><td className={WIDE}><Link to={c.host.url} className="text-text-link underline-offset-2 hover:underline">{c.host.label}</Link></td>
      <td className={WIDE}>{c.windowWord}</td><td className={WIDE} /><td className={WIDE}>The case filing</td>
      <td className="text-right"><Link to={c.action.url} className="text-sm text-text-link underline">{c.action.label}</Link></td>
    </tr>
  );
}

function BulkBar({ ids, canAssign, check, onDone }: { ids: string[]; /** Review r5 nit 3: Assign to only with agent/task:assign (BR-8). */ canAssign: boolean; /** Break r1 M1: the ticked tasks that changed since they were ticked (read fresh), else none. */ check: () => Promise<string[]>;
  onDone: (said: string | null, error?: string) => void }) {
  const people = useQuery(peopleQuery(canAssign));
  const [to, setTo] = React.useState(""), [prio, setPrio] = React.useState(""), [date, setDate] = React.useState(""), [busy, setBusy] = React.useState<string | null>(null);
  const go = async (name: string, json: Record<string, unknown>, said: string) => {
    setBusy(name);
    try {
      const moved = await check();
      if (moved.length) { onDone(null, `${moved.length === 1 ? "1 ticked task has" : `${moved.length} ticked tasks have`} changed since you ticked ${moved.length === 1 ? "it" : "them"} (taken, done or edited by someone). ${moved.length === 1 ? "It is" : "They are"} no longer ticked: check the list and try again.`); return; }
      const r = await staffApi<{ changed: number }>("/platform/tasks/bulk", { method: "POST", json: { ...json, ids } }); onDone(`${said} (${r.changed} ${r.changed === 1 ? "task" : "tasks"}).`); }
    catch (e) { onDone(null, refusal(e)); }
    finally { setBusy(null); }
  };
  return (
    <div role="group" aria-label="Change the selected tasks" className="flex flex-wrap items-end gap-2 rounded-xl border border-border bg-surface px-3 py-2" data-task-bulk>
      <p className="self-center text-sm font-medium" data-task-bulk-count>{ids.length} selected</p>
      {/* Fresh review I1: each control is the Field's own child, so its label names it. */}
      {canAssign ? <span className="flex items-end gap-1"><Field label="Assign to"><Select value={to} onChange={(e) => setTo(e.target.value)} data-task-bulk-to><option value="">Choose…</option>{(people.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
        <Button size="sm" variant="outline" disabled={!to} busy={busy === "to"} onClick={() => void go("to", { action: "reassign", assigneeStaffId: to }, "Assigned")} data-task-bulk-assign>Assign</Button></span> : null}
      <span className="flex items-end gap-1"><Field label="Priority"><Select value={prio} onChange={(e) => setPrio(e.target.value)} data-task-bulk-priority><option value="">Choose…</option>{PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_WORDS[p]}</option>)}</Select></Field>
        <Button size="sm" variant="outline" disabled={!prio} busy={busy === "prio"} onClick={() => void go("prio", { action: "reprioritise", priority: prio }, "Priority changed")} aria-label="Set the priority">Set</Button></span>
      <span className="flex items-end gap-1"><Field label="Due date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-40" data-task-bulk-date /></Field>
        <Button size="sm" variant="outline" disabled={!date} busy={busy === "date"} onClick={() => void go("date", { action: "reschedule", due: { date } }, "Due date set")} aria-label="Set the due date">Set</Button></span>
      <Button size="sm" variant="outline" busy={busy === "done"} onClick={() => void go("done", { action: "complete" }, "Marked done")} data-task-bulk-done>Mark done</Button>
    </div>
  );
}

function CasesTab({ keys }: { keys: readonly string[] }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["pf", "tasks", "cases"], queryFn: async () => CaseQueue.parse(await staffApi("/platform/cases/unassigned")) });
  const [busy, setBusy] = React.useState<string | null>(null), [said, setSaid] = React.useState<{ tone: "ok" | "warn"; words: string } | null>(null);
  // Copilot on #4799: the taken case leaves the list, so the cursor goes to the next case's Take it (else the notice).
  const focusAt = React.useRef<number | null>(null), saidRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const i = focusAt.current;
    if (i === null || q.isFetching) return;
    focusAt.current = null;
    const takes = [...document.querySelectorAll<HTMLElement>("[data-case-row] [data-case-take]")];
    (takes[Math.min(i, takes.length - 1)] ?? saidRef.current)?.focus();
  }, [q.isFetching, q.data]);
  const take = async (id: string, n: string) => {
    focusAt.current = q.data?.items.findIndex((c) => c.id === id) ?? 0;
    setBusy(id); setSaid(null);
    try { await staffApi(`/platform/cases/${encodeURIComponent(id)}/take`, { method: "POST" }); setSaid({ tone: "ok", words: `You are now the case officer on ${n}.` }); }
    catch (e) { setSaid({ tone: "warn", words: refusal(e) }); }
    finally { setBusy(null); void qc.invalidateQueries({ queryKey: ["pf", "tasks"] }); }
  };
  if (q.isPending) return <Loading label="Loading the unassigned cases…" />;
  if (q.isError) return <Notice tone="danger" title={COPY.casesFailed} action={<Button variant="link" size="sm" onClick={() => void q.refetch()}>Try again</Button>} />;
  const canTake = keys.includes(KEYS.caseEdit);
  return (
    <div className="flex flex-col gap-3">
      {said ? <div ref={saidRef} tabIndex={-1} className="outline-none"><Notice tone={said.tone} title={said.tone === "ok" ? "Case taken" : COPY.nothingChanged}><span data-case-said>{said.words}</span></Notice></div> : null}
      {!q.data.items.length ? <p className="text-sm text-text-muted" data-cases-empty>{COPY.emptyCases}</p> : (
        <Table head={["Case", "Client", "Next deadline", "Opened", ""]} label="Unassigned cases" headClass={[undefined, WIDE, WIDE, WIDE, undefined]}>
          {q.data.items.map((c) => (
            <tr key={c.id} data-case-row={c.id}>
              {/* p5 (tk7 data): below 1024 px the client and dates fold under the case number, so Take it stays on screen. */}
              <td><Link to={`/cases/${c.id}`} className="inline-flex min-h-6 items-center whitespace-nowrap font-medium tabular-nums text-text-link underline-offset-2 hover:underline">{c.caseNumber}</Link>
                {fromWords(c.handedFrom) ? <span className="ml-2 text-xs text-text-muted" data-handed-from>{fromWords(c.handedFrom)}</span> : null}
                <span className="mt-0.5 block text-xs text-text-muted [overflow-wrap:anywhere] lg:hidden">{c.client || "—"} · {c.deadline ? `Deadline ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(c.deadline))}` : "No deadline set"}</span></td>
              <td className={cn(WIDE, "[overflow-wrap:anywhere]")}>{c.client || "—"}</td>
              <td className={cn(WIDE, "whitespace-nowrap")}>{c.deadline ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(c.deadline)) : "None set"}</td>
              <td className={cn(WIDE, "whitespace-nowrap")}>{new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(c.openedAt))}</td>
              <td className="text-right">{canTake ? <Button size="sm" variant="outline" className={BIG} busy={busy === c.id} onClick={() => void take(c.id, c.caseNumber)} aria-label={`${COPY.take}: case ${c.caseNumber}`} data-case-take>{COPY.take}</Button> : null}</td>
            </tr>))}
        </Table>)}
      {q.data.total > q.data.items.length ? <p className="text-xs text-text-muted">Showing {q.data.items.length} of {q.data.total}, nearest deadline first.</p> : null}
    </div>
  );
}

export function TasksPage() {
  return <PlatformFrame crumbs={[{ label: COPY.title }]}><TasksBody /></PlatformFrame>;
}

function TasksBody() {
  const me = usePlatformStaff(), keys = me.keys, qc = useQueryClient();
  const [sp, setSp] = useSearchParams();
  const tabs = tabsFor(keys), asked = sp.get("tab") as Tab | null, tab: Tab = asked && tabs.includes(asked) ? asked : "mine";
  const set = (k: string, v: string | null) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }); };
  const list = useQueue(tab, sp, tab !== "cases");
  // Review r1 nit 7: every tab counts its whole list (no filter), the active one too.
  const counts = { mine: useCount("mine", true), unassigned: useCount("unassigned", tabs.includes("unassigned")) };
  const casesCount = useQuery({ queryKey: ["pf", "tasks", "cases"], enabled: tabs.includes("cases"), queryFn: async () => CaseQueue.parse(await staffApi("/platform/cases/unassigned")) });
  const [editing, setEditing] = React.useState<Task | null>(null);
  const [open, setOpen] = React.useState<Task | null>(null), opener = React.useRef<HTMLElement | null>(null);
  const [said, setSaid] = React.useState<{ tone: "ok" | "warn"; words: string } | null>(null), [busy, setBusy] = React.useState<string | null>(null);
  // Ticked tasks with the version ticked (review r1 I1, break r1 B1/M1): only rows still listed count, and a changed one is caught before bulk.
  const [picked, setPicked] = React.useState<Map<string, number>>(new Map());
  const h1 = React.useRef<HTMLHeadingElement>(null);
  // Break r1 M2: after an action the focus goes to the same row, else the row now in its place, else the heading.
  const focusAfter = React.useRef<{ id: string; index: number } | null>(null);
  /** A new tab starts with nothing ticked and nothing said. */
  const goTab = (t: Tab) => { setPicked(new Map()); setSaid(null); set("tab", t === "mine" ? null : t); };
  /** A filter change clears the ticks: bulk never reaches a row the filter hid. */
  const filter = (k: string, v: string | null) => { setPicked(new Map()); set(k, v); };
  const refresh = () => void qc.invalidateQueries({ queryKey: ["pf", "tasks"] });
  const act = async (t: Task, verb: "take" | "complete", words: string) => {
    setBusy(t.id); setSaid(null); focusAfter.current = { id: t.id, index: tasks.findIndex((x) => x.id === t.id) };
    try { await change(t, verb); setSaid({ tone: "ok", words }); }
    catch (e) { setSaid({ tone: "warn", words: refusal(e) }); }
    finally { setBusy(null); refresh(); }
  };
  const countFor = (t: Tab) => {
    const d = t === "cases" ? casesCount.data : counts[t].data;
    return d ? ` (${countOf(d.total, "totalCapped" in d ? d.totalCapped : undefined)})` : "";
  };
  const data = flat(list.data), items = data?.items ?? [], zone = data?.zone ?? "UTC", by = byColumn(tab, sp);
  const bulk = tab === "unassigned" && keys.includes(KEYS.bulk);
  const tasks = items.filter((i): i is Task => !isCaseItem(i));
  /** Review r1 nit 7: the tab counts the whole list; with a filter on, the line under the table says how many match. */
  // Review r2 nit: decided by the filters actually sent, so an unknown value in the address never claims a filter.
  // Fresh review nit: "Assigned by me" is a list, not a filter.
  const sent = queryOf(tab, sp); sent.delete("who");
  const filtered = tab !== "cases" && sent.size > 0;
  const shown = tasks.filter((t) => picked.has(t.id)).map((t) => t.id);
  React.useEffect(() => {
    const f = focusAfter.current;
    if (!f || list.isFetching) return;
    focusAfter.current = null;
    const opens = [...document.querySelectorAll<HTMLElement>("[data-task-row] [data-task-open]")];
    (document.querySelector<HTMLElement>(`[data-task-row="${CSS.escape(f.id)}"] [data-task-open]`) ?? opens[Math.min(f.index, opens.length - 1)] ?? h1.current)?.focus();
  }, [list.isFetching, list.data]);
  /** Show more: focus moves to the first row it added (the button may go away). Review r5 I1: focused by an effect once
   *  that row is drawn, not in one animation frame after the fetch (the rows may not be committed yet). */
  const moreFrom = React.useRef<number | null>(null);
  React.useEffect(() => {
    const n = moreFrom.current;
    if (n === null || list.isFetchingNextPage) return;
    const opens = document.querySelectorAll<HTMLElement>("[data-task-row] [data-task-open]");
    if (opens.length <= n && list.hasNextPage) return;
    moreFrom.current = null;
    (opens[n] ?? opens[opens.length - 1] ?? h1.current)?.focus();
  }, [tasks.length, list.isFetchingNextPage, list.hasNextPage]);
  const more = async () => { moreFrom.current = tasks.length; await list.fetchNextPage(); };
  const check = async () => {
    const r = await list.refetch(), now = new Map((flat(r.data)?.items ?? []).filter((i): i is Task => !isCaseItem(i)).map((t) => [t.id, t.version]));
    const moved = shown.filter((id) => now.get(id) !== picked.get(id));
    if (moved.length) setPicked((p) => { const n = new Map(p); for (const id of moved) n.delete(id); return n; });
    return moved;
  };
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4" data-tasks-page>
      <h1 ref={h1} tabIndex={-1} className="text-2xl font-semibold outline-none">{COPY.title}</h1>
      <div role="tablist" aria-label="Task lists" className="flex gap-1 overflow-x-auto border-b border-border [mask-image:linear-gradient(to_right,black_90%,transparent)] sm:[mask-image:none]">
        {tabs.map((t) => <button key={t} role="tab" type="button" aria-selected={t === tab} aria-controls="tasks-tab-panel" id={`tasks-tab-${t}`} data-tasks-tab={t}
          className={cn("min-h-11 whitespace-nowrap border-b-2 px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", t === tab ? "border-primary font-medium text-text" : "border-transparent text-text-muted hover:text-text")}
          onClick={() => goTab(t)}
          onKeyDown={(e) => { const i = tabs.indexOf(t), n = e.key === "ArrowRight" ? tabs[(i + 1) % tabs.length] : e.key === "ArrowLeft" ? tabs[(i - 1 + tabs.length) % tabs.length] : null; if (n) { e.preventDefault(); goTab(n); document.getElementById(`tasks-tab-${n}`)?.focus(); } }}
          tabIndex={t === tab ? 0 : -1}>{TAB_WORDS[t]}<span data-tasks-tab-count>{countFor(t)}</span></button>)}
      </div>
      <div role="tabpanel" id="tasks-tab-panel" aria-labelledby={`tasks-tab-${tab}`} className="flex flex-col gap-3">
        {tab === "cases" ? <CasesTab keys={keys} /> : <>
          <div className="flex flex-wrap items-end gap-3" data-tasks-filters>
            {tab === "mine" ? <div role="group" aria-label="Whose tasks" className="flex rounded-lg border border-border p-0.5">
              {(["to", "by"] as const).map((w) => { const on = (sp.get("who") ?? "to") === w; return <button key={w} type="button" aria-pressed={on} data-tasks-who={w} onClick={() => filter("who", w === "to" ? null : w)}
                className={cn("min-h-9 rounded-md px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", on ? "bg-primary/10 font-medium text-text-link" : "text-text-muted")}>{w === "to" ? COPY.to : COPY.by}</button>; })}
            </div> : null}
            <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={sp.get("due") === "today"} onChange={(e) => filter("due", e.target.checked ? "today" : null)} data-tasks-due-today />{COPY.dueToday}</label>
            <Field label="Priority"><Select value={sp.get("priority") ?? ""} onChange={(e) => filter("priority", e.target.value || null)} data-tasks-priority><option value="">Any</option>{PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_WORDS[p]}</option>)}</Select></Field>
            <Field label="On"><Select value={sp.get("on") ?? ""} onChange={(e) => filter("on", e.target.value || null)} data-tasks-on><option value="">Anything</option>{ON_CHOICES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select></Field>
            {tab === "mine" ? <Field label="Status"><Select value={sp.get("status") ?? ""} onChange={(e) => filter("status", e.target.value || null)} data-tasks-status><option value="">Open</option>{STATUS_CHOICES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select></Field> : null}
          </div>
          {said ? <Notice tone={said.tone} title={said.tone === "ok" ? "Done" : COPY.nothingChanged}><span data-tasks-said>{said.words}</span></Notice> : null}
          {bulk && shown.length ? <BulkBar ids={shown} canAssign={keys.includes(KEYS.assign)} check={check} onDone={(w, err) => {
              // Break r2 M2: the bar goes away after a bulk action; focus goes to the first ticked row, or the row now in its place.
              focusAfter.current = { id: shown[0]!, index: Math.max(0, tasks.findIndex((x) => x.id === shown[0])) }; setSaid(w ? { tone: "ok", words: w } : { tone: "warn", words: err ?? "" }); if (w) setPicked(new Map()); refresh(); }} /> : null}
          {list.isPending ? <Loading label="Loading tasks…" /> : list.isError ? <Notice tone="danger" title={COPY.loadFailed} action={<Button variant="link" size="sm" onClick={() => void list.refetch()}>Try again</Button>}>{list.error instanceof StaffApiError ? list.error.message : null}</Notice>
            : !items.length ? <p className="text-sm text-text-muted" data-tasks-empty>{filtered ? "No tasks match these filters." : tab === "unassigned" ? COPY.emptyUnassigned : by ? COPY.emptyMine : "No open task you gave someone."}</p> : <>
              {tab === "unassigned" && tasks.every((t) => actionsFor(keys, me.staffId, t).none) ? <p className="text-sm text-text-muted" data-task-view-only>{COPY.viewOnly}</p> : null}
              <Table label={TAB_WORDS[tab]} head={[...(bulk ? [<input key="all" type="checkbox" className="size-4" aria-label="Select all shown" checked={tasks.length > 0 && shown.length === tasks.length} onChange={(e) => setPicked(e.target.checked ? new Map(tasks.map((t) => [t.id, t.version])) : new Map())} data-task-pick-all />] : []), "Task", "On", "Due", "Priority", by ? "By" : "Assigned to", ""]}
                headClass={[...(bulk ? [undefined] : []), undefined, WIDE, WIDE, WIDE, WIDE, undefined]}>
                {items.map((i) => isCaseItem(i) ? <CaseItemRow key={i.id} c={i} pickCol={bulk} />
                  : <TaskRow key={i.id} by={by} t={i} zone={zone} me={me.staffId} keys={keys} busy={busy === i.id} picked={picked.has(i.id)}
                    pick={bulk ? (on) => setPicked((p) => { const n = new Map(p); if (on) n.set(i.id, i.version); else n.delete(i.id); return n; }) : undefined}
                    onOpen={(t, from) => { opener.current = from; setOpen(t); }} onTake={(t) => void act(t, "take", "You have this task now.")} onDone={(t) => void act(t, "complete", "Task done.")} />)}
              </Table>
              <p className="text-xs text-text-muted" data-tasks-zone>{filtered ? <span data-tasks-matching={data!.total}>{countOf(data!.total, data!.totalCapped)} {data!.total === 1 ? "task matches" : "tasks match"} these filters. </span> : null}{list.hasNextPage ? <span data-tasks-showing>Showing {items.length} of {countOf(data!.total, data!.totalCapped)}. </span> : ""}Times in {zoneName(zone)}.</p>
              {list.hasNextPage ? <Button variant="outline" size="sm" className={cn(BIG, "self-start")} busy={list.isFetchingNextPage} onClick={() => void more()} data-tasks-more>Show more</Button> : null}
            </>}
        </>}
      </div>
      <TaskPanel key={`${open?.id ?? "none"}:${open?.version ?? 0}`} task={open}
        onEdit={(t) => { setOpen(null); setEditing(t); }}
        onReload={async () => { if (!open) return; try { setOpen(Task.parse(await staffApi(`/platform/tasks/${encodeURIComponent(open.id)}`))); } catch (e) { if (e instanceof StaffApiError && e.status === 404) setOpen(null); else throw e; } finally { refresh(); } }} me={me.staffId} keys={keys} zone={zone} onClose={() => setOpen(null)} returnFocus={() => opener.current?.isConnected ? opener.current : document.querySelector<HTMLElement>("[data-tasks-page] h1")}
        onChanged={(w) => { if (w) { setSaid({ tone: "ok", words: w }); if (open) focusAfter.current = { id: open.id, index: tasks.findIndex((x) => x.id === open.id) }; } refresh(); }} />
      {editing ? <AddTaskDialog open task={editing} zone={editing.dueZone ?? zone} me={me.staffId} keys={keys} onClose={() => setEditing(null)}
        returnFocus={() => document.querySelector<HTMLElement>(`[data-task-row="${CSS.escape(editing.id)}"] [data-task-open]`) ?? h1.current}
        onSaved={(t, w) => { setEditing(null); setSaid({ tone: "ok", words: w }); focusAfter.current = { id: t.id, index: tasks.findIndex((x) => x.id === t.id) }; refresh(); }} /> : null}
    </div>
  );
}
