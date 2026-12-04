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
  assignee: Person.nullable(), createdBy: z.string(), createdByPerson: Person.nullable().optional(), createdAt: z.string(), hostType: z.string().nullable().optional(), host: z.union([z.literal("RESTRICTED"), Host]),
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
export const QueueCase = z.object({ id: z.string(), caseNumber: z.string(), client: z.string(), deadline: z.string().nullable(), openedAt: z.string() });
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
} as const;
