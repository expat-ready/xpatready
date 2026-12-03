// PF-29f part p4 (concept screens/tk-tasks/concept.md r2.1 S1-S3, S7, S8; BR-1 to BR-8, BR-14; P-806; R1.75): the Tasks page,
// /tasks in PlatformFrame. Tabs My Tasks · Unassigned tasks · Unassigned cases, each drawn only for its keys (BR-4, BR-7);
// "Assigned to me / by me", "Due today or overdue" and the priority and status filters; the table (Task · On · Due ·
// Priority · Assigned to · action); the bulk bar on Unassigned tasks (`:bulk`, all or nothing, BR-6); Take it (first wins,
// the loser reads the winner's name, BR-5); one task opens in a side panel (BR-10). The tab and filters live in the address,
// so Home's "see all" opens the same set (BR-11). Times in my office zone, named once below the table (BR-2).
import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Field, Input, Notice, Select, Table } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { Loading } from "@/modules/front-office/sales/loading";
import { PlatformFrame, usePlatformStaff } from "../frame";
import { staffApi, StaffApiError } from "../session";
import { actionsFor, CaseQueue, COPY, countOf, dueWords, isCaseItem, KEYS, Page, PRIORITIES, PRIORITY_WORDS, STATUS_WORDS, tabsFor, zoneName, type CaseItem, type Tab, type Task } from "./contract";
import { change, OnCell, peopleQuery, refusal, TaskPanel } from "./task-panel";

const TAB_WORDS: Record<Tab, string> = { mine: COPY.mine, unassigned: COPY.unassigned, cases: COPY.cases };
const BIG = "min-h-11 sm:min-h-8";   // S7, UXL-09: 44 px targets at phone width

function useQueue(tab: Tab, sp: URLSearchParams, enabled: boolean) {
  const q = new URLSearchParams();
  if (tab === "mine" && sp.get("who") === "by") q.set("who", "by");
  if (sp.get("due") === "today") q.set("window", "OVERDUE,TODAY");
  if (sp.get("priority")) q.set("priority", sp.get("priority")!);
  if (tab === "mine" && sp.get("status")) q.set("status", sp.get("status")!);
  q.set("limit", "100");
  const path = `/platform/tasks/${tab === "mine" ? "mine" : "unassigned"}?${q}`;
  return useQuery({ queryKey: ["pf", "tasks", "list", path], enabled, queryFn: async () => Page.parse(await staffApi(path)) });
}

function TaskRow({ t, zone, me, keys, pick, picked, onOpen, onTake, onDone, busy }: { t: Task; zone: string; me: string; keys: readonly string[]; pick?: (on: boolean) => void; picked?: boolean;
  onOpen: (t: Task, from: HTMLElement) => void; onTake: (t: Task) => void; onDone: (t: Task) => void; busy: boolean }) {
  const a = actionsFor(keys, me, t), overdue = t.window === "OVERDUE";
  return (
    <tr data-task-row={t.id} data-task-window={t.window}>
      {pick ? <td><input type="checkbox" className="size-4" checked={!!picked} onChange={(e) => pick(e.target.checked)} aria-label={`Select ${t.title}`} data-task-pick /></td> : null}
      <td className="min-w-48"><button type="button" className="text-left font-medium text-text-link underline-offset-2 [overflow-wrap:anywhere] hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={(e) => onOpen(t, e.currentTarget)} data-task-open>{t.title}</button>
        {t.status !== "OPEN" && t.status !== "IN_PROGRESS" ? <span className="ml-2 text-xs text-text-muted">{STATUS_WORDS[t.status]}</span> : null}</td>
      <td><OnCell task={t} /></td>
      <td className={cn("whitespace-nowrap", overdue && "font-medium text-text-danger")} data-task-due>{overdue ? <span>Overdue · </span> : null}{dueWords(t.dueAt, t.dueZone, zone)}</td>
      <td>{PRIORITY_WORDS[t.priority] ?? t.priority}</td>
      <td>{t.assignee ? `${t.assignee.status === "ACTIVE" ? "" : "(Inactive) "}${t.assignee.name}` : "Unassigned"}</td>
      <td className="whitespace-nowrap text-right">
        {a.take ? <Button size="sm" variant="outline" className={BIG} busy={busy} onClick={() => onTake(t)} aria-label={`${COPY.take}: ${t.title}`} data-task-take>{COPY.take}</Button>
          : a.done ? <Button size="sm" variant="outline" className={BIG} busy={busy} onClick={() => onDone(t)} aria-label={`${COPY.done}: ${t.title}`} data-task-done>{COPY.done}</Button> : null}
      </td>
    </tr>
  );
}

function CaseItemRow({ c, pickCol }: { c: CaseItem; pickCol: boolean }) {
  return (
    <tr data-task-case-item={c.id}>{pickCol ? <td /> : null}
      <td className="font-medium [overflow-wrap:anywhere]">{c.title}</td><td><a href={c.host.url} className="text-text-link underline-offset-2 hover:underline">{c.host.label}</a></td>
      <td>{c.windowWord}</td><td /><td>You (case officer)</td>
      <td className="text-right"><a href={c.action.url} className="text-sm text-text-link underline">{c.action.label}</a></td>
    </tr>
  );
}

function BulkBar({ ids, onDone }: { ids: string[]; onDone: (said: string | null, error?: string) => void }) {
  const people = useQuery(peopleQuery(true));
  const [to, setTo] = React.useState(""), [prio, setPrio] = React.useState(""), [date, setDate] = React.useState(""), [busy, setBusy] = React.useState<string | null>(null);
  const go = async (name: string, json: Record<string, unknown>, said: string) => {
    setBusy(name);
    try { const r = await staffApi<{ changed: number }>("/platform/tasks/bulk", { method: "POST", json: { ...json, ids } }); onDone(`${said} (${r.changed} ${r.changed === 1 ? "task" : "tasks"}).`); }
    catch (e) { onDone(null, refusal(e)); }
    finally { setBusy(null); }
  };
  return (
    <div role="group" aria-label="Change the selected tasks" className="flex flex-wrap items-end gap-2 rounded-xl border border-border bg-surface px-3 py-2" data-task-bulk>
      <p className="self-center text-sm font-medium" data-task-bulk-count>{ids.length} selected</p>
      <Field label="Assign to"><span className="flex gap-1"><Select value={to} onChange={(e) => setTo(e.target.value)} data-task-bulk-to><option value="">Choose…</option>{(people.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
        <Button size="sm" variant="outline" disabled={!to} busy={busy === "to"} onClick={() => void go("to", { action: "reassign", assigneeStaffId: to }, "Assigned")} data-task-bulk-assign>Assign</Button></span></Field>
      <Field label="Priority"><span className="flex gap-1"><Select value={prio} onChange={(e) => setPrio(e.target.value)}><option value="">Choose…</option>{PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_WORDS[p]}</option>)}</Select>
        <Button size="sm" variant="outline" disabled={!prio} busy={busy === "prio"} onClick={() => void go("prio", { action: "reprioritise", priority: prio }, "Priority changed")}>Set</Button></span></Field>
      <Field label="Due date"><span className="flex gap-1"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-40" />
        <Button size="sm" variant="outline" disabled={!date} busy={busy === "date"} onClick={() => void go("date", { action: "reschedule", due: { date } }, "Due date set")}>Set</Button></span></Field>
      <Button size="sm" variant="outline" busy={busy === "done"} onClick={() => void go("done", { action: "complete" }, "Marked done")} data-task-bulk-done>Mark done</Button>
    </div>
  );
}

function CasesTab({ keys }: { keys: readonly string[] }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["pf", "tasks", "cases"], queryFn: async () => CaseQueue.parse(await staffApi("/platform/cases/unassigned")) });
  const [busy, setBusy] = React.useState<string | null>(null), [said, setSaid] = React.useState<{ tone: "ok" | "warn"; words: string } | null>(null);
  const take = async (id: string, n: string) => {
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
      {said ? <Notice tone={said.tone} title={said.tone === "ok" ? "Done" : COPY.nothingChanged}><span data-case-said>{said.words}</span></Notice> : null}
      {!q.data.items.length ? <p className="text-sm text-text-muted" data-cases-empty>{COPY.emptyCases}</p> : (
        <Table head={["Case", "Client", "Next deadline", "Opened", ""]} label="Unassigned cases">
          {q.data.items.map((c) => (
            <tr key={c.id} data-case-row={c.id}>
              <td><a href={`/cases/${c.id}`} className="whitespace-nowrap font-medium tabular-nums text-text-link underline-offset-2 hover:underline">{c.caseNumber}</a></td>
              <td className="[overflow-wrap:anywhere]">{c.client || "—"}</td>
              <td className="whitespace-nowrap">{c.deadline ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(c.deadline)) : "None set"}</td>
              <td className="whitespace-nowrap">{new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(c.openedAt))}</td>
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
  const counts = { mine: useQueue("mine", new URLSearchParams(), tab !== "mine"), unassigned: useQueue("unassigned", new URLSearchParams(), tabs.includes("unassigned") && tab !== "unassigned") };
  const casesCount = useQuery({ queryKey: ["pf", "tasks", "cases"], enabled: tabs.includes("cases"), queryFn: async () => CaseQueue.parse(await staffApi("/platform/cases/unassigned")) });
  const [open, setOpen] = React.useState<Task | null>(null), opener = React.useRef<HTMLElement | null>(null);
  const [said, setSaid] = React.useState<{ tone: "ok" | "warn"; words: string } | null>(null), [busy, setBusy] = React.useState<string | null>(null);
  const [picked, setPicked] = React.useState<Set<string>>(new Set());
  /** A new tab starts with nothing ticked and nothing said. */
  const goTab = (t: Tab) => { setPicked(new Set()); setSaid(null); set("tab", t === "mine" ? null : t); };
  const refresh = () => void qc.invalidateQueries({ queryKey: ["pf", "tasks"] });
  const act = async (t: Task, verb: "take" | "complete", words: string) => {
    setBusy(t.id); setSaid(null);
    try { await change(t, verb); setSaid({ tone: "ok", words }); }
    catch (e) { setSaid({ tone: "warn", words: refusal(e) }); }
    finally { setBusy(null); refresh(); }
  };
  const countFor = (t: Tab) => {
    const d = t === tab && t !== "cases" ? list.data : t === "cases" ? casesCount.data : counts[t as "mine" | "unassigned"].data;
    return d ? ` (${countOf(d.total, "totalCapped" in d ? d.totalCapped : undefined)})` : "";
  };
  const items = list.data?.items ?? [], zone = list.data?.zone ?? "UTC";
  const bulk = tab === "unassigned" && keys.includes(KEYS.bulk);
  const tasks = items.filter((i): i is Task => !isCaseItem(i));
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4" data-tasks-page>
      <h1 tabIndex={-1} className="text-2xl font-semibold outline-none">{COPY.title}</h1>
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
              {(["to", "by"] as const).map((w) => { const on = (sp.get("who") ?? "to") === w; return <button key={w} type="button" aria-pressed={on} data-tasks-who={w} onClick={() => set("who", w === "to" ? null : w)}
                className={cn("min-h-9 rounded-md px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", on ? "bg-primary/10 font-medium text-text-link" : "text-text-muted")}>{w === "to" ? COPY.to : COPY.by}</button>; })}
            </div> : null}
            <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={sp.get("due") === "today"} onChange={(e) => set("due", e.target.checked ? "today" : null)} data-tasks-due-today />{COPY.dueToday}</label>
            <Field label="Priority"><Select value={sp.get("priority") ?? ""} onChange={(e) => set("priority", e.target.value || null)} data-tasks-priority><option value="">Any</option>{PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_WORDS[p]}</option>)}</Select></Field>
            {tab === "mine" ? <Field label="Status"><Select value={sp.get("status") ?? ""} onChange={(e) => set("status", e.target.value || null)} data-tasks-status><option value="">Open</option><option value="COMPLETED">Done</option><option value="CANCELLED">Cancelled</option><option value="OPEN,IN_PROGRESS,COMPLETED,CANCELLED">All</option></Select></Field> : null}
          </div>
          {said ? <Notice tone={said.tone} title={said.tone === "ok" ? "Done" : COPY.nothingChanged}><span data-tasks-said>{said.words}</span></Notice> : null}
          {bulk && picked.size ? <BulkBar ids={[...picked]} onDone={(w, err) => { setSaid(w ? { tone: "ok", words: w } : { tone: "warn", words: err ?? "" }); if (w) setPicked(new Set()); refresh(); }} /> : null}
          {list.isPending ? <Loading label="Loading tasks…" /> : list.isError ? <Notice tone="danger" title={COPY.loadFailed} action={<Button variant="link" size="sm" onClick={() => void list.refetch()}>Try again</Button>}>{list.error instanceof StaffApiError ? list.error.message : null}</Notice>
            : !items.length ? <p className="text-sm text-text-muted" data-tasks-empty>{tab === "mine" ? COPY.emptyMine : COPY.emptyUnassigned}</p> : <>
              {tab === "unassigned" && tasks.every((t) => actionsFor(keys, me.staffId, t).none) ? <p className="text-sm text-text-muted" data-task-view-only>{COPY.viewOnly}</p> : null}
              <Table label={TAB_WORDS[tab]} head={[...(bulk ? [<input key="all" type="checkbox" className="size-4" aria-label="Select all shown" checked={tasks.length > 0 && picked.size === tasks.length} onChange={(e) => setPicked(e.target.checked ? new Set(tasks.map((t) => t.id)) : new Set())} data-task-pick-all />] : []), "Task", "On", "Due", "Priority", "Assigned to", ""]}>
                {items.map((i) => isCaseItem(i) ? <CaseItemRow key={i.id} c={i} pickCol={bulk} />
                  : <TaskRow key={i.id} t={i} zone={zone} me={me.staffId} keys={keys} busy={busy === i.id} picked={picked.has(i.id)}
                    pick={bulk ? (on) => setPicked((p) => { const n = new Set(p); if (on) n.add(i.id); else n.delete(i.id); return n; }) : undefined}
                    onOpen={(t, from) => { opener.current = from; setOpen(t); }} onTake={(t) => void act(t, "take", "You have this task now.")} onDone={(t) => void act(t, "complete", "Task done.")} />)}
              </Table>
              <p className="text-xs text-text-muted" data-tasks-zone>{list.data!.total > items.length ? `Showing ${items.length} of ${countOf(list.data!.total, list.data!.totalCapped)}. ` : ""}Times in {zoneName(zone)}.</p>
            </>}
        </>}
      </div>
      <TaskPanel key={open?.id ?? "none"} task={open} me={me.staffId} keys={keys} zone={zone} onClose={() => setOpen(null)} returnFocus={() => opener.current?.isConnected ? opener.current : document.querySelector<HTMLElement>("[data-tasks-page] h1")}
        onChanged={(w) => { if (w) setSaid({ tone: "ok", words: w }); refresh(); }} />
    </div>
  );
}
