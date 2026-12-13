// PF-113 part 2 (R1.113; concept screens/PF-113/concept-part2.md BR-8 to BR-10, §4, §5; SA-12-20): the firm and client
// app's maintenance page. While the guard answers MAINTENANCE_MODE (lib/maintenance.ts notices it), this page covers the
// app; the app stays mounted underneath and `inert`, so a half-filled form keeps what was typed (BR-10). Both messages,
// English then French; the estimated end in the reader's own time; it asks again by itself (at most every 30 s, BR-9)
// and "Check now" asks at once. When the door is open the page goes, every on-screen read is fetched again, the focus
// returns where it was and "ExpatReady is back." is said once. Never on our console (/system): its calls are never closed.
import * as React from "react";
import { queryClient } from "@/lib/api";
import { localClock, localMoment, MAINTENANCE_COPY as C, maintenanceOf, NEVER_COVERED, maintenanceState, onMaintenance, PROBE_PATH, PROBE_TIMEOUT_S, probeOutcome, setMaintenance, STARTING_UP_MAX_S, takeFocusBefore, waitSeconds, type MaintenanceAnswer } from "@/lib/maintenance";
import { Button } from "@/components/ui/controls";
import { holdConfirms } from "@/components/ui/confirm-dialog";   // IR-15: no question over the maintenance page

const useMaintenance = () => React.useSyncExternalStore(onMaintenance, maintenanceState, maintenanceState);
/** When the page asks again: the wait counted from when the answer came. */
export const nextCheckAt = (a: MaintenanceAnswer) => a.receivedAt + waitSeconds(a.retryAfterS) * 1000;

function Page({ a, onCheck, busy }: { a: MaintenanceAnswer; onCheck: () => void; busy: boolean }) {
  const heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => { heading.current?.focus(); }, []);
  const startingUp = a.retryAfterS !== null && a.retryAfterS <= STARTING_UP_MAX_S && !a.estimatedEnd;
  const late = a.estimatedEnd ? Date.parse(a.estimatedEnd) < a.receivedAt : false, next = nextCheckAt(a);
  return (
    // pointer-events: an open dialog's layer sets `pointer-events: none` on <body>; this page must still take clicks (break I1).
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-surface-sunken p-4" style={{ pointerEvents: "auto" }} data-maintenance-page>
      <main aria-labelledby="mm-heading" className="w-full max-w-xl rounded-xl border border-border bg-surface-raised p-6 shadow-sm">
        <img src="/brand/expat-ready-notagline-dark.svg" alt="" className="mb-4 h-6 dark:hidden" data-mm-brand />
        <img src="/brand/expat-ready-notagline.svg" alt="" className="mb-4 hidden h-6 dark:block" />
        <h1 id="mm-heading" ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">{C.en.heading}</h1>
        <p lang="fr" className="mt-0.5 text-sm text-text-muted">{C.fr.heading}</p>
        <p dir="auto" className="mt-4 border-l-4 border-border pl-3 text-sm [overflow-wrap:anywhere]" data-mm-message="en">{a.en}</p>
        <p lang="fr" dir="auto" className="mt-3 border-l-4 border-border pl-3 text-sm [overflow-wrap:anywhere]" data-mm-message="fr">{a.fr}</p>
        {startingUp ? null : a.estimatedEnd
          ? <div className="mt-4 text-sm" data-mm-end>
              <p><span className="font-medium">{C.en.end}</span> {localMoment(a.estimatedEnd, "en")}{late ? ` · ${C.en.late}` : ""}</p>
              <p lang="fr" className="text-text-muted"><span className="font-medium">{C.fr.end}</span> {localMoment(a.estimatedEnd, "fr")}{late ? ` · ${C.fr.late}` : ""}</p>
            </div>
          : <div className="mt-4 text-sm" data-mm-end="none"><p>{C.en.noEnd}</p><p lang="fr" className="text-text-muted">{C.fr.noEnd}</p></div>}
        <p className="mt-4 text-xs text-text-muted" data-mm-next>{C.en.next(localClock(next, "en"))}</p>
        <p lang="fr" className="mt-1 text-xs text-text-muted">{C.fr.next(localClock(next, "fr"))}</p>
        {/* Never disabled while it checks (a disabled button drops a keyboard user's focus to the page body): it says so and ignores a second press. */}
        <Button className="mt-4 max-sm:min-h-11" onClick={() => { if (!busy) onCheck(); }} aria-disabled={busy || undefined} data-mm-check>{busy ? C.en.checking : C.en.check} · <span lang="fr">{busy ? C.fr.checking : C.fr.check}</span></Button>
      </main>
    </div>
  );
}

const onPopState = (l: () => void) => { window.addEventListener("popstate", l); return () => window.removeEventListener("popstate", l); };
const currentPath = () => window.location.pathname;
/** How long "ExpatReady is back." stays in its live region before the region goes (Sample). */
const SAID_FOR_MS = 7000;
/** Wraps the app: the app stays mounted (inert while the page shows); the page and its live region sit outside it. */
export function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const a = useMaintenance();
  // The router lives inside each workspace tab, below this gate; while the page shows the app is inert and nothing can
  // navigate, and our console's calls are never closed, so the address at render is enough.
  // Read the address again on Back and Forward (popstate): the only way it changes while the page shows and the app is
  // inert; a Back to our console must lift the page there (Copilot on #4873). In-app moves while it is hidden are seen at
  // the next answer, which a closed firm page brings at once.
  const path = React.useSyncExternalStore(onPopState, currentPath, currentPath);
  const shown = !!a && !NEVER_COVERED.test(path);   // our console and the public /status (PL-8 breaker B1)
  const [busy, setBusy] = React.useState(false), [said, setSaid] = React.useState<string | null>(null);
  // "Back" is said by a live region that is on the page only for a few seconds after the return: drawn empty, its words
  // set on the next frame (so a screen reader announces them), then removed. Never a second live region on every page
  // (other screens' tests and readers find "the" status region; ci on #4873's queue batch).
  React.useEffect(() => {
    if (said !== "") return;
    const words = `${C.en.back} ${C.fr.back}`;
    const f = requestAnimationFrame(() => setSaid(words));
    return () => cancelAnimationFrame(f);
  }, [said]);
  React.useEffect(() => {
    if (!said) return;
    const t = setTimeout(() => setSaid(null), SAID_FOR_MS);
    return () => clearTimeout(t);
  }, [said]);
  const check = React.useCallback(async () => {
    setBusy(true);
    let status: number | null, fresh: MaintenanceAnswer | null = null;
    try {
      const res = await fetch(PROBE_PATH, { cache: "no-store", headers: { accept: "application/json" }, signal: AbortSignal.timeout(PROBE_TIMEOUT_S * 1000) });
      status = res.status;
      // Read the 503 here too (the observer reads its own copy): a newer maintenance answer, or none.
      if (status === 503) fresh = maintenanceOf(PROBE_PATH, 503, await res.json().catch(() => null), res.headers.get("retry-after"), Date.now());
    } catch { status = null; }
    setBusy(false);
    if (probeOutcome(status) === "open") {
      setMaintenance(null);
      void queryClient.invalidateQueries();
      const el = takeFocusBefore();
      requestAnimationFrame(() => {
        if (el?.isConnected) { el.focus(); if (document.activeElement === el) return; }
        // Nothing to go back to (a busy button had the focus when the answer came, or it is gone): an open dialog's first
        // field, else the page's heading, never the page body (review round 2).
        const dlg = document.querySelector<HTMLElement>('[role="dialog"]');
        const to = (dlg ? (dlg.querySelector<HTMLElement>("textarea:not([disabled]), input:not([disabled]), select:not([disabled])") ?? dlg.querySelector<HTMLElement>("button:not([disabled])")) : null) ?? document.querySelector<HTMLElement>("main h1, h1");
        if (to && !to.matches("textarea, input, select, button, a[href], [tabindex]")) to.setAttribute("tabindex", "-1");
        to?.focus();
      });
      setSaid("");   // the region appears empty; the effect above sets its words
    } else if (fresh) {
      setMaintenance(fresh);   // the latest words and wait; the next check counts from it
    } else {
      // No answer (a timeout included), another 5xx, or a 503 that is not ours (a proxy during a restart): the page keeps its words and asks
      // again after the same wait, counted from now (M2; review and break I2: a plain 503 once stopped the checks).
      const cur = maintenanceState(); if (cur) setMaintenance({ ...cur, receivedAt: Date.now() });
    }
  }, []);
  // Anything outside the app's own tree (an open panel or dialog, rendered at the end of <body>) is shut while the page
  // shows, and the page is never hidden by a dialog's aria-hidden on its siblings (break I1). Before the page's own focus
  // effect runs (a layout effect), so a dialog's focus trap cannot pull the focus back.
  const mine = React.useRef<HTMLDivElement>(null);
  // IR-15's own confirm dialog asks nothing while the page shows (an open question is answered no: the work is kept).
  React.useLayoutEffect(() => { holdConfirms(shown); return () => holdConfirms(false); }, [shown]);
  React.useLayoutEffect(() => {
    const own = mine.current?.closest("body > *");
    if (!shown || !own) return;
    const kept: [Element, string | null, string | null][] = [];
    for (const el of Array.from(document.body.children)) {
      if (el === own || el.tagName === "SCRIPT") continue;
      kept.push([el, el.getAttribute("inert"), el.getAttribute("aria-hidden")]);
      el.setAttribute("inert", ""); el.setAttribute("aria-hidden", "true");
    }
    const ownHidden = own.getAttribute("aria-hidden"); own.removeAttribute("aria-hidden");
    // The app behind may be wider than the window (a long word in its own error words, break m1): no page scroll under the cover.
    const html = document.documentElement, overflow = html.style.overflow; html.style.overflow = "hidden";
    return () => {
      for (const [el, inert, hidden] of kept) {
        if (inert === null) el.removeAttribute("inert"); else el.setAttribute("inert", inert);
        if (hidden === null) el.removeAttribute("aria-hidden"); else el.setAttribute("aria-hidden", hidden);
      }
      if (ownHidden !== null && own.isConnected) own.setAttribute("aria-hidden", ownHidden);
      html.style.overflow = overflow;
    };
  }, [shown]);
  // Ask again at the next check; a new answer (or Check now) moves it.
  React.useEffect(() => {
    if (!shown || !a) return;
    const t = setTimeout(() => void check(), Math.max(0, nextCheckAt(a) - Date.now()));
    return () => clearTimeout(t);
  }, [shown, a, check]);
  return <>
    <div ref={mine} inert={shown || undefined} aria-hidden={shown || undefined} style={{ display: "contents" }}>{children}</div>
    {shown ? <Page a={a!} onCheck={() => { setSaid(null); void check(); }} busy={busy} /> : null}
    {!shown && said !== null ? <p role="status" aria-live="polite" className="sr-only" data-mm-said>{said}</p> : null}
  </>;
}
