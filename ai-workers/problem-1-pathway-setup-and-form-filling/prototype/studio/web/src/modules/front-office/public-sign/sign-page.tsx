// FO-6cs (concept product/screens/fo-6cs-client-signing/concept.md; R1.55 W3, R1.61 W2-W3): the client's signing page at
// the emailed link's address, /sign/:token, public (no staff session). It walks FO-6's door (door.controller.ts): the
// state, the email code when the firm asks for one (P-564), the consent to sign electronically (AG-5-20), the signing
// frame (the door's session link: the fake's stand-in page on a copy, FO-6v's vendor later, held P-561), and Decline with
// an optional reason (FO-5d (1)). An ended link shows the door's sentence and nothing to press (BR-6); an unknown or
// tampered one the one "This link does not work." with no firm (BR-7). Every refusal sentence is the door's.
// FO-6j (R1.61, j_61 W4-W7): once signed, the same link shows the client's invoice (number, amount due) and Pay, which asks
// the door for FO-7c part 2a's pay link and opens its hosted payment page (or shows the firm's offline details when the
// card is not offered); once paid, the door's "used" sentence and nothing to press.
// Sample words; legal points (consent, decline): Unconfirmed: no counsel.
import * as React from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button, Field, Input, Notice, Textarea } from "@/components/ui/controls";
import { Loading } from "../sales/loading";
import { CodeSent, Consented, Declined, door, Hosted, isProblem, LOST, NO_ANSWER, payDoor, PayLink, untilServer, NOT_WORK, REASON_MAX, reasonCount, Session, State, Verified, type Offline, type Problem, type ToPay, type Waiting } from "./contract";
import { SignFrame } from "./frame";

type Step = "resume" | "code-ask" | "code-enter" | "consent" | "frame";
type View =
  | { kind: "loading" }
  | { kind: "not-found" }
  | { kind: "error"; message: string }
  | { kind: "ended"; state: string; message: string; firm: string }
  | { kind: "pay"; p: ToPay }
  | { kind: "waiting"; w: Waiting; step: Step; url?: string; expiresAt?: string };
const RENEW_MIN_MS = 60_000, RENEW_MAX_MS = 570_000;
const POLL_MS = 10_000, POLL_MAX_MS = 60_000;   // 6 reads a minute while the frame is shown, under the door's 30 per link; a failure doubles the wait (challenge M3)

/** The view a refusal leads to, or null when the refusal belongs on the field that asked (a wrong code, a long reason). */
function endedBy(p: Problem, firm: string): View | null {
  if (p.status === 404) return { kind: "not-found" };
  if (p.status === 409 && p.state) return { kind: "ended", state: p.state, message: p.detail ?? "", firm: p.firm ?? firm };
  return null;   // a lost answer (status 0) stays on the field that asked, with what was typed (review I3)
}

/** The link's view from its state alone, drawn at once (challenge m3: Decline shows without waiting for the probe). */
async function resolve(token: string): Promise<View> {
  try {
    const s = await door(token, "", State);
    return s.state === "WAITING" ? { kind: "waiting", w: s, step: "resume" } : s.state === "TO_PAY" ? { kind: "pay", p: s } : { kind: "ended", state: s.state, message: s.message, firm: s.firm };
  } catch (e) {
    const p = isProblem(e) ? e : null;
    return p?.status === 404 ? { kind: "not-found" } : { kind: "error", message: p?.detail ?? NO_ANSWER };
  }
}
/** Where a waiting link resumes in this browser (a reload never asks twice; challenge m1): 200 → the frame; 409
 *  CONSENT_NEEDED → the consent (the code was given); 401 → the code (or the consent when the code is off); an ended
 *  link → its state. Called only for a waiting link. */
async function resume(token: string, w: Waiting): Promise<View> {
  try {
    const sess = await door(token, "/session", Session);
    return { kind: "waiting", w, step: "frame", url: sess.url, expiresAt: sess.expiresAt };
  } catch (e) {
    const p = isProblem(e) ? e : null, gone = p ? endedBy(p, w.firm) : null;
    if (gone && p?.status !== 0) return gone;
    return { kind: "waiting", w, step: p?.code === "CONSENT_NEEDED" || !w.codeRequired ? "consent" : "code-ask" };
  }
}

export function SignPage() {
  const { token = "" } = useParams();
  // The first reads through the query cache (no retry: a refusal is an answer); every later change is the page's own.
  const once = { retry: false, staleTime: Infinity, gcTime: 0, refetchOnWindowFocus: false } as const;
  const first = useQuery({ queryKey: ["sign-door", token], queryFn: () => resolve(token), ...once });
  const [own, setView] = React.useState<View | null>(null);
  const waiting = first.data?.kind === "waiting" ? first.data.w : null;
  const probe = useQuery({ queryKey: ["sign-door", token, "resume"], queryFn: () => resume(token, waiting!), enabled: !!waiting && !own, ...once });
  const view: View = own ?? (waiting && probe.data ? probe.data : first.data) ?? { kind: "loading" };
  const firm = view.kind === "waiting" ? view.w.firm : view.kind === "ended" ? view.firm : view.kind === "pay" ? view.p.firm : undefined;
  const load = React.useCallback(async () => {
    setView({ kind: "loading" });
    const v = await resolve(token);
    setView(v.kind === "waiting" ? await resume(token, v.w) : v);
  }, [token]);

  if (view.kind === "loading") return <SignFrame title="Your agreement"><Loading label="Loading your agreement" rows={3} /></SignFrame>;
  if (view.kind === "not-found") return <SignFrame title={NOT_WORK}><Plain state="not-found" text={NOT_WORK} /></SignFrame>;
  if (view.kind === "error") return <SignFrame title="Your agreement"><Plain state="error" text={view.message} /></SignFrame>;
  if (view.kind === "pay") return <SignFrame firm={firm} title="Pay your invoice"><PayView token={token} p={view.p} setView={setView} reload={load} /></SignFrame>;
  if (view.kind === "ended") return <SignFrame firm={firm} title={view.message}><Plain state={view.state.toLowerCase()} text={view.message} firm={firm} /></SignFrame>;
  return (
    <SignFrame firm={firm} title={`Sign your ${view.w.document}`}>
      <WaitingView token={token} view={view} setView={setView} reload={load} />
    </SignFrame>
  );
}

/** The door's English sentence with the firm's name isolated (break m4: an Arabic or Hebrew name must not turn the whole
 *  sentence right to left). */
function Said({ text, firm }: { text: string; firm?: string }) {
  if (!firm || !text.includes(firm)) return <>{text}</>;
  const parts = text.split(firm);
  return <>{parts.map((x, i) => <React.Fragment key={i}>{i ? <bdi>{firm}</bdi> : null}{x}</React.Fragment>)}</>;
}

/** A sentence and nothing to press: ended, not found, or no answer. Focus starts on it so it is read first. */
function Plain({ state, text, firm }: { state: string; text: string; firm?: string }) {
  const h = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => { h.current?.focus(); }, [text]);
  return <h1 ref={h} tabIndex={-1} className="text-xl font-semibold outline-none [overflow-wrap:anywhere]" data-sign-state={state}><Said text={text} firm={firm} /></h1>;
}

function WaitingView({ token, view, setView, reload }: { token: string; view: Extract<View, { kind: "waiting" }>; setView: (v: View) => void; reload: () => Promise<void> }) {
  const { w, step } = view;
  const steps: { key: Step[]; label: string }[] = [
    ...(w.codeRequired ? [{ key: ["code-ask", "code-enter"] as Step[], label: "Confirm it is you" }] : []),
    { key: ["consent"], label: "Agree to sign electronically" },
    { key: ["frame"], label: "Sign" },
  ];
  const at = steps.findIndex((s) => s.key.includes(step));
  const [moved, setMoved] = React.useState(false);
  const go = (next: Step, url?: string, expiresAt?: string) => { setMoved(true); setView({ ...view, step: next, url, expiresAt }); };
  /** A refusal that ended the link or lost it changes the whole page; else the step shows it on its field. */
  const fail = (e: unknown): Problem => {
    const p: Problem = isProblem(e) ? e : { status: 0, fields: {} };
    const v = endedBy(p, w.firm);
    if (v) setView(v);
    return p;
  };
  const [declining, setDeclining] = React.useState(false);
  const [why, setWhy] = React.useState<string | null>(null);   // break m3: why the code is asked again

  return (
    <div className="flex flex-col gap-6" data-sign-state="waiting">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold [overflow-wrap:anywhere]"><Said text={w.message} firm={w.firm} /></h1>
        <p className="text-sm text-text-muted">Version {w.version} · Sent for your signature</p>
      </div>
      <ol className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Steps">
        {steps.map((s, i) => (
          <li key={s.label} aria-current={i === at ? "step" : undefined} className={i === at ? "font-semibold text-text" : i < at ? "text-text-muted line-through decoration-1" : "text-text-muted"}>
            {i + 1}. {s.label}{i < at ? <span className="sr-only"> (done)</span> : null}
          </li>
        ))}
      </ol>
      {!declining ? (
        <MovedBy.Provider value={moved}><section aria-labelledby="sign-step" className="flex flex-col gap-4 rounded-lg border border-border bg-surface-raised p-4">
          {step === "resume" ? <Loading label="Opening your agreement" rows={1} /> : null}
          {step === "code-ask" || step === "code-enter" ? <CodeStep token={token} why={why} sent={step === "code-enter"} onSent={() => go("code-enter")} onVerified={() => go("consent")} onCodeOff={() => go("consent")} fail={fail} /> : null}
          {step === "consent" ? <ConsentStep token={token} w={w} onOpened={(url, at) => go("frame", url, at)} onNeedCode={(why) => { setWhy(`Your signing session ended. ${why}`); go("code-ask"); }} onChanged={reload} fail={fail} /> : null}
          {step === "frame" && view.url ? <FrameStep token={token} url={view.url} expiresAt={view.expiresAt} firm={w.firm} setView={setView} onRenew={(url, at) => setView({ ...view, url, expiresAt: at })} onEnded={(why) => { setWhy(`Your signing session ended. ${why}`); go(w.codeRequired ? "code-ask" : "consent"); }} /> : null}
        </section></MovedBy.Provider>
      ) : null}
      <DeclinePanel token={token} firm={w.firm} open={declining} setOpen={setDeclining} setView={setView} fail={fail} />
    </div>
  );
}

/** Focus moves to a step's heading when the step appears, so a keyboard or screen-reader user lands on it. */
const MovedBy = React.createContext(false);
function StepHeading({ children }: { children: React.ReactNode }) {
  const h = React.useRef<HTMLHeadingElement>(null), moved = React.useContext(MovedBy);
  React.useEffect(() => { if (moved) h.current?.focus(); }, [moved]);   // not on the page's first draw: focus starts at the top
  return <h2 id="sign-step" ref={h} tabIndex={-1} className="text-base font-semibold outline-none">{children}</h2>;
}

function CodeStep({ token, why, sent, onSent, onVerified, onCodeOff, fail }: { token: string; why: string | null; sent: boolean; onSent: () => void; onVerified: () => void; onCodeOff: () => void; fail: (e: unknown) => Problem }) {
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [note, setNote] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<"send" | "verify" | null>(null);
  const ask = async (resend: boolean) => {
    setBusy("send"); setError(null);
    try { await door(token, "/code", CodeSent, resend ? { resend: true } : {}); setNote(resend ? "We sent a new code." : null); onSent(); }
    catch (e) { const p = fail(e); if (p.code === "CODE_OFF") onCodeOff(); else if (!p.state && p.status !== 404) setError(p.detail ?? LOST); }
    finally { setBusy(null); }
  };
  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.replace(/\s/g, ""))) { setError("Enter the 6 digits from the email."); return; }
    setBusy("verify"); setError(null);
    try { await door(token, "/code/verify", Verified, { code: code.replace(/\s/g, "") }); onVerified(); }
    catch (e2) { const p = fail(e2); if (p.code === "CODE_OFF") onCodeOff(); else if (!p.state && p.status !== 404) setError(p.fields.code ?? p.detail ?? LOST); }
    finally { setBusy(null); }
  };
  if (!sent) return (
    <>
      <StepHeading>Confirm it is you</StepHeading>
      {why ? <p role="status" className="text-sm font-medium" data-session-ended>{why}</p> : null}
      <p className="text-sm">We will email a 6-digit code to the address this link was sent to.</p>
      {error ? <p role="alert" className="text-sm text-text-danger">{error}</p> : null}
      <div><Button size="lg" onClick={() => void ask(false)} busy={busy === "send"}>Send me a code</Button></div>
    </>
  );
  return (
    <form onSubmit={verify} noValidate className="flex flex-col gap-4">
      <StepHeading>Confirm it is you</StepHeading>
      <p className="text-sm" role="status">{note ?? "We sent a 6-digit code to the email address this link was sent to."}</p>
      <Field label="Code from the email" error={error}>
        <Input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={12} className="h-11 max-w-48 text-base tracking-widest" />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" type="submit" busy={busy === "verify"}>Confirm code</Button>
        <Button size="lg" variant="link" type="button" onClick={() => void ask(true)} disabled={busy !== null}>Send a new code</Button>
      </div>
    </form>
  );
}

function ConsentStep({ token, w, onOpened, onNeedCode, onChanged, fail }: { token: string; w: Waiting; onOpened: (url: string, expiresAt: string) => void; onNeedCode: (why: string) => void; onChanged: () => Promise<void>; fail: (e: unknown) => Problem }) {
  const [agree, setAgree] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const id = React.useId();
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agree) { setError("Tick the box to agree to sign electronically, or decline below."); return; }
    setBusy(true); setError(null);
    try {
      await door(token, "/consent", Consented, { agree: true, consentTextVersion: w.consentTextVersion });
      const s = await door(token, "/session", Session);
      onOpened(s.url, s.expiresAt);
    } catch (e2) {
      const p = fail(e2);
      if (p.code === "SESSION_NEEDED" && w.codeRequired) onNeedCode(p.detail ?? "Enter the code we emailed you first.");
      else if (p.code === "CONSENT_CHANGED") await onChanged();
      else if (!p.state && p.status !== 404) setError(p.detail ?? LOST);
    } finally { setBusy(false); }
  };
  return (
    <form onSubmit={go} noValidate className="flex flex-col gap-4">
      <StepHeading>Agree to sign electronically</StepHeading>
      <div className="flex items-start gap-3">
        <input id={id} type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); setError(null); }} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-err` : undefined} className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary,#0b5fa5)]" />
        <label htmlFor={id} dir="auto" className="text-sm">{w.consentText}</label>
      </div>
      {error ? <p id={`${id}-err`} role="alert" className="text-sm text-text-danger">{error}</p> : null}
      <div><Button size="lg" type="submit" busy={busy}>Continue to sign</Button></div>
    </form>
  );
}

/** The signing frame and a new-tab link for a frame that does not load; the state is re-read until the door ends it. */
function FrameStep({ token, url, expiresAt, firm, setView, onRenew, onEnded }: { token: string; url: string; expiresAt?: string; firm: string; setView: (v: View) => void; onRenew: (url: string, expiresAt: string) => void; onEnded: (why: string) => void }) {
  // Review nit 1 (challenge m2): the frame's link lasts a few minutes (the fake's 10); a fresh one is asked for 30 s before
  // it ends, so a client who reads slowly is never shown "This test link does not work.".
  React.useEffect(() => {
    const left = expiresAt ? untilServer(expiresAt) : NaN;
    if (!Number.isFinite(left)) return;
    // On the server's clock (break round 2 M2), never sooner than a minute nor later than 9.5 minutes (the fake's link is 10).
    const t = window.setTimeout(() => { void door(token, "/session", Session).then((s) => onRenew(s.url, s.expiresAt), (e) => { if (isProblem(e) && e.code === "SESSION_NEEDED") onEnded(e.detail ?? "Enter the code we emailed you first."); }); }, Math.min(RENEW_MAX_MS, Math.max(RENEW_MIN_MS, left - 30_000)));
    return () => window.clearTimeout(t);
  }, [token, expiresAt, onRenew, onEnded]);
  React.useEffect(() => {
    let stop = false, wait = POLL_MS, timer = 0;
    const check = async () => {
      if (stop) return;
      if (document.visibilityState === "visible") {
        try {
          const s = await door(token, "", State);
          wait = POLL_MS;
          if (!stop && s.state === "TO_PAY") { stop = true; setView({ kind: "pay", p: s }); return; }   // FO-6j: signed, the invoice to pay next
          if (!stop && s.state !== "WAITING") { stop = true; setView({ kind: "ended", state: s.state, message: s.state === "SIGNED" ? `${s.message} You can close this page.` : s.message, firm: s.firm }); return; }
        } catch (e) {
          if (!stop && isProblem(e) && e.status === 404) { stop = true; setView({ kind: "not-found" }); return; }
          wait = Math.min(wait * 2, POLL_MAX_MS);   // a 429 or a lost answer: wait longer, never stop the page
        }
      }
      if (!stop) timer = window.setTimeout(() => void check(), wait);
    };
    timer = window.setTimeout(() => void check(), wait);
    return () => { stop = true; window.clearTimeout(timer); };
  }, [token, setView]);
  return (
    <>
      <StepHeading>Sign</StepHeading>
      <p className="text-sm [overflow-wrap:anywhere]">Read the agreement from <bdi>{firm}</bdi> below and sign it there. This page updates when your signature is recorded.</p>
      <iframe src={url} title="Signing page" referrerPolicy="no-referrer" className="h-[70vh] min-h-96 w-full rounded-lg border border-border bg-white" data-signing-frame />
      <p className="text-sm"><a href={url} target="_blank" rel="noopener noreferrer" className="text-text-link underline">Open the signing page in a new tab</a> if it does not show above.</p>
    </>
  );
}

/** FO-6j: the Pay step. The door's sentence (signed; the invoice and the amount), the invoice in a line, and one Pay
 *  button: it asks the door for the pay link, then the pay door for its hosted page, and goes there. A refusal that ends
 *  the link (used, expired) changes the page; the card not offered shows the firm's offline details or contact line. */
function PayView({ token, p, setView, reload }: { token: string; p: ToPay; setView: (v: View) => void; reload: () => Promise<void> }) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [offline, setOffline] = React.useState<Offline | null>(null);
  const h = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => { h.current?.focus(); }, []);
  // Break m8: Back from the hosted payment page may restore this page from the browser's cache with Pay still busy.
  React.useEffect(() => { const back = (e: PageTransitionEvent) => { if (e.persisted) setBusy(false); }; window.addEventListener("pageshow", back); return () => window.removeEventListener("pageshow", back); }, []);
  const amount = `${p.invoice.currency} ${p.invoice.amountDue}`;
  const pay = async () => {
    // Break m5: no card here (the firm's account, or none on this server): Pay shows the firm's own way to pay at once,
    // with no call, so nothing is bound and no card page is promised.
    if (!p.card.offered) { setOffline(p.offline ?? { message: "Online payment is not available right now.", details: null, contact: `Please contact ${p.firm} to arrange payment.`, reference: p.invoice.number }); return; }
    setBusy(true); setError(null);
    let link: { payDoor: string } | null = null;
    try {
      link = await door(token, "/pay", PayLink, { invoice: p.invoice.number });   // break M4: only the invoice shown
      const hosted = await payDoor(`${link.payDoor}/session`, Hosted);
      window.location.assign(hosted.url);
    } catch (e) {
      const q: Problem = isProblem(e) ? e : { status: 0, fields: {} };
      setBusy(false);
      if (q.offline) { setOffline(q.offline); return; }
      if (q.status === 0) { setError(LOST); return; }
      // The signing door's own refusal that ends the link (used, replaced, expired) changes the page; any other refusal,
      // and every refusal from the pay door (a 404 there is the pay link's, not this link's: break m7), re-reads this
      // link's state, so the page shows what is true now (break m2: the invoice changed under the click).
      const v = link ? null : endedBy(q, p.firm);
      if (v) { setView(v); return; }
      // Break m10: only a 404 or 409 means the link or its invoice changed; a 429 or a server error keeps the page and says why.
      if (q.status === 404 || q.status === 409) { await reload(); return; }
      setError(q.detail ?? LOST);
    }
  };
  return (
    <div className="flex flex-col gap-6" data-sign-state="to_pay">
      <h1 ref={h} tabIndex={-1} className="text-xl font-semibold outline-none [overflow-wrap:anywhere]"><Said text={p.message} firm={p.firm} /></h1>
      <ol className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Steps">
        <li className="text-text-muted line-through decoration-1">1. Sign<span className="sr-only"> (done)</span></li>
        <li aria-current="step" className="font-semibold text-text">2. Pay</li>
      </ol>
      <section aria-labelledby="pay-step" className="flex flex-col gap-4 rounded-lg border border-border bg-surface-raised p-4" data-pay-step>
        <h2 id="pay-step" className="text-base font-semibold">Pay</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-text-muted">Invoice</dt><dd data-invoice-number>{p.invoice.number}</dd>
          <dt className="text-text-muted">Amount due</dt><dd className="font-semibold" data-amount-due>{amount}</dd>
        </dl>
        {offline ? (
          <div role="status" className="flex flex-col gap-2 text-sm" data-pay-offline>
            <p className="font-medium">{offline.message}</p>
            {offline.details ? <p className="whitespace-pre-line [overflow-wrap:anywhere]">{offline.details}</p> : null}
            {offline.contact ? <p className="[overflow-wrap:anywhere]">{offline.contact}</p> : null}
            <p>Reference: {offline.reference}</p>
          </div>
        ) : (
          <>
            <p className="text-sm">{p.card.offered ? "You pay by card on a secure payment page. This page does not see your card." : `Pay shows how ${p.firm} takes payment.`}</p>
            {error ? <p role="alert" className="text-sm text-text-danger">{error}</p> : null}
            <div><Button size="lg" onClick={() => void pay()} busy={busy}>Pay {amount}</Button></div>
          </>
        )}
      </section>
    </div>
  );
}

function DeclinePanel({ token, firm, open, setOpen, setView, fail }: { token: string; firm: string; open: boolean; setOpen: (o: boolean) => void; setView: (v: View) => void; fail: (e: unknown) => Problem }) {
  const [reason, setReason] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const opener = React.useRef<HTMLButtonElement>(null), heading = React.useRef<HTMLHeadingElement>(null), wasOpen = React.useRef(false);
  React.useEffect(() => {
    if (open) heading.current?.focus(); else if (wasOpen.current) opener.current?.focus();
    wasOpen.current = open;
  }, [open]);
  const n = reasonCount(reason), over = n > REASON_MAX;
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const d = await door(token, "/decline", Declined, reason.trim() ? { reason } : {});
      setView({ kind: "ended", state: "declined-now", message: d.message, firm: d.firm });
    } catch (e2) { const p = fail(e2); if (!p.state && p.status !== 404) setError(p.fields.reason ?? p.detail ?? LOST); }
    finally { setBusy(false); }
  };
  if (!open) return (
    <div className="border-t border-border pt-4">
      <Button ref={opener} variant="outline" size="lg" onClick={() => setOpen(true)}>Decline to sign</Button>
    </div>
  );
  return (
    <form onSubmit={send} noValidate onKeyDown={(e) => { if (e.key === "Escape" && !busy) setOpen(false); }} aria-labelledby="decline-h" className="flex flex-col gap-4 rounded-lg border border-border border-l-4 border-l-danger bg-surface-raised p-4" data-decline-panel>
      <h2 id="decline-h" ref={heading} tabIndex={-1} className="text-base font-semibold outline-none">Decline this agreement?</h2>
      <Notice tone="warn" className="[overflow-wrap:anywhere]">If you decline, <bdi>{firm}</bdi> is told and this link stops working. They can send you a new version.</Notice>
      <Field label="Reason for declining (optional)" error={error} hint={<span className={over ? "text-text-danger" : undefined}>{n} of {REASON_MAX} characters</span>}>
        <Textarea value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }} rows={4} className="text-base" />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="destructive" size="lg" type="submit" busy={busy}>Decline agreement</Button>
        <Button variant="outline" size="lg" type="button" onClick={() => setOpen(false)} disabled={busy}>Keep the agreement</Button>
      </div>
    </form>
  );
}
