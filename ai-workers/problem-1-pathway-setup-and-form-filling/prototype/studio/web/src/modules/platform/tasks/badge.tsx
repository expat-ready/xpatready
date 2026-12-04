// PF-29f p4 (concept BR-12, P-806 (2); AG-13-62 "for anyone who can reassign"): the Tasks menu entry's count: unassigned
// tasks for `agent/task:assign` holders plus unassigned cases for `agent/case:assign` holders; nobody else sees a count.
// The words ("2 unassigned tasks · 1 unassigned case") are its tooltip and its screen-reader name: never a number alone.
import { useQuery } from "@tanstack/react-query";
import { staffApi } from "../session";
import { Badge, badgeWords, KEYS } from "./contract";

export function TasksCount({ keys }: { keys: readonly string[] }) {
  const on = keys.includes(KEYS.assign) || keys.includes(KEYS.caseAssign);
  const q = useQuery({ queryKey: ["pf", "tasks", "badge"], enabled: on, staleTime: 30_000, refetchOnWindowFocus: true,
    queryFn: async () => Badge.parse(await staffApi("/platform/tasks/badge")) });
  const b = on ? badgeWords(q.data) : null;
  if (!b) return null;
  return <span className="ml-auto rounded-full bg-primary px-1.5 text-[11px] font-semibold leading-5 text-primary-foreground" title={b.words} data-tasks-badge={b.words}>
    <span aria-hidden>{b.count}</span><span className="sr-only">: {b.words}</span></span>;
}
