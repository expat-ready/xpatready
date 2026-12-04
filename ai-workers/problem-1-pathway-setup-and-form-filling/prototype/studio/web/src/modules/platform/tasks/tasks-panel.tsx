// PF-29f part p5 (concept S4, BR-9; BR-3, BR-8, BR-10): the Tasks panel on a lead, prospect, client or case page. The
// record's tasks this person may read (GET /api/platform/tasks/on): open first (due first, no date last), then done and
// cancelled, folded; a prospect lists every task on its person, lead-time ones naming their lead. Done on each row a person
// may finish; a title opens the task's side panel (p4's TaskPanel: Edit…, Reassign…, Cancel…); Add a task (`:create`) opens
// the dialog with the record and its office zone filled in. On the case pages (the Studio's simulated person) it reads with
// the firm staff sign-in and offers it inline when there is none, as the Decision panel does.
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Notice } from "@/components/ui/controls";
import { Skeleton } from "@/components/ui/skeleton";
import { FoldOut } from "@/components/fold-out";
import { cn } from "@/lib/utils";
import { SignInCard } from "../frame";
import { staffApi, StaffApiError, useMe, useStaffToken } from "../session";
import { actionsFor, COPY, dueWords, KEYS, OnRecord, PRIORITY_WORDS, splitOpen, STATUS_WORDS, Task, zoneName, type Record0 } from "./contract";
import { change, OnCell, refusal, TaskPanel } from "./task-panel";
import { AddTaskDialog } from "./add-task-dialog";

const pathOf = (r: Record0) => `/platform/tasks/on?${new URLSearchParams({ type: r.type, id: r.id, ...(r.contextType && r.contextId ? { contextType: r.contextType, contextId: r.contextId } : {}) })}`;

function Row({ t, me, keys, zone, here, busy, onOpen, onDone }: { t: Task; me: string; keys: readonly string[]; zone: string; /** This record's own label: another context is named. */ here: string;
  busy: boolean; onOpen: (t: Task, from: HTMLElement) => void; onDone: (t: Task) => void }) {
  const a = actionsFor(keys, me, t), overdue = t.window === "OVERDUE", open = t.status === "OPEN" || t.status === "IN_PROGRESS";
  const elsewhere = t.host !== "RESTRICTED" && t.host.label !== here;
  return (
    <li className="flex flex-wrap items-start gap-x-3 gap-y-1 py-2" data-record-task={t.id}>
      <div className="min-w-0 flex-1">
        <button type="button" className="text-left text-sm font-medium text-text-link underline-offset-2 [overflow-wrap:anywhere] hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          onClick={(e) => onOpen(t, e.currentTarget)} data-record-task-open>{t.title}</button>
        <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-text-muted">
          {open ? <span className={cn(overdue && "font-medium text-text-danger")} data-record-task-due>{overdue ? "Overdue · " : ""}{dueWords(t.dueAt, t.dueZone, zone)}</span> : <span>{STATUS_WORDS[t.status] ?? t.status}</span>}
          {open ? <span>{PRIORITY_WORDS[t.priority] ?? t.priority}</span> : null}
          <span>{t.assignee ? `${t.assignee.status === "ACTIVE" ? "" : "(Inactive) "}${t.assignee.name}` : "Unassigned"}</span>
          {elsewhere || t.host === "RESTRICTED" ? <span data-record-task-context>On <OnCell task={t} /></span> : null}
        </p>
      </div>
      {open && a.done ? <Button size="sm" variant="outline" className="min-h-11 lg:min-h-8" busy={busy} onClick={() => onDone(t)} aria-label={`${COPY.done}: ${t.title}`} data-record-task-done>{COPY.done}</Button> : null}
    </li>
  );
}

export function TasksPanel({ record }: { /** The record; null while the page cannot name it (nothing drawn). */ record: Record0 | null }) {
  const token = useStaffToken(), me = useMe(), qc = useQueryClient();
  const key = ["pf", "tasks", "on", record ? pathOf(record) : "", token];
  const q = useQuery({ queryKey: key, enabled: !!record && !!token, retry: false, queryFn: async () => OnRecord.parse(await staffApi(pathOf(record!))) });
  const keys = me.data?.keys ?? [], staffId = me.data?.staffId ?? "";
  const [open, setOpen] = React.useState<Task | null>(null), [adding, setAdding] = React.useState(false), [editing, setEditing] = React.useState<Task | null>(null);
  const [said, setSaid] = React.useState<{ tone: "ok" | "warn"; words: string } | null>(null), [busy, setBusy] = React.useState<string | null>(null);
  const opener = React.useRef<HTMLElement | null>(null), heading = React.useRef<HTMLHeadingElement>(null), addButton = React.useRef<HTMLButtonElement>(null);
  /** After a change, focus goes to the same task's title, else the panel's heading (WCAG 2.4.3). */
  const focusAfter = React.useRef<string | null>(null);
  React.useEffect(() => {
    const id = focusAfter.current;
    if (!id || q.isFetching) return;
    focusAfter.current = null;
    // Break p5a r1 M3: a task that moved into the folded "Done and cancelled" list cannot take focus: the heading does.
    const el = document.querySelector<HTMLElement>(`[data-record-task="${CSS.escape(id)}"] [data-record-task-open]`);
    (el && el.checkVisibility() ? el : heading.current)?.focus();
  }, [q.isFetching, q.data]);
  const refresh = () => qc.invalidateQueries({ queryKey: ["pf", "tasks"] });
  const done = async (t: Task) => {
    setBusy(t.id); setSaid(null); focusAfter.current = t.id;
    try { await change(t, "complete"); setSaid({ tone: "ok", words: "Task done." }); }
    catch (e) { setSaid({ tone: "warn", words: refusal(e) }); }
    finally { setBusy(null); void refresh(); }
  };
  if (!record) return null;
  const zone = q.data?.zone ?? "UTC", recordZone = q.data?.record.zone ?? zone, label = q.data?.record.label ?? "";
  const { open: openTasks, closed } = splitOpen(q.data?.items ?? []);
  const mayAdd = keys.includes(KEYS.create);
  return (
    <section aria-labelledby="record-tasks-h" className="rounded-xl border border-border bg-surface-raised" data-record-tasks>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-3">
        <h2 id="record-tasks-h" ref={heading} tabIndex={-1} className="text-base font-semibold outline-none">Tasks{q.data ? <span className="font-normal text-text-muted" data-record-tasks-count> · {openTasks.length} open</span> : null}</h2>
        {token && mayAdd && q.data ? <Button ref={addButton} size="sm" variant="outline" className="ml-auto min-h-11 lg:min-h-8" onClick={() => { setSaid(null); setAdding(true); }} data-record-task-add>Add a task</Button> : null}
      </header>
      <div className="px-4 py-2">
        {!token ? <div className="space-y-3 py-2" data-record-tasks-no-session><p className="text-sm text-text-muted">Sign in as firm staff to see and add tasks.</p><SignInCard embedded /></div>
          : q.isLoading || me.isLoading ? <Skeleton className="my-2 h-16 w-full" />
            : q.isError ? <Notice tone="danger" title={q.error instanceof StaffApiError && q.error.status === 404 ? "You cannot see this record's tasks" : COPY.loadFailed}
                action={q.error instanceof StaffApiError && q.error.status === 404 ? undefined : <Button variant="link" size="sm" onClick={() => void q.refetch()}>Try again</Button>} />
              : <>
                {said ? <Notice tone={said.tone} title={said.tone === "ok" ? "Saved" : COPY.nothingChanged} className="my-2"><span data-record-tasks-said>{said.words}</span></Notice> : null}
                {!openTasks.length ? <p className="py-2 text-sm text-text-muted" data-record-tasks-empty>No open task on this record.{mayAdd ? " Add one for what needs doing next." : ""}</p>
                  : <ul className="divide-y divide-border" aria-label="Open tasks">{openTasks.map((t) => <Row key={t.id} t={t} me={staffId} keys={keys} zone={zone} here={label} busy={busy === t.id}
                      onOpen={(x, from) => { opener.current = from; setOpen(x); }} onDone={(x) => void done(x)} />)}</ul>}
                {openTasks.length && openTasks.every((t) => actionsFor(keys, staffId, t).none) && !mayAdd ? <p className="py-1 text-xs text-text-muted" data-record-tasks-view-only>{COPY.viewOnly}</p> : null}
                {closed.length ? <FoldOut className="mt-1 border-t border-border py-2" data-record-tasks-closed summaryClassName="text-sm text-text-muted" summary={`Done and cancelled (${closed.length})`}>
                  <ul className="divide-y divide-border" aria-label="Done and cancelled tasks">{closed.map((t) => <Row key={t.id} t={t} me={staffId} keys={keys} zone={zone} here={label} busy={false}
                    onOpen={(x, from) => { opener.current = from; setOpen(x); }} onDone={() => undefined} />)}</ul>
                </FoldOut> : null}
                <p className="py-1 text-xs text-text-muted">{q.data!.more ? "Showing the first 200 tasks. " : ""}Times in {zoneName(zone)}.</p>
              </>}
      </div>
      <TaskPanel key={`${open?.id ?? "none"}:${open?.version ?? 0}`} task={open} me={staffId} keys={keys} zone={zone} onClose={() => setOpen(null)}
        returnFocus={() => (opener.current?.isConnected ? opener.current : heading.current)}
        onEdit={(t) => { setOpen(null); setEditing(t); }}
        onReload={async () => { if (!open) return; try { setOpen(Task.parse(await staffApi(`/platform/tasks/${encodeURIComponent(open.id)}`))); } catch (e) { if (e instanceof StaffApiError && e.status === 404) setOpen(null); else throw e; } finally { void refresh(); } }}
        onChanged={(w) => { if (w) { setSaid({ tone: "ok", words: w }); if (open) focusAfter.current = open.id; } void refresh(); }} />
      {adding ? <AddTaskDialog open record={record} zone={recordZone} me={staffId} keys={keys} onClose={() => setAdding(false)} returnFocus={() => addButton.current}
        onSaved={(t, w) => { setAdding(false); setSaid({ tone: "ok", words: w }); focusAfter.current = t.id; void refresh(); }} /> : null}
      {editing ? <AddTaskDialog open task={editing} zone={editing.dueZone ?? recordZone} me={staffId} keys={keys} onClose={() => setEditing(null)}
        returnFocus={() => document.querySelector<HTMLElement>(`[data-record-task="${CSS.escape(editing.id)}"] [data-record-task-open]`) ?? heading.current}
        onSaved={(t, w) => { setEditing(null); setSaid({ tone: "ok", words: w }); focusAfter.current = t.id; void refresh(); }} /> : null}
    </section>
  );
}
