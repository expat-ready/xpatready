// PF-113 part 2 (R1.113; concept screens/PF-113/concept-part2.md BR-8 to BR-10, §4, §5; SA-12-20): the firm and client
// app's maintenance page. While the guard answers MAINTENANCE_MODE (lib/maintenance.ts notices it), this page covers the
// app; the app stays mounted underneath and `inert`, so a half-filled form keeps what was typed (BR-10). Both messages,
// English then French; the estimated end in the reader's own time; it asks again by itself (at most every 30 s, BR-9)
// and "Check now" asks at once. When the door is open the page goes, every on-screen read is fetched again, the focus
// returns where it was and "ExpatReady is back." is said once. Never on our console (/system): its calls are never closed.
import * as React from "react";
import { queryClient } from "@/lib/api";
import { localClock, localMoment, MAINTENANCE_COPY as C, maintenanceState, onMaintenance, PROBE_PATH, probeOutcome, setMaintenance, STARTING_UP_MAX_S, takeFocusBefore, waitSeconds, type MaintenanceAnswer } from "@/lib/maintenance";
import { Button } from "@/components/ui/controls";

const useMaintenance = () => React.useSyncExternalStore(onMaintenance, maintenanceState, maintenanceState);
/** When the page asks again: the wait counted from when the answer came. */
export const nextCheckAt = (a: MaintenanceAnswer) => a.receivedAt + waitSeconds(a.retryAfterS) * 1000;

function Page({ a, onCheck, busy }: { a: MaintenanceAnswer; onCheck: () => void; busy: boolean }) {
  const heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => { heading.current?.focus(); }, []);
  const startingUp = a.retryAfterS !== null && a.retryAfterS <= STARTING_UP_MAX_S && !a.estimatedEnd;
  const late = a.estimatedEnd ? Date.parse(a.estimatedEnd) < a.receivedAt : false, next = nextCheckAt(a);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-surface-sunken p-4" data-maintenance-page>
      <main aria-labelledby="mm-heading" className="w-full max-w-xl rounded-xl border border-border bg-surface-raised p-6 shadow-sm">
        <h1 id="mm-heading" ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">{C.en.heading}</h1>
        <p lang="fr" className="mt-0.5 text-sm text-text-muted">{C.fr.heading}</p>
        <p className="mt-4 border-l-4 border-border pl-3 text-sm [overflow-wrap:anywhere]" data-mm-message="en">{a.en}</p>
        <p lang="fr" className="mt-3 border-l-4 border-border pl-3 text-sm [overflow-wrap:anywhere]" data-mm-message="fr">{a.fr}</p>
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

/** Wraps the app: the app stays mounted (inert while the page shows); the page and its live region sit outside it. */
export function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const a = useMaintenance();
  // The router lives inside each workspace tab, below this gate; while the page shows the app is inert and nothing can
  // navigate, and our console's calls are never closed, so the address at render is enough.
  const shown = !!a && !/^\/system(\/|$)/.test(window.location.pathname);
  const [busy, setBusy] = React.useState(false), [said, setSaid] = React.useState("");
  const check = React.useCallback(async () => {
    setBusy(true);
    let status: number | null;
    try { status = (await fetch(PROBE_PATH, { cache: "no-store", headers: { accept: "application/json" } })).status; } catch { status = null; }
    setBusy(false);
    if (probeOutcome(status) === "open") {
      setMaintenance(null);
      void queryClient.invalidateQueries();
      const el = takeFocusBefore();
      requestAnimationFrame(() => { if (el?.isConnected) el.focus(); else document.querySelector<HTMLElement>("h1")?.focus(); });
      setSaid(`${C.en.back} ${C.fr.back}`);
    } else if (status !== 503) {
      // No answer or another 5xx (a restart): no new maintenance answer came, so count the next wait from now (M2).
      const cur = maintenanceState(); if (cur) setMaintenance({ ...cur, receivedAt: Date.now() });
    }   // A 503 MAINTENANCE_MODE: the observer has set the new answer, and the next wait counts from it.
  }, []);
  // Ask again at the next check; a new answer (or Check now) moves it.
  React.useEffect(() => {
    if (!shown || !a) return;
    const t = setTimeout(() => void check(), Math.max(0, nextCheckAt(a) - Date.now()));
    return () => clearTimeout(t);
  }, [shown, a, check]);
  return <>
    <div inert={shown || undefined} aria-hidden={shown || undefined} style={{ display: "contents" }}>{children}</div>
    {shown ? <Page a={a!} onCheck={() => { setSaid(""); void check(); }} busy={busy} /> : null}
    <p role="status" aria-live="polite" className="sr-only" data-mm-said>{shown ? "" : said}</p>
  </>;
}
