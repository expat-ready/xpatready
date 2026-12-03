// PF-29f part p5 (concept S4, BR-9; BR-8's Edit…): Add a task on a record, and Edit… of one task: one form for both.
// What needs doing (1-200), an optional due date (typed "22 Nov", "2026-11-22" or "22/11/2026", UXL-13) and time in the
// record's office zone, named; who has it (people who can assign: any active colleague who sees tasks, or Unassigned;
// others: themselves or Unassigned, PF-29b's rule); priority (Medium by default); an optional category with suggestions;
// optional details (up to 5,000). The server's refusal of a field is said on that field, focus on it.
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Field, Input, Notice, Select, Textarea } from "@/components/ui/controls";
import { staffApi, StaffApiError } from "../session";
import { CATEGORY_SUGGESTIONS, dayWords, KEYS, parseDay, parseTime, PRIORITIES, PRIORITY_WORDS, Task, todayIn, zoneName, type Record0 } from "./contract";
import { peopleQuery, refusal } from "./task-panel";

const TITLE_WORDS = "Write what needs doing (up to 200 characters)";
type Form = { title: string; day: string; time: string; to: string; priority: string; category: string; details: string };
type Errors = Partial<Record<keyof Form, string>>;
/** The form's first values: a new task (mine, Medium), or the task as it is (its due day and time in its own zone). */
function startOf(task: Task | null, me: string, zone: string): Form {
  if (!task) return { title: "", day: "", time: "", to: me, priority: "MEDIUM", category: "", details: "" };
  const z0 = task.dueZone ?? zone, at = task.dueAt ? new Date(task.dueAt) : null;
  const day = at ? todayIn(z0, at) : "", time = at ? new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: z0 }).format(at) : "";
  return { title: task.title, day, time: time === "23:59" ? "" : time, to: task.assignee?.id ?? "", priority: task.priority, category: task.category ?? "", details: task.description ?? "" };
}
const FIELD_OF: Record<string, keyof Form> = { title: "title", "due.date": "day", "due.time": "time", due: "day", "due.zone": "day", assigneeStaffId: "to", priority: "priority", category: "category", description: "details" };

export function AddTaskDialog({ open, record, task, zone, me, keys, onClose, onSaved, returnFocus }: {
  open: boolean; /** Add: the record the task goes on. */ record?: Record0; /** Edit: the task as read. */ task?: Task | null;
  /** The record's office zone (Add) or the task's (Edit), else mine. */ zone: string; me: string; keys: readonly string[];
  onClose: () => void; onSaved: (t: Task, said: string) => void; returnFocus?: () => HTMLElement | null }) {
  // Break p5a r1 M2: the task as last read; Reload after a 409 reads it again here, so the next Save sends its new version.
  const [base, setBase] = React.useState<Task | null>(task ?? null), [stale, setStale] = React.useState(false), qc = useQueryClient();
  const sending = React.useRef(false);   // break p5a r1 m5: Enter while a save is on its way sends nothing more
  const editing = !!task, mayAssign = keys.includes(KEYS.assign);
  const people = useQuery(peopleQuery(open && !editing && mayAssign));
  const [f, setF] = React.useState<Form>(() => startOf(task ?? null, me, zone));
  const [errors, setErrors] = React.useState<Errors>({}), [said, setSaid] = React.useState<string | null>(null), [busy, setBusy] = React.useState(false);
  const key = React.useRef(crypto.randomUUID());   // one task per Add, however often it is sent (PF-29c part 2c)
  const today = todayIn(zone), day = parseDay(f.day, today);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => { const v = e.target.value; setF((x) => ({ ...x, [k]: v })); setErrors((x) => ({ ...x, [k]: undefined })); };
  const focusOn = (k: keyof Form) => requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-add-task-${k}]`)?.focus());
  const check = (): Errors => {
    const e: Errors = {}, t = f.title.trim();
    if (!t || [...t].length > 200) e.title = TITLE_WORDS;
    if (f.day.trim() && !day) e.day = "A date such as 22 Nov or 2026-11-22";
    if (f.time.trim() && !parseTime(f.time)) e.time = "A time such as 17:30";
    if (f.time.trim() && !f.day.trim()) e.day = "Give the day this time is on";
    if ([...f.details].length > 5000) e.details = "Details: up to 5,000 characters";
    if ([...f.category.trim()].length > 40) e.category = "A category: up to 40 characters";
    return e;
  };
  const save = async () => {
    if (sending.current) return;
    const e = check();
    setErrors(e); setSaid(null);
    const first = (Object.keys(e) as (keyof Form)[])[0];
    if (first) { focusOn(first); return; }
    const due = day ? { date: day, time: parseTime(f.time), zone } : null;
    // p5a review r1 nit 1: Edit sends only what changed; nothing changed → no request, no new version.
    const was = editing ? startOf(base!, me, zone) : null;
    const changed = was ? {
      ...(f.title !== was.title ? { title: f.title } : {}), ...(f.details !== was.details ? { description: f.details || null } : {}),
      ...(f.category !== was.category ? { category: f.category || null } : {}), ...(f.priority !== was.priority ? { priority: f.priority } : {}),
      ...(day !== parseDay(was.day, today) || parseTime(f.time) !== parseTime(was.time) ? { due } : {}) } : null;
    if (changed && !Object.keys(changed).length) { onClose(); return; }
    setBusy(true); sending.current = true; setStale(false);
    try {
      const out = editing
        ? await staffApi<Task>(`/platform/tasks/${encodeURIComponent(base!.id)}`, { method: "PATCH", json: { version: base!.version, ...changed } })
        : await staffApi<Task>("/platform/tasks", { method: "POST", headers: { "Idempotency-Key": key.current },
            json: { host: record, title: f.title, description: f.details || null, category: f.category || null, due, priority: f.priority, assigneeStaffId: f.to || null } });
      onSaved(out, editing ? "Task changed." : "Task added.");
    } catch (err) {
      const fields = err instanceof StaffApiError ? err.problem.fields ?? {} : {}, mine: Errors = {};
      for (const [k, v] of Object.entries(fields)) { const at = FIELD_OF[k]; if (at && !mine[at]) mine[at] = v; }
      setErrors(mine);
      const at = (Object.keys(mine) as (keyof Form)[])[0];
      if (at) focusOn(at); else setSaid(refusal(err));
      if (err instanceof StaffApiError && err.status === 409) { setStale(true); void qc.invalidateQueries({ queryKey: ["pf", "tasks"] }); }
    } finally { setBusy(false); sending.current = false; }
  };
  /** Reads the task as it is now; the form shows it, and the next Save sends its version. */
  const reload = async () => {
    try {
      const fresh = Task.parse(await staffApi(`/platform/tasks/${encodeURIComponent(base!.id)}`));
      setBase(fresh); setF(startOf(fresh, me, zone)); setErrors({}); setStale(false);
      setSaid("Reloaded: this is the task as it is now. Make your change again."); focusOn("title");
    } catch (err) { setSaid(refusal(err)); }
  };
  const who = editing ? [] : mayAssign ? (people.data ?? []).filter((p) => p.id !== me) : [];
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }} title={editing ? "Edit the task" : "Add a task"} returnFocus={returnFocus} guard
      description={editing ? undefined : "On this record. You can change it later."}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button busy={busy} onClick={() => void save()} data-add-task-save>{editing ? "Save changes" : "Add task"}</Button></>}>
      <form className="flex flex-col gap-3" noValidate onSubmit={(e) => { e.preventDefault(); void save(); }} data-add-task>
        {said ? <Notice tone="warn" title="Nothing changed" action={stale && editing ? <Button type="button" variant="link" size="sm" onClick={() => void reload()} data-add-task-reload>Reload</Button> : undefined}><span data-add-task-error>{said}</span></Notice> : null}
        <Field label="What needs doing" error={errors.title}><Input value={f.title} onChange={set("title")} autoComplete="off" data-add-task-title /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <Field label="Due date (optional)" className="min-w-0 flex-1" hint={day ? dayWords(day) : "Such as 22 Nov or 2026-11-22"} error={errors.day}><Input value={f.day} onChange={set("day")} inputMode="text" autoComplete="off" data-add-task-day /></Field>
            {/* p5a review r1 I2 (UXL-13): typed, or picked from the browser's calendar; the pick fills the typed field. */}
            {/* Break p5a r1 re-check R3: the typed field is the keyboard's way (UXL-13); the calendar is for the pointer only, out of
                the tab order and hidden from assistive technology, so its part-typed years never reach the typed date. */}
            <input type="date" tabIndex={-1} aria-hidden="true" className="mt-6 h-9 w-11 shrink-0 cursor-pointer rounded-lg border border-border-strong bg-surface-raised px-1 text-transparent outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-calendar-picker-indicator]:m-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer"
              value={day ?? ""} min="2000-01-01" max="2100-12-31" onChange={(e) => { const v = e.target.value; if (!/^(20\d\d|2100)-\d\d-\d\d$/.test(v)) return; setF((x) => ({ ...x, day: v })); setErrors((x) => ({ ...x, day: undefined })); }} data-add-task-pick />
          </div>
          <Field label="Time (optional)" hint={`${zoneName(zone)}; none: end of the day`} error={errors.time}><Input value={f.time} onChange={set("time")} inputMode="numeric" placeholder="17:30" autoComplete="off" data-add-task-time /></Field>
        </div>
        {editing ? null : (
          <Field label="Who has it" error={errors.to}>
            <Select value={f.to} onChange={set("to")} data-add-task-to>
              <option value={me}>Me</option>
              {who.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              <option value="">No one yet (Unassigned)</option>
            </Select>
          </Field>)}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Priority" error={errors.priority}><Select value={f.priority} onChange={set("priority")} data-add-task-priority>{PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_WORDS[p]}</option>)}</Select></Field>
          <Field label="Category (optional)" error={errors.category}><Input value={f.category} onChange={set("category")} list="add-task-categories" autoComplete="off" data-add-task-category /></Field>
        </div>
        <datalist id="add-task-categories">{CATEGORY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist>
        <Field label="Details (optional)" hint="Up to 5,000 characters." error={errors.details}><Textarea value={f.details} onChange={set("details")} rows={3} data-add-task-details /></Field>
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Dialog>
  );
}
