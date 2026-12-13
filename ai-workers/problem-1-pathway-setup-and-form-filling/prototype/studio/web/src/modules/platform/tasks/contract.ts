// PF-29f part p4 (concept screens/tk-tasks/concept.md r2.1, shape p4; R1.75): what the task routes answer (PF-29b/c, PF-29e,
// CS-T1), read at the edge with zod, and the page's words (concept §5). No imports but zod, so a test reads it in Node.
import { z } from "zod";

export const KEYS = { own: "agent/task:view.own", all: "agent/task:view.all", create: "agent/task:create", edit: "agent/task:edit", assign: "agent/task:assign", bulk: "agent/task:bulk",
  caseShow: "agent/case:show", caseEdit: "agent/case:edit", caseAssign: "agent/case:assign" } as const;
export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export const PRIORITY_WORDS: Record<string, string> = { LOW: "Low", MEDIUM: "Medium", HIGH: "High", URGENT: "Urgent" };
export const STATUS_WORDS: Record<string, string> = { OPEN: "Open", IN_PROGRESS: "In progress", COMPLETED: "Done", CANCELLED: "Cancelled" };
export const WINDOWS = ["OVERDUE", "TODAY", "WEEK", "LATER", "NONE"] as const;

const Person = z.object({ id: z.string(), name: z.string(), status: z.string() });
const Host = z.object({ label: z.string(), url: z.string(), typeLabel: z.string().nullable() }).passthrough();
/** One task in a queue (PF-29c's QueueItem: PF-29b's TaskView with its window). */
export const Task = z.object({
  id: z.string(), version: z.number().int(), title: z.string(), description: z.string().nullable(), category: z.string().nullable(),
  dueAt: z.string().nullable(), dueZone: z.string().nullable(), priority: z.string(), status: z.string(), cancelReason: z.string().nullable(),
  assignee: Person.nullable(), handedFrom: z.string().nullable().optional(), createdBy: z.string(), createdByPerson: Person.nullable().optional(), createdAt: z.string(), hostType: z.string().nullable().optional(), host: z.union([z.literal("RESTRICTED"), Host]),
  context: z.object({ type: z.string(), id: z.string() }).nullable(),
  window: z.enum(WINDOWS).optional(), windowWord: z.string().optional(),
});
export type Task = z.infer<typeof Task>;
/** P-806 (1): an after-filing case item, read-only in its officer's My Tasks (done on the filing page). */
export const CaseItem = z.object({ id: z.string(), source: z.literal("case_filing"), readOnly: z.literal(true), title: z.string(), window: z.literal("NONE"), windowWord: z.string(),
  host: z.object({ label: z.string(), url: z.string() }).passthrough(), action: z.object({ label: z.string(), url: z.string() }) });
export type CaseItem = z.infer<typeof CaseItem>;
export const isCaseItem = (i: Task | CaseItem): i is CaseItem => "source" in i && i.source === "case_filing";
/** A zone the browser can use, else the page would throw while it draws (AUD-4s break r2 m1). */
const Zone = z.string().refine((z0) => { try { new Intl.DateTimeFormat("en", { timeZone: z0 }); return true; } catch { return false; } });
export const Page = z.object({ items: z.array(z.union([CaseItem, Task])), total: z.number().int().min(0), totalCapped: z.boolean().optional(), next: z.string().nullable(), zone: Zone });
export type Page = z.infer<typeof Page>;
export const Badge = z.object({ tasks: z.number().int().nullable(), cases: z.number().int().nullable(), tasksCapped: z.boolean().optional() });
export type Badge = z.infer<typeof Badge>;
/** CS-T1's Unassigned-cases queue item. */
export const QueueCase = z.object({ id: z.string(), caseNumber: z.string(), client: z.string(), deadline: z.string().nullable(), openedAt: z.string(), handedFrom: z.string().nullable().optional() });
/** AG1-LEAVER (AG-1-50): an item a leaver's hand-over left unassigned says whose it was. */
export const fromWords = (name: string | null | undefined) => (name ? `From ${name}` : null);
export type QueueCase = z.infer<typeof QueueCase>;
export const CaseQueue = z.object({ items: z.array(QueueCase), total: z.number().int().min(0) });
export const People = z.object({ people: z.array(z.object({ id: z.string(), name: z.string() })) });
export type Person = z.infer<typeof People>["people"][number];

export type Tab = "mine" | "unassigned" | "cases";
/** BR-4, BR-7: the tabs this person may use; a tab they may not is not drawn. */
export function tabsFor(keys: readonly string[]): Tab[] {
  const t: Tab[] = ["mine"];
  if (keys.includes(KEYS.all) || keys.includes(KEYS.assign)) t.push("unassigned");
  if (keys.includes(KEYS.caseEdit) || keys.includes(KEYS.caseAssign)) t.push("cases");
  return t;
}
/** BR-8: what this person may do to a task. Done: the assignee or `:edit`; Take it: `:assign`, or `view.all` with `:edit`. */
/** A Restricted task (BR-3): its assignee may still mark it Done; every other change needs the record in sight (the server's rule). */
export function actionsFor(keys: readonly string[], me: string, t: Pick<Task, "assignee" | "status" | "host">) {
  const open = t.status === "OPEN" || t.status === "IN_PROGRESS", seen = t.host !== "RESTRICTED";
  const edit = seen && keys.includes(KEYS.edit), assign = seen && keys.includes(KEYS.assign);
  return {
    done: open && (t.assignee?.id === me || edit),
    reopen: !open && edit,
    cancel: open && edit,
    reassign: open && assign,
    take: open && t.assignee === null && (assign || (keys.includes(KEYS.all) && edit)),
    /** Nothing at all: "You can view these tasks" (BR-8). */
    get none() { return !this.done && !this.reopen && !this.cancel && !this.reassign && !this.take; },
  };
}
/** BR-12: the badge counts only what this person can reassign; nothing to count → no badge (null). */
export function badgeWords(b: Badge | undefined): { count: number; words: string } | null {
  if (!b || (b.tasks === null && b.cases === null)) return null;
  const n = (b.tasks ?? 0) + (b.cases ?? 0);
  if (n === 0) return null;
  // Break r1 m5: a part that counts nothing is not said ("3 unassigned tasks", not "… · 0 unassigned cases").
  const parts = [b.tasks ? `${b.tasks}${b.tasksCapped ? "+" : ""} unassigned ${b.tasks === 1 ? "task" : "tasks"}` : null, b.cases ? `${b.cases} unassigned ${b.cases === 1 ? "case" : "cases"}` : null];
  return { count: n, words: parts.filter(Boolean).join(" · ") };
}
export const zoneName = (zone: string) => (zone === "UTC" ? "UTC" : `${(zone.split("/").pop() ?? zone).replace(/_/g, " ")} time`);
/** BR-2: a due time in my zone; the task's own zone named only when it differs ("15:30 Vancouver time"). */
export function dueWords(dueAt: string | null, dueZone: string | null, mine: string): string {
  if (!dueAt) return "No due date";
  const zone = dueZone && dueZone !== mine ? dueZone : mine;
  const f = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone }).format(new Date(dueAt));
  return zone === mine ? f : `${f} ${zoneName(zone)}`;
}
/** BR-11: Home's count line, the same set as My Tasks with "Due today or overdue". */
export const homeCount = (n: number) => `${n} due today or overdue`;
export const countOf = (n: number, capped?: boolean) => `${n}${capped ? "+" : ""}`;

export const COPY = {
  title: "Tasks", mine: "My Tasks", unassigned: "Unassigned tasks", cases: "Unassigned cases",
  to: "Assigned to me", by: "Assigned by me", dueToday: "Due today or overdue",
  emptyMine: "Nothing due. Tasks you are given or add show here.", emptyUnassigned: "No unassigned tasks.", emptyCases: "No case is waiting for an officer.",
  loadFailed: "Could not load the tasks.", casesFailed: "Could not load the unassigned cases.", viewOnly: "You can view these tasks",
  restricted: "Restricted", restrictedTip: "You cannot open the record this task is on",
  take: "Take it", done: "Done", reopen: "Reopen", reassign: "Reassign…", cancel: "Cancel task…", cancelWhy: "Why is it cancelled?",
  changed: "This task changed. Reload to see it.", nothingChanged: "Nothing changed",
  homeHeading: "My Tasks", seeAll: "see all",
  /** PL-18 (Lead 60, Q2): Home shows My Tasks with nothing due too, in words (was: not drawn). */
  homeEmpty: "Nothing due today or overdue.", homeOpen: "Open My Tasks",
} as const;

// ------------------------------------------------------------------ part p5 (BR-9): the Tasks panel on a record and Add a task
/** A record a task is on: a person open as a lead or prospect, a case or a client (PF-29b's host). */
export type Record0 = { type: "fo_person" | "case" | "case_client"; id: string; contextType?: "LEAD" | "PROSPECT" | "CASE"; contextId?: string };
export const OnRecord = z.object({ record: z.object({ label: z.string(), zone: z.string().nullable() }), items: z.array(Task), more: z.boolean(), zone: Zone });
export type OnRecord = z.infer<typeof OnRecord>;
export const CATEGORY_SUGGESTIONS = ["Client request", "Call"] as const;
const MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** A month typed as its name or a start of it of 3 letters or more ("nov", "novem", "november"; "sept" too), else 0. Break p5a r1 m4: "Mayonnaise" is no month. */
const monthOf = (w: string) => (w.length >= 3 ? MONTH_NAMES.findIndex((m) => m.startsWith(w)) + 1 : 0);
/** A time typed "17:30", "9:30" or "0930" → "HH:MM", else null (break p5a r1 m4). */
export function parseTime(text: string): string | null {
  const r = /^(\d{1,2})[:.h]?(\d{2})$/.exec(text.trim().toLowerCase());
  if (!r) return null;
  const h = +r[1]!, m = +r[2]!;
  return h <= 23 && m <= 59 ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` : null;
}
/** UXL-13: a due date typed as "2026-11-22", "22 Nov", "22 Nov 2026", "Nov 22" or "22/11/2026" → "2026-11-22"; a day and
 *  month without a year is the next one on or after `today` (a date in `today`'s calendar, "YYYY-MM-DD"). Null when it is no
 *  real date between 2000 and 2100. */
export function parseDay(text: string, today: string): string | null {
  const t = text.trim().toLowerCase().replace(/,/g, " ").replace(/\s+/g, " ");
  if (!t) return null;
  let y: number | null = null, m: number | null = null, d: number | null = null;
  let r = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(t);
  if (r) { y = +r[1]!; m = +r[2]!; d = +r[3]!; }
  else if ((r = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t))) { d = +r[1]!; m = +r[2]!; y = +r[3]!; }
  else if ((r = /^(\d{1,2}) ([a-z]{3,})\.?(?: (\d{4}))?$/.exec(t))) { d = +r[1]!; m = monthOf(r[2]!); y = r[3] ? +r[3] : null; }
  else if ((r = /^([a-z]{3,})\.? (\d{1,2})(?: (\d{4}))?$/.exec(t))) { m = monthOf(r[1]!); d = +r[2]!; y = r[3] ? +r[3] : null; }
  if (!m || !d) return null;
  const iso = (yy: number) => `${yy}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const real = (yy: number) => { const x = new Date(Date.UTC(yy, m! - 1, d!)); return x.getUTCFullYear() === yy && x.getUTCMonth() === m! - 1 && x.getUTCDate() === d && yy >= 2000 && yy <= 2100; };
  if (y === null) { const ty = +today.slice(0, 4); y = iso(ty) >= today ? ty : ty + 1; if (!real(y) && real(y + 1)) y += 1; }
  return real(y) ? iso(y) : null;
}
/** A day as people read it: "Sun 22 Nov 2026". */
export const dayWords = (iso: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
/** Today's date in a zone, "YYYY-MM-DD". */
export const todayIn = (zone: string, now = new Date()) => new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: zone }).format(now);
/** The record panel's order (BR-9): open first (as the server sends), then done and cancelled, folded. */
export const splitOpen = (items: readonly Task[]) => ({ open: items.filter((t) => t.status === "OPEN" || t.status === "IN_PROGRESS"), closed: items.filter((t) => t.status !== "OPEN" && t.status !== "IN_PROGRESS") });

/** PF-29f p5b (BR-13; PF-29e's preview): a leaver's open tasks, the first 10 the reader may read (`hidden` counts the rest of
 *  those 10) and who may receive them. */
export const OpenTasks = z.object({ count: z.number().int().min(0), first: z.array(Task), hidden: z.number().int().min(0), receivers: z.array(z.object({ id: z.string(), name: z.string() })) });
export type OpenTasks = z.infer<typeof OpenTasks>;
/** AG1-LEAVER (R1.75): a leaver's open work across modules (GET /platform/staff/:id/open-work), and what the deactivation
 *  did with it (its answer's `work`). */
export const OpenWork = z.object({
  kinds: z.array(z.object({ kind: z.string(), label: z.string(), count: z.number().int().min(0), first: z.array(z.string()), notes: z.array(z.string()) })),
  count: z.number().int().min(0), receivers: z.array(z.object({ id: z.string(), name: z.string() })),
  suggested: z.object({ id: z.string(), name: z.string(), why: z.string() }).nullable(),
});
export type OpenWork = z.infer<typeof OpenWork>;
/** The kinds worth showing: some open, or a note (a type they host alone, a rotation, a lead representative slot). */
export const shownKinds = (kinds: OpenWork["kinds"]) => kinds.filter((k) => k.count > 0 || k.notes.length > 0);
const WorkDone = z.object({ to: z.string().nullable(), moved: z.number().int().min(0), unassigned: z.number().int().min(0), needs: z.array(z.object({ kind: z.string(), id: z.string(), label: z.string(), why: z.string() })), failed: z.string().optional() });
export const workWords = (n: number) => (n === 0 ? "No open work" : n === 1 ? "1 open item" : `${n} open items`);
/** The deactivation's toast from the server's answer: what moved and where, what still needs a person, or that nothing
 *  moved (the person is deactivated all the same). An answer without `work` (or an odd one) falls back to the tasks words. */
export const WORK_TOKEN = "{work}";
export const workToast = (name: string, owner: string | null) => `${name} is deactivated. ${WORK_TOKEN}|${owner ?? ""}`;
/** Break F2: a deactivated person's work handed over later, from their panel. */
export const laterToast = (name: string, owner: string | null) => `${name}'s work: ${WORK_TOKEN}|${owner ?? ""}`;
export const fillWork = (what: string, answer: unknown): { text: string; danger: boolean } => {
  if (what.includes(LATE_WORK)) { const f = WorkDone.safeParse((answer as { work?: unknown } | null)?.work); return { text: f.success && f.data.failed ? what.replace(LATE_WORK, ` ${f.data.failed}`) : fillLateWork(what, answer), danger: !!(f.success && f.data.failed) }; }
  const w = WorkDone.safeParse((answer as { work?: unknown } | null)?.work);
  const [head, owner] = what.split(`${WORK_TOKEN}|`);
  if (!w.success) return { text: `${head}${workWords(0)} moved.`, danger: false };
  if (w.data.failed) return { text: `${head}${w.data.failed}`, danger: true };
  const n = w.data.moved + w.data.unassigned, needs = w.data.needs;
  const moved = owner ? `${workWords(n)} moved to ${owner}.` : n ? `${workWords(n)} moved to the Unassigned lists.` : `${workWords(0)} moved.`;
  const still = needs.length ? ` ${needs.length === 1 ? "1 item still needs" : `${needs.length} items still need`} a person: ${needs.slice(0, 3).map((x) => `${x.label} (${x.why})`).join("; ")}${needs.length > 3 ? "; …" : ""}.` : "";
  return { text: `${head}${moved}${still}`, danger: false };
};
/** No open work when the dialog read it: the request still says "skip", so work given to them meanwhile is not left with
 *  an inactive person; the toast names it only when there was some. */
export const LATE_WORK = "{workLate}";
export const noneWorkToast = (name: string) => `${name} was deactivated.${LATE_WORK}`;
export const fillLateWork = (what: string, answer: unknown) => {
  const w = WorkDone.safeParse((answer as { work?: unknown } | null)?.work);
  const n = w.success ? w.data.moved + w.data.unassigned : 0, needs = w.success ? w.data.needs.length : 0;
  return what.replace(LATE_WORK, `${n ? ` ${workWords(n)} given to them meanwhile moved to the Unassigned lists.` : ""}${needs ? ` ${needs === 1 ? "1 item still needs" : `${needs} items still need`} a person.` : ""}`);
};
export const hasWork = (what: string) => what.includes(WORK_TOKEN) || what.includes(LATE_WORK);

/** The toast's number comes from the server (`tasksMoved`): the token is filled in when the answer arrives, also after
 *  "Confirm it's you" re-sends the change. */
export const MOVED_TOKEN = "{tasksMoved}";
export const movedWords = (n: number) => (n === 0 ? "No open tasks" : n === 1 ? "1 open task" : `${n} open tasks`);
export const handoverToast = (name: string, owner: string | null) => `${name} is deactivated. ${MOVED_TOKEN} moved to ${owner ?? "Unassigned tasks"}.`;
/** No open task when the dialog read them: the request still says "unassign", so a task given to them meanwhile is not
 *  left with an inactive person (break p5b M3); the toast names those only when there were some. */
export const LATE_TOKEN = "{tasksLate}";
export const noneToast = (name: string) => `${name} was deactivated.${LATE_TOKEN}`;
export const hasMoved = (what: string) => what.includes(MOVED_TOKEN) || what.includes(LATE_TOKEN);
export const fillMoved = (what: string, moved: unknown) => {
  const n = typeof moved === "number" && Number.isInteger(moved) && moved >= 0 ? moved : 0;
  return what.replace(MOVED_TOKEN, movedWords(n)).replace(LATE_TOKEN, n ? ` ${movedWords(n)} given to them meanwhile moved to Unassigned tasks.` : "");
};
