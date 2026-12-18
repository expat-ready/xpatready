// QA-1421 (WCAG 2.2 SC 2.2.1 Timing Adjustable, level A; Lead 19's brief): the signed-in portal warns before it signs a client out.
// 2 minutes before the session ends (warnLeadMs; half a test copy's shorter session) a dialog says when it ends, with
// "Stay signed in" (a new token of the same session, asked without the password, through stayPortalSession) and "Sign out". It takes the focus (Stay
// signed in first), Escape and a click outside leave it open (only its two buttons answer it), and on Stay the focus goes back
// where it was, the page and what was typed untouched. If the time runs out, session.ts ends the session and Sign in says so.
// The session's length is unchanged (60 minutes, local.ts): this adds a way to stay, not a longer session.
import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as React from "react";
import { Button } from "@/components/ui/controls";
import { isProblem } from "./contract";
import { COPY } from "./copy";
import { signOutPortal, stayPortalSession, usePortalExpiry, warnLeadMs } from "./session";

const clock = (at: number) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const left = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

export function SessionWarning({ token }: { token: string }) {
  const expiry = usePortalExpiry();
  const [now, setNow] = React.useState(() => Date.now());
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const stayRef = React.useRef<HTMLButtonElement>(null), back = React.useRef<Element | null>(null);
  const expiresAt = expiry?.expiresAt ?? 0, warnAt = expiresAt - warnLeadMs(expiry?.lengthS);
  const open = !!expiry && now >= warnAt && now < expiresAt;
  // One timer to the warning, then a tick each second while it shows (the countdown); none while the page is simply in use.
  const live = !!expiry;
  React.useEffect(() => {
    if (!live) return;
    if (Date.now() < warnAt) { const t = setTimeout(() => setNow(Date.now()), Math.min(warnAt - Date.now(), 2_147_000_000)); return () => clearTimeout(t); }
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, [live, warnAt, open]);   // keyed on the session's end (numbers, not the hook's new object each render; review r1 Nit 4)

  const stay = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try { await stayPortalSession(token); setBusy(false); }
    catch (x) { setBusy(false); setError(isProblem(x) && x.status === 0 ? COPY.noAnswer : COPY.stayFailed); requestAnimationFrame(() => stayRef.current?.focus()); }
  };
  const leave = async () => { setBusy(true); await signOutPortal(token); };
  if (!expiry) return null;
  return (
    <DialogPrimitive.Root open={open}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-black/40" />
        <DialogPrimitive.Content role="alertdialog" data-portal-timeout-warning
          onOpenAutoFocus={(e) => { e.preventDefault(); back.current = document.activeElement; stayRef.current?.focus(); }}
          // Escape and a click outside keep it open: leaving it unanswered would let the session run out (the brief).
          onEscapeKeyDown={(e) => e.preventDefault()} onPointerDownOutside={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => { e.preventDefault(); const el = back.current; back.current = null; if (el instanceof HTMLElement && el.isConnected) el.focus({ preventScroll: true }); }}
          className="fixed left-1/2 top-1/2 z-[60] flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-xl border border-border bg-surface-raised px-6 py-5 shadow-xl outline-none">
          <DialogPrimitive.Title className="text-lg font-semibold [overflow-wrap:anywhere]">{COPY.timeoutTitle}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-base [overflow-wrap:anywhere]" data-portal-timeout-words>{COPY.timeoutWords(clock(expiresAt))}</DialogPrimitive.Description>
          <p className="text-sm text-text-muted" data-portal-timeout-left>{COPY.timeoutLeft(left(expiresAt - now))}</p>
          {error ? <p role="alert" className="text-sm text-text-danger" data-portal-timeout-error>{error}</p> : null}
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" className="min-h-11" disabled={busy} onClick={() => void leave()} data-portal-timeout-sign-out>{COPY.signOut}</Button>
            <Button ref={stayRef} type="button" className="min-h-11" busy={busy} onClick={() => void stay()} data-portal-timeout-stay>{COPY.staySignedIn}</Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
