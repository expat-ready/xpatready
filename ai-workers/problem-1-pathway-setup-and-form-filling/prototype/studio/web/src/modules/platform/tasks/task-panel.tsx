// PF-29f part p4 (concept S8, BR-8, BR-10): one task in a side panel: its details, On (or "Restricted", BR-3), due, priority,
// who has it, who made it and when, and the actions BR-8 allows (Done, Reopen, Take it, Reassign…, Cancel task… with a
// reason). Every change sends the version read; the server's refusal is said in its words (a lost race names the winner).
import * as React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button, Field, Input, Notice, Panel, Select } from "@/components/ui/controls";
import { staffApi, StaffApiError } from "../session";
import { actionsFor, COPY, dueWords, People, PRIORITY_WORDS, STATUS_WORDS, type Task } from "./contract";

export const peopleQuery = (enabled: boolean) => ({ queryKey: ["pf", "tasks", "people"], enabled, staleTime: 60_000,
  queryFn: async () => People.parse(await staffApi("/platform/tasks/people")).people });
/** One change to a task: the route and its body, the version read included. */
export const change = (t: Pick<Task, "id" | "version">, verb: "complete" | "reopen" | "take" | "assign" | "cancel", extra: Record<string, unknown> = {}) =>
  staffApi<Task>(`/platform/tasks/${encodeURIComponent(t.id)}/${verb}`, { method: "POST", json: verb === "take" ? undefined : { version: t.version, ...extra } });
export const refusal = (e: unknown) => (e instanceof StaffApiError ? e.message : "Could not reach the server. Try again.");

export function OnCell({ task }: { task: Task }) {
  if (task.host === "RESTRICTED") return <span className="text-text-muted" title={COPY.restrictedTip} data-task-restricted>{COPY.restricted}</span>;
  // Break r1 m5: an in-app link (no full reload); the firm itself is no page to open.
  return <span className="inline-flex flex-wrap items-center gap-1">{task.hostType === "firm" || task.host.url === "/tasks" ? <span>{task.host.label}</span>
    : <Link to={task.host.url} className="inline-flex min-h-6 items-center text-text-link underline-offset-2 hover:underline">{task.host.label}</Link>}
    {task.host.typeLabel ? <span className="text-xs text-text-muted">{task.host.typeLabel}</span> : null}</span>;
}

const focusOn = (sel: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(sel)?.focus());

export function TaskPanel({ task, me, keys, zone, onClose, onChanged, onReload, onEdit, returnFocus }: { task: Task | null; me: string; keys: readonly string[]; zone: string; onClose: () => void;
  /** Part p5 (BR-8): Edit… (title, due, priority, category, details) in the Add a task form; drawn for `:edit` on an open task. */ onEdit?: (t: Task) => void;
  /** Break r2 m3: after a 409, read the task again in place. */ onReload: () => Promise<void>;
  onChanged: (said?: string) => void; returnFocus?: () => HTMLElement | null }) {
  const a = task ? actionsFor(keys, me, task) : null;
  const people = useQuery(peopleQuery(!!a?.reassign));
  const [busy, setBusy] = React.useState<string | null>(null), [error, setError] = React.useState<{ words: string; stale: boolean } | null>(null), [toError, setToError] = React.useState<string | null>(null);
  const [to, setTo] = React.useState(""), [why, setWhy] = React.useState(""), [cancelling, setCancelling] = React.useState(false), [whyError, setWhyError] = React.useState<string | null>(null);
  if (!task || !a) return null;
  const run = async (name: string, go: () => Promise<unknown>, said: string) => {
    setBusy(name); setError(null); setWhyError(null); setToError(null);
    try { await go(); onChanged(said); onClose(); }
    catch (e) {
      // Review r1 I3: a refusal that names a field is said on that field (the reason, the person), not in a top notice.
      const field = e instanceof StaffApiError ? (e.field("reason") ?? e.field("assigneeStaffId")) : null;
      // Fresh break m4: focus goes to the field that is wrong.
      if (field && e instanceof StaffApiError && e.field("reason")) { setWhyError(field); focusOn("[data-task-panel-why]"); }
      else if (field) { setToError(field); focusOn("[data-task-panel-to]"); void people.refetch(); }
      else setError({ words: refusal(e), stale: e instanceof StaffApiError && e.status === 409 });
      if (e instanceof StaffApiError && e.status === 409) onChanged();
    }
    finally { setBusy(null); }
  };
  const cancel = () => {
    if (!why.trim()) { setWhyError("Give a reason for cancelling"); focusOn("[data-task-panel-why]"); return; }
    void run("cancel", () => change(task, "cancel", { reason: why }), "Task cancelled.");
  };
  const row = (label: string, value: React.ReactNode) => <div className="grid grid-cols-[8rem_1fr] gap-2 py-1"><dt className="text-text-muted">{label}</dt><dd className="min-w-0 [overflow-wrap:anywhere]">{value}</dd></div>;
  return (
    <Panel open onOpenChange={(o) => { if (!o) onClose(); }} title={task.title} returnFocus={returnFocus} badge={<span className="text-xs text-text-muted">{STATUS_WORDS[task.status] ?? task.status}</span>}
      footer={<><Button variant="ghost" onClick={onClose}>Close</Button><span className="flex flex-wrap gap-2">
        {a.take ? <Button busy={busy === "take"} onClick={() => void run("take", () => change(task, "take"), "You have this task now.")} data-task-panel-take>{COPY.take}</Button> : null}
        {onEdit && a.cancel ? <Button variant="outline" onClick={() => onEdit(task)} data-task-panel-edit>Edit…</Button> : null}
        {a.reopen ? <Button variant="outline" busy={busy === "reopen"} onClick={() => void run("reopen", () => change(task, "reopen"), "Task reopened.")}>{COPY.reopen}</Button> : null}
        {a.done ? <Button variant={a.take ? "outline" : undefined} busy={busy === "done"} onClick={() => void run("done", () => change(task, "complete"), "Task done.")} data-task-panel-done>{COPY.done}</Button> : null}
      </span></>}>
      <div data-task-panel={task.id}>
        {error ? <Notice tone="warn" title={COPY.nothingChanged} className="mb-3"
          action={error.stale ? <Button variant="link" size="sm" onClick={() => void onReload().catch((e) => setError({ words: refusal(e), stale: false }))} data-task-panel-reload>Reload</Button> : undefined}><span data-task-panel-error>{error.words}</span></Notice> : null}
        <dl className="text-sm">
          {row("On", <OnCell task={task} />)}
          {/* Fresh break m2: the panel says Overdue as the row does. */}
          {row("Due", task.window === "OVERDUE" ? <span className="font-medium text-text-danger">Overdue · {dueWords(task.dueAt, task.dueZone, zone)}</span> : dueWords(task.dueAt, task.dueZone, zone))}
          {row("Priority", PRIORITY_WORDS[task.priority] ?? task.priority)}
          {row("Assigned to", task.assignee ? `${task.assignee.status === "ACTIVE" ? "" : "(Inactive) "}${task.assignee.name}` : "Unassigned")}
          {task.category ? row("Category", task.category) : null}
          {row("Created", `${task.createdByPerson ? `by ${task.createdByPerson.status === "ACTIVE" ? "" : "(Inactive) "}${task.createdByPerson.name}, ` : ""}${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: zone }).format(new Date(task.createdAt))}`)}
          {task.cancelReason ? row("Why cancelled", task.cancelReason) : null}
        </dl>
        {task.description ? <p className="mt-3 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{task.description}</p> : null}
        {a.reassign ? (
          <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-border pt-3">
            <Field label={task.assignee ? "Reassign to" : "Assign to"} className="min-w-48 flex-1" error={toError}>
              <Select value={to} onChange={(e) => { setTo(e.target.value); setToError(null); }} data-task-panel-to>
                <option value="">Choose a colleague…</option>
                {(people.data ?? []).filter((p) => p.id !== task.assignee?.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                {task.assignee ? <option value="none">No one (Unassigned)</option> : null}
              </Select>
            </Field>
            <Button variant="outline" disabled={!to} busy={busy === "assign"} data-task-panel-assign
              onClick={() => void run("assign", () => change(task, "assign", { assigneeStaffId: to === "none" ? null : to }), task.assignee ? "Task reassigned." : "Task assigned.")}>{task.assignee ? COPY.reassign.replace("…", "") : "Assign"}</Button>
          </div>) : null}
        {a.cancel ? (cancelling
          ? <div className="mt-4 border-t border-border pt-3"><Field label={COPY.cancelWhy} hint="One line, up to 500 characters." error={whyError}><Input value={why} maxLength={500} onChange={(e) => { setWhy(e.target.value); setWhyError(null); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); cancel(); } }} data-task-panel-why /></Field>
            <div className="mt-2 flex gap-2"><Button variant="outline" busy={busy === "cancel"} onClick={cancel} data-task-panel-cancel-send>Cancel task</Button><Button variant="ghost" onClick={() => setCancelling(false)}>Keep it</Button></div></div>
          : <Button variant="link" className="mt-4 px-0" onClick={() => setCancelling(true)} data-task-panel-cancel>{COPY.cancel}</Button>) : null}
        {a.none ? <p className="mt-4 text-sm text-text-muted" data-task-view-only>{COPY.viewOnly}</p> : null}
      </div>
    </Panel>
  );
}
