// PF-116 part 2 (R1.116; concept screens/PF-116/concept-part2.md SR-1 to SR-4, §8, §9; WCAG 2.2 SC 2.2.1 Timing Adjustable):
// our console's session clock. It reads part 1's GET /api/system/session as a background read (never the person's activity)
// at sign-in, every minute, on focus and when the tab becomes visible, and schedules from the server's milliseconds left and
// performance.now(), never from the browser's wall clock (challenge B2). 2 minutes before the idle sign-out (Sample) it shows
// "You will be signed out soon" with "Stay signed in"; at the due end one more read decides: the server's 401 ends the session
// with its words (session.ts), a failed read ends it here with the idle words (fail closed, M2), time left closes the warning.
// The 12-hour end cannot be extended: a notice 10 and 2 minutes before (M4). Keyboard or pointer input in a visible, focused
// tab counts as activity at most every 5 minutes (M7). DISABLED (no ends): nothing shows.
import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Button, Notice } from "@/components/ui/controls";
import { endSystemSession, staySignedIn, systemApi, SystemApiError, systemToken } from "./session";
import { AUTO_LOGOUT_COPY as C, END_READ_TIMEOUT_MS, idleWords, MAX_NOTICE_AT_MS, maxAgeWords, pingEveryMs, plan, READ_EVERY_MS, SessionRead, spokenWords } from "./auto-logout-contract";
import { localWords } from "./security-settings-contract";
import { momentWords } from "./contract";

/** Asks every mounted session clock to read the server now (after the Owner saves a new policy). */
export const SESSION_REREAD = "xr-system-session-reread";
export const rereadSession = () => window.dispatchEvent(new Event(SESSION_REREAD));

type Warn = { endsAt: number; idleMinutes: number };
type MaxNotice = { at: string; absoluteMinutes: number; urgent: boolean; sessionId: string };
/** The last ping, kept across pages (every console page mounts its own frame: round 3 challenge m2). */
let lastPing = 0;
/** The 12-hour end already acknowledged with "I understand" (kept across pages: review nit 2). */
let ackedEnd: string | null = null;   // the session id whose 12-hour end was acknowledged (round 2 R2-3: never a time that can flip)
/** The last answer and when it came (both clocks), kept across pages for this token (round 2: a page change while offline
 *  still ages the schedule instead of starting with nothing). */
let kept: { token: string; r: SessionRead; perf: number; wall: number } | null = null;
type Clock = { read: () => void; stayed: () => void };

export function SessionWatch() {
  const [warn, setWarn] = React.useState<Warn | null>(null), [notice, setNotice] = React.useState<MaxNotice | null>(null), [, setAcked] = React.useState(0);
  const clock = React.useRef<Clock | null>(null), warned = React.useRef(false);
  React.useEffect(() => { warned.current = warn !== null; }, [warn]);

  React.useEffect(() => {
    const token = systemToken() ?? "";
    let timers: number[] = [], gone = false;
    let last: SessionRead | null = kept?.token === token ? kept.r : null, lastAt = kept?.token === token ? kept.perf : 0, lastWall = kept?.token === token ? kept.wall : 0;
    if (!lastPing) lastPing = performance.now();   // the sign-in's own stay
    const clear = () => { for (const t of timers) clearTimeout(t); timers = []; };
    const later = (ms: number, fn: () => void) => { timers.push(window.setTimeout(fn, Math.min(Math.max(0, ms), 2_147_000_000))); };
    const apply = (r: SessionRead) => {
      last = r; lastAt = performance.now(); lastWall = Date.now(); kept = { token, r, perf: lastAt, wall: lastWall }; clear();
      const p = plan(r.session), at = lastAt;
      if (p.warnInMs === null || p.idleEndInMs === null) setWarn(null);
      else if (p.warnInMs <= 0) { setWarn({ endsAt: at + p.idleEndInMs, idleMinutes: r.session.idleMinutes }); later(p.idleEndInMs + 500, () => void read("idle")); }
      else { setWarn(null); later(p.warnInMs, () => void read()); }   // re-read before warning: someone's activity may have moved it (SR-2)
      if (p.maxEndInMs === null) { setNotice(null); return; }
      // The wall clock for the words only. At 2 minutes the notice is an alert dialog too, seen above any open dialog (round 3 M2).
      const show = () => { const left = p.maxEndInMs! - (performance.now() - at); setNotice({ at: new Date(Date.now() + left).toISOString(), absoluteMinutes: r.session.absoluteMinutes, urgent: left <= MAX_NOTICE_AT_MS[1] + 1_000, sessionId: r.session.id }); };
      if (p.noticeInMs.some((n) => n <= 0)) show(); else setNotice(null);
      for (const n of p.noticeInMs) if (n > 0) later(n, show);
      later(p.maxEndInMs + 500, () => void read("max"));
    };
    /** The last answer aged by the time since it came (a failed read keeps the schedule going: breaker M1, fail closed). */
    // The larger of the two clocks' elapsed time: performance.now() stops while a laptop sleeps, Date.now() does not (round 2
    // R2-1); the larger is the safe one (an earlier sign-out, never a later one).
    const aged = (r: SessionRead): SessionRead => { const el = Math.max(performance.now() - lastAt, Date.now() - lastWall), minus = (v: number | null) => (v === null ? null : v - el); return { ...r, session: { ...r.session, idleEndsInMs: minus(r.session.idleEndsInMs), maxEndsInMs: minus(r.session.maxEndsInMs) } }; };
    const read = async (atEnd: false | "idle" | "max" = false): Promise<void> => {
      const abort = new AbortController(), t = atEnd ? window.setTimeout(() => abort.abort(), END_READ_TIMEOUT_MS) : 0;
      try {
        const r = SessionRead.parse(await systemApi("/session", { background: true, signal: abort.signal }));
        if (!gone) apply(r);
      } catch (e) {
        // A 401 has ended the session already (systemApi; the card says why). Any other failure at a due end ends it here, in
        // that end's words (breaker m2); before it, the last answer's schedule goes on, aged (breaker M1), so a lost network
        // still reaches the warning and the end.
        if (gone || (e instanceof SystemApiError && e.status === 401)) return;
        if (atEnd === "max") endSystemSession("SESSION_MAX_AGE", maxAgeWords(last?.session.absoluteMinutes ?? 720));
        else if (atEnd === "idle") endSystemSession("SESSION_IDLE", idleWords(last?.session.idleMinutes ?? 60));
        else if (last) apply(aged(last));
      } finally { if (t) clearTimeout(t); }
    };
    clock.current = { read: () => void read(), stayed: () => { lastPing = performance.now(); void read(); } };
    void read();
    const every = window.setInterval(() => void read(), READ_EVERY_MS);
    const wake = () => { if (document.visibilityState === "visible") void read(); };
    const onReread = () => void read();
    // M7: a key or a press in this visible, focused tab is the person's activity (at most one stay per 5 minutes).
    const input = () => {
      if (warned.current || document.visibilityState !== "visible" || !document.hasFocus()) return;
      const now = performance.now();
      if (now - lastPing < pingEveryMs(last?.session.idleMinutes ?? 60)) return;
      lastPing = now;
      void staySignedIn().then(() => read(), () => undefined);
    };
    window.addEventListener("focus", wake); document.addEventListener("visibilitychange", wake); window.addEventListener(SESSION_REREAD, onReread);
    document.addEventListener("keydown", input, true); document.addEventListener("pointerdown", input, true);
    return () => {
      gone = true; clear(); clearInterval(every); clock.current = null;
      window.removeEventListener("focus", wake); document.removeEventListener("visibilitychange", wake); window.removeEventListener(SESSION_REREAD, onReread);
      document.removeEventListener("keydown", input, true); document.removeEventListener("pointerdown", input, true);
    };
  }, []);

  return <>
    {notice ? <MaxNoticeBand at={notice.at} absoluteMinutes={notice.absoluteMinutes} /> : null}
    {warn ? <Warning warn={warn} onStayed={() => clock.current?.stayed()} />
      : notice?.urgent && ackedEnd !== notice.sessionId ? <MaxEndDialog at={notice.at} absoluteMinutes={notice.absoluteMinutes} onOk={() => { ackedEnd = notice.sessionId; setAcked((n) => n + 1); }} /> : null}
  </>;
}

function MaxNoticeBand({ at, absoluteMinutes }: { at: string; absoluteMinutes: number }) {
  const local = localWords(at);
  return (
    <Notice tone="warn" className="mb-4">
      <span data-max-notice>{C.maxNotice(`${momentWords(at)}${local ? ` (${local})` : ""}`)} {C.maxWhy(absoluteMinutes)}</span>
    </Notice>
  );
}

/** The 12-hour end, 2 minutes before: one acknowledgement, no extend (the policy); the band stays after it. */
function MaxEndDialog({ at, absoluteMinutes, onOk }: { at: string; absoluteMinutes: number; onOk: () => void }) {
  const ok = React.useRef<HTMLButtonElement>(null), from = React.useRef<HTMLElement | null>(null);
  React.useLayoutEffect(() => { from.current = document.activeElement as HTMLElement | null; }, []);
  const local = localWords(at);
  return (
    <DialogPrimitive.Root open onOpenChange={() => undefined}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-[2px]" />
        <DialogPrimitive.Content role="alertdialog" aria-modal="true" data-max-end-dialog
          onOpenAutoFocus={(e) => { e.preventDefault(); ok.current?.focus(); }}
          onCloseAutoFocus={(e) => { const el = from.current; if (el?.isConnected) { e.preventDefault(); el.focus(); } }}
          onEscapeKeyDown={(e) => { e.preventDefault(); onOk(); }} onPointerDownOutside={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}
          className="fixed left-1/2 top-1/2 z-[60] flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-xl border border-border bg-surface-raised p-6 shadow-xl outline-none">
          <DialogPrimitive.Title className="text-base font-semibold">{C.maxTitle}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-sm">{C.maxNotice(`${momentWords(at)}${local ? ` (${local})` : ""}`)} {C.maxWhy(absoluteMinutes)}</DialogPrimitive.Description>
          <div className="flex justify-end"><Button ref={ok} className="max-sm:min-h-11" onClick={onOk} data-max-ok>{C.maxOk}</Button></div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function Warning({ warn, onStayed }: { warn: Warn; onStayed: () => void }) {
  const [left, setLeft] = React.useState(() => warn.endsAt - performance.now()), [busy, setBusy] = React.useState(false), [error, setError] = React.useState<string | null>(null);
  // Breaker m7: the live region is in the page empty first and filled a moment later, so the time left is announced at open.
  const [spoken, setSpoken] = React.useState("");
  // Once per opening (round 2 Nit 6 / R2-2: a re-read moves endsAt, never a new announcement).
  const endsAt = React.useRef(warn.endsAt);
  React.useEffect(() => { endsAt.current = warn.endsAt; }, [warn.endsAt]);
  React.useEffect(() => { const t = window.setTimeout(() => setSpoken(spokenWords(endsAt.current - performance.now())), 150); return () => clearTimeout(t); }, []);
  const from = React.useRef<HTMLElement | null>(null), stay = React.useRef<HTMLButtonElement>(null), said30 = React.useRef(false);
  React.useLayoutEffect(() => { from.current = document.activeElement as HTMLElement | null; }, []);   // where the focus goes back
  React.useEffect(() => {
    const tick = window.setInterval(() => {
      const l = warn.endsAt - performance.now(); setLeft(l);
      if (!said30.current && l <= 30_000) { said30.current = true; setSpoken(spokenWords(l)); }   // announced at open and at 30 s only
    }, 1000);
    return () => clearInterval(tick);
  }, [warn.endsAt]);
  // m2: a hidden tab says so in its title while the warning is up.
  React.useEffect(() => {
    const was = document.title;
    const flip = () => { document.title = document.visibilityState === "hidden" ? C.hiddenTitle : was; };
    flip(); document.addEventListener("visibilitychange", flip);
    return () => { document.removeEventListener("visibilitychange", flip); document.title = was; };
  }, []);
  const doStay = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try { await staySignedIn(); onStayed(); }
    catch (e) { if (!(e instanceof SystemApiError && e.status === 401)) setError(C.stayFailed); }
    finally { setBusy(false); requestAnimationFrame(() => stay.current?.focus()); }   // breaker m4: Enter retries
  };
  return (
    <DialogPrimitive.Root open onOpenChange={() => undefined}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-[2px]" />
        <DialogPrimitive.Content role="alertdialog" aria-modal="true" data-session-warning
          onOpenAutoFocus={(e) => { e.preventDefault(); stay.current?.focus(); }}
          onCloseAutoFocus={(e) => { const el = from.current; if (el?.isConnected) { e.preventDefault(); el.focus(); } }}
          onEscapeKeyDown={(e) => { e.preventDefault(); void doStay(); }}   // Escape = Stay signed in (the safe choice; said in the hint)
          onPointerDownOutside={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}
          className="fixed left-1/2 top-1/2 z-[60] flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-xl border border-border bg-surface-raised p-6 shadow-xl outline-none">
          <DialogPrimitive.Title className="text-base font-semibold">{C.warnTitle}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-sm">
            {C.warnLead(warn.idleMinutes)} <span aria-hidden="true" className="font-semibold tabular-nums" data-countdown>{C.warnIn(left)}</span>
          </DialogPrimitive.Description>
          <p className="sr-only" aria-live="assertive" data-spoken>{spoken}</p>
          <p className="text-xs text-text-muted">{C.warnHint}</p>
          {error ? <p role="alert" className="text-sm text-text-danger" data-stay-error>{error}</p> : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" className="max-sm:min-h-11" onClick={() => endSystemSession(null)} data-warning-sign-out>{C.signOut}</Button>
            <Button ref={stay} busy={busy} className="max-sm:min-h-11" onClick={() => void doStay()} data-stay>{C.stay}</Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
