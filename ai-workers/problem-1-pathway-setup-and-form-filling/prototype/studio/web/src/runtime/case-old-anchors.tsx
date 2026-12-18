// UI-9 (UI-SHELL-POLISH concept §11.3): IR-6's in-page addresses on the case page (/cases/:id#documents, #forms-h,
// #agent-view …) land on the tab that now holds them (case-tabs-rules.ts oldAddress). Read on load and on every hash
// change, so a saved or shared old link, and an in-page link a section still draws to a place on another tab (the
// Overview's "How this is worked out" → #readiness-h, on Forms), both arrive. The move replaces the address it came from,
// so Back never returns to an address that only moves on again.
//
// It also keeps each tab's scroll per case (case-tabs-rules.ts scrollMemory): leaving a tab saves where it was; coming back
// without a hash puts it there again (a hash goes to its place instead).
import * as React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { oldAddress, scrollMemory, type CaseTabKey } from "./case-tabs-rules";

export function useOldAnchors(caseId: string, current: CaseTabKey) {
  const { hash } = useLocation(), nav = useNavigate();
  React.useEffect(() => {
    const to = oldAddress(caseId, current, hash);
    if (to) nav(to, { replace: true });
  }, [caseId, current, hash, nav]);
}

const memory = scrollMemory();
// The workspace keeps other open records mounted but hidden (UI-6): only the case page in view reads or moves the scroll.
const rowOf = (id: string) => document.querySelector<HTMLElement>(`[data-case-tabs-of="${CSS.escape(id)}"]`);
const inView = (id: string) => !!rowOf(id)?.offsetParent;
// The tab's own panel still shown: when it hides (another tab opens) the page may clamp the scroll before this hook hears
// of the new tab, and that clamp is not where the reader left the tab.
const panelShown = (id: string, tab: CaseTabKey) => { const panel = rowOf(id)?.parentElement?.querySelector<HTMLElement>(`[data-case-tab-panel="${tab}"]`); return !!panel && !panel.hidden; };

/** Each tab's scroll kept for the session's life in this browser tab. Call with the tab shown; `ready` once it has drawn. */
export function useTabScroll(caseId: string, current: CaseTabKey, ready: boolean) {
  const { hash } = useLocation();
  const shown = React.useRef<{ caseId: string; tab: CaseTabKey } | null>(null);
  // Remember the position continuously for the tab in view (the page's scroll is shared, so it is read before it changes).
  React.useEffect(() => {
    const save = () => { const s = shown.current; if (s && inView(s.caseId) && panelShown(s.caseId, s.tab)) memory.save(s.caseId, s.tab, window.scrollY); };
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, []);
  React.useLayoutEffect(() => {
    if (!ready) return;
    const was = shown.current;
    shown.current = { caseId, tab: current };
    if (was && was.caseId === caseId && was.tab === current) return;
    if (hash || !inView(caseId)) return; // the address names a place: the jump goes there (useJumpOnLoad)
    const y = memory.read(caseId, current);
    // First visit: the tab's top, just under the header (not the page's top when the case's header is long).
    if (y !== null) window.scrollTo({ top: y });
    else if (was) { const row = rowOf(caseId); if (row && row.getBoundingClientRect().top < 0) window.scrollTo({ top: Math.max(0, row.getBoundingClientRect().top + window.scrollY - 72) }); }
  }, [caseId, current, ready, hash]);
}
