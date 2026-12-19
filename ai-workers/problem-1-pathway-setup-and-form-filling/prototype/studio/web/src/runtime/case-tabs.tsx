// UI-9 (UI-SHELL-POLISH concept §11.3, P-1060; §2.3; §13 G5, G12, G16): the case page's one row of real tabs. Each tab is
// a link with its own address (case-tabs-rules.ts), so the browser's Back moves between tabs and a tab can be opened or
// shared on its own. The current tab is marked aria-current="page" (a row of page links, not an ARIA tablist: each tab is
// a page; WAI-ARIA APG's tabs pattern is for panels on one page). The row never follows the scroll (P-1060). On a phone it
// scrolls sideways on its own (never the page), fades at the edge that has more (G5), and keeps the current tab in view.
// "Next: <tab>" closes a tab where order matters, one secondary button (the header keeps the only filled one, G12).
import * as React from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { useApi } from "@/lib/api";
import { MISSING_STATES } from "../../../contracts/documents";
import type { ChecklistView } from "./checklist";
import { noRetryOnRefusal } from "./questionnaire";
import { CASE_TABS, badgeWords, caseTabPath, nextTabOf, type CaseTabKey } from "./case-tabs-rules";

export type CaseTabCounts = Partial<Record<CaseTabKey, { n: number; words: string } | null>>;

export function CaseTabRow({ caseId, current, counts = {} }: { caseId: string; current: CaseTabKey; counts?: CaseTabCounts }) {
  const row = React.useRef<HTMLUListElement>(null);
  const [fade, setFade] = React.useState<{ left: boolean; right: boolean }>({ left: false, right: false });
  // The current tab in view (a phone opened on Notes sees Notes), without moving the page.
  const keepCurrent = React.useCallback(() => {
    const el = row.current, tab = el?.querySelector<HTMLElement>("[aria-current=page]");
    if (!el || !tab || !el.clientWidth) return;
    const l = tab.offsetLeft - el.offsetLeft, r = l + tab.offsetWidth;
    if (l < el.scrollLeft) el.scrollLeft = Math.max(0, l - 16); else if (r > el.scrollLeft + el.clientWidth) el.scrollLeft = r - el.clientWidth + 16;
  }, []);
  React.useEffect(() => { keepCurrent(); }, [current, keepCurrent]);
  // G5: the fade shows only on the side that has more tabs; read on the row's own scroll and on resize. A row drawn while
  // its page was hidden (the workspace shows it later, UI-6), or before its font loaded, changes size: the current tab is
  // brought into view again then (a size change, never the reader's own sideways scroll).
  React.useEffect(() => {
    const el = row.current; if (!el) return;
    const read = () => setFade({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
    const resized = () => { keepCurrent(); read(); };
    read(); el.addEventListener("scroll", read, { passive: true });
    const ro = new ResizeObserver(resized); ro.observe(el); for (const li of el.children) ro.observe(li);
    return () => { el.removeEventListener("scroll", read); ro.disconnect(); };
  }, [keepCurrent]);
  return (
    <nav aria-label="Case" className="relative border-b border-border" data-case-tabs data-case-tabs-of={caseId}>
      <ul ref={row} className="-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {CASE_TABS.map((t) => {
          const on = t.key === current, badge = counts[t.key];
          return (
            <li key={t.key} className="shrink-0">
              {/* K5 (PL-22): the count's words are in the link's name ("Documents 13 documents missing": it starts with what shows, axe label-content-name-mismatch), not in hidden text that would add to the first screen. */}
              <Link to={caseTabPath(caseId, t.key)} aria-current={on ? "page" : undefined} data-case-tab={t.key}
                aria-label={badge && badge.n > 0 ? `${t.label} ${badge.words}` : undefined}
                className={cn("inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40",
                  on ? "border-primary font-semibold text-text-link" : "border-transparent font-medium text-text-muted hover:border-border hover:text-text")}>
                {t.label}
                {badge && badge.n > 0 ? <>{" "}<span className="inline-flex min-w-5 items-center justify-center rounded-full bg-warn/15 px-1.5 text-xs font-semibold text-text-warn tabular-nums" data-case-tab-count={badge.n} aria-hidden>
                  {badge.n}</span></> : null}
              </Link>
            </li>
          );
        })}
      </ul>
      {/* G5: the row's edges fade where more tabs sit beyond them (decorative; the row itself scrolls with a finger, a
          wheel or Tab). */}
      <span aria-hidden data-case-tabs-fade="left" className={cn("pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-surface to-transparent transition-opacity", fade.left ? "opacity-100" : "opacity-0")} />
      <span aria-hidden data-case-tabs-fade="right" data-case-tabs-more={fade.right ? "" : undefined} className={cn("pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-surface to-transparent transition-opacity", fade.right ? "opacity-100" : "opacity-0")} />
    </nav>
  );
}

/** §11.3, G12: the tab's last card, "Next: <tab>" with one line and one secondary button to it. None on Overview or Notes. */
export function NextTab({ caseId, from, line }: { caseId: string; from: CaseTabKey; line?: React.ReactNode }) {
  const next = nextTabOf(from);
  if (!next) return null;
  return (
    <section aria-label={`Next: ${next.label}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-6 py-4" data-case-next-tab={next.key}>
      <div className="min-w-0"><p className="text-sm font-semibold">Next: {next.label}</p>{line ? <p className="text-sm text-text-muted">{line}</p> : null}</div>
      <Button asChild variant="secondary"><Link to={caseTabPath(caseId, next.key)} onClick={() => focusTab(caseId, next.key)}>Go to {next.label}</Link></Button>
    </section>
  );
}

/** Breaker m1: "Go to <tab>" sits in the tab it leaves, which is hidden once the next one shows, so focus would fall to
 *  the page. It goes to the new tab in the row instead, as a click in the row leaves it (the shown row: the workspace may
 *  keep another case page hidden). */
function focusTab(caseId: string, key: CaseTabKey) {
  requestAnimationFrame(() => {
    const tabs = document.querySelectorAll<HTMLElement>(`[data-case-tabs-of="${CSS.escape(caseId)}"] [data-case-tab="${key}"]`);
    [...tabs].find((t) => t.getClientRects().length)?.focus();
  });
}

/** §11.3: the count badges. Documents: the documents still missing on the case (the Documents tab's own checklist read).
 *  Unknown while it loads or when refused: no badge. */
export function useCaseTabCounts(caseId: string, actor: string, ready = true): CaseTabCounts {
  // PL-1 (G1): asked once the Overview's own reads answered (ready), never ahead of them. Breaker M2: the Documents tab's
  // own read (the same query key as its panel: one request, shared), counted by its own rule: "Request all missing" asks
  // the lines not kept with nothing received yet, so the badge and the tab say the same number.
  const list = useApi<ChecklistView>(["runtime", "view", caseId, "checklist", actor], ready ? `/runtime/cases/${caseId}/checklist` : null, { retry: noRetryOnRefusal });
  const d = list.data;
  const docs = d && d.derived && !d.empty_release ? d.people.flatMap((p) => p.lines).filter((l) => !l.kept && MISSING_STATES.includes(l.state)).length : null;
  const words = badgeWords(docs, docs === 1 ? "document missing" : "documents missing");
  return { documents: words && docs ? { n: docs, words } : null };
}
