// PF-29f part p4 (concept S5, BR-11; AG-11-115 section 2): Home's "My Tasks": mine, open, due by the end of today in my
// zone, in the server's order (urgent or overdue first, then by due time), at most 20 with the total in words. PL-18
// (Lead 60, Q2, 8 Dec): with nothing due it shows its honest empty line, so Home's three lists always show. QA-1312: a
// task on the firm itself names no record, so its line is its title alone (never "on Firm"); one on a record names it. "see all" opens My Tasks with "Due today or overdue" on, the same set, so the numbers match.
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button, Notice } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { staffApi } from "../session";
import { COPY, dueWords, homeCount, isCaseItem, KEYS, Page, PRIORITY_WORDS, zoneName, type Task } from "./contract";
import { OnCell } from "./task-panel";
import { isHoldError, noRetryOnHold, useHoldSeen } from "../trial-banner";

export function MyTasksSection({ keys }: { keys: readonly string[] }) {
  const q = useQuery({ queryKey: ["pf", "tasks", "home"], enabled: keys.includes(KEYS.own), refetchOnWindowFocus: true, retry: noRetryOnHold,
    queryFn: async () => Page.parse(await staffApi("/platform/tasks/home")) });
  useHoldSeen(q.error);
  // PF-5s-p3: a hold pauses the read (402 PAYMENT_HOLD): nothing here; Home's banner and "Needs you" say why.
  if (!keys.includes(KEYS.own) || q.isPending || (q.isError && isHoldError(q.error))) return null;
  if (q.isError) return <Notice tone="danger" title="Could not load your tasks." action={<Button variant="link" size="sm" onClick={() => void q.refetch()}>Try again</Button>} />;
  const d = q.data, tasks = d.items.filter((i): i is Task => !isCaseItem(i));
  return (
    <section aria-labelledby="home-tasks-h" className="rounded-xl border border-border bg-surface-raised p-4" data-home-tasks>
      <h2 id="home-tasks-h" className="text-base font-semibold">{COPY.homeHeading}</h2>
      {!d.total ? <p className="mt-2 text-sm text-text" data-home-tasks-empty>{COPY.homeEmpty} <Link to="/tasks" className="text-text-link underline">{COPY.homeOpen}</Link></p> : <>
      <p className="mt-0.5 text-sm text-text-muted"><span data-home-tasks-count>{homeCount(d.total)}</span> · <Link to="/tasks?due=today" className="text-text-link underline" data-home-tasks-all>{COPY.seeAll}</Link></p>
      <ul className="mt-2" aria-label="Tasks due today or overdue">
        {tasks.map((t) => (
          <li key={t.id} data-home-task={t.id} className="flex flex-col gap-0.5 border-t border-border py-2 first:border-t-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
            <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{t.title}{t.hostType === "firm" ? null : <> <span className="text-sm font-normal text-text-muted">on <OnCell task={t} /></span></>}</span>
            <span className={cn("whitespace-nowrap text-sm", t.window === "OVERDUE" ? "font-medium text-text-danger" : "text-text-muted")}>{t.window === "OVERDUE" ? "Overdue · " : ""}{dueWords(t.dueAt, t.dueZone, d.zone)} · {PRIORITY_WORDS[t.priority]}</span>
          </li>))}
      </ul>
      <p className="mt-2 text-xs text-text-muted">{d.total > tasks.length ? `Showing ${tasks.length} of ${d.total}. ` : ""}Times in {zoneName(d.zone)}.</p>
      </>}
    </section>
  );
}
