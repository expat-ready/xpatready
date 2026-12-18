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
  // UI-SHELL-A2 (UI-SHELL-POLISH concept §2.1, §11.2; P-1059, design/mockups/shell.html `.item .count`): the count pill takes
  // the shell's info tint (UI-1a --color-tint-info, primary-50) with the link blue on it (7.3:1, WCAG 1.4.3), 20 px high,
  // at least 22 px wide, 12 px / 600, the number centred; a quiet count beside the entry, not a filled alarm.
  return <span className="ml-auto inline-grid h-5 min-w-[22px] shrink-0 place-items-center rounded-full bg-tint-info px-1.5 text-xs font-semibold leading-5 text-text-link tabular-nums" title={b.words} data-tasks-badge={b.words}>
    <span aria-hidden>{b.count}</span><span className="sr-only">: {b.words}</span></span>;
}
