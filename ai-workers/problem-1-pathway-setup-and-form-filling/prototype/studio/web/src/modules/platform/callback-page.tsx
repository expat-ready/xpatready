// PF-6 part 1 (PF-4b's hand-off: provider.ts gives /sign-in/callback#code=…): the public page the sign-in link opens.
// The code is read from the address and taken out of it before anything is sent (history.replaceState), so a reload,
// the history list or a shared screenshot never holds it and a reload never posts it twice. The code goes in the body of
// POST /api/platform/session/callback (never in a URL), with no bearer token (an older tab's session is not proof).
// PF-4bs3b (part 3b; R1.1, R1.5): on Cognito the code alone answers {step: "set-password", email} and uses nothing up. The page
// then shows the set-password form; the code waits in this component's memory only (a ref: never the address, storage or the
// form) for the second post, {code, password}. That answers the sign-in door's password step (set-up of the authenticator
// app, or the code), shown by PasswordSignIn's own code step; a {token} answer signs in at once. A password the rule refuses
// (422) keeps the form and the code; a refused code (401) is the used link, with "ask your Owner" (self-service is DD-7a).
import * as React from "react";
import { Link, Navigate } from "react-router-dom";
import { Frame } from "@/components/frame";
import { Button, Field, Input, Notice } from "@/components/ui/controls";
import { problemOf } from "@/modules/front-office/sales/contract";
import { SignInCard } from "./frame";
import { PasswordSignIn, type Start } from "./password-sign-in";
import { setStaffToken, staffToken, useStaffToken } from "./session";

const USED = "This sign-in link has been used or has expired. Sign in again.";
/** PF-4bs3b: a set-password link that no longer works (used, or older than 60 minutes). */
const ASK_OWNER = "Ask your firm's Owner to send a new set-password link.";
/** The password rule as the server words it (provider.ts PASSWORD_RULE_WORDS; the web cannot import the API, so
 *  check_pf4bs3b_set_password_page.ts fails when the two differ); the server decides, this only says it first. */
const PASSWORD_RULE_WORDS = "Use 12 to 256 characters, with an upper-case letter, a lower-case letter and a digit, and no space at the start or end.";
const MAYBE_SET = "Your password may already be set: sign in below with your email and the password you chose.";
const UNREACHABLE = "Could not reach the server, so your password was not set. Check your connection and try again.";
/** Codes this page has sent already (React's development double effect, a second mount): each is posted once. */
const sent = new Set<string>();
/** The newest code this page posted: only its answer may change the session (break M1: an older link's late answer
 *  never replaces a later sign-in). */
let latest: string | null = null;
/** The post still waiting for its answer, if any: a mount with nothing to post waits for it, then decides (PF-6f). */
let pending: Promise<void> | null = null, posts = 0;

export function CallbackPage() {
  const [state, setState] = React.useState<{ step: "working" | "done" | "refused" | "set-password"; words?: string; tokenThen?: string | null; email?: string; askOwner?: boolean }>({ step: "working" });
  /** PF-4bs3b: the set-password code, in memory only, for the {code, password} post. */
  const codeRef = React.useRef<string | null>(null);
  const token = useStaffToken();
  // A link opened while this page is already showing changes only the part after "#" (no reload): each one is taken (break M2).
  React.useEffect(() => {
    // Nothing to post (Back, a reload, a bare visit, a code already sent): decide from the session once no post is on its
    // way, unless this page has already decided (PF-6f DW1; review m1).
    const decide = async () => {
      while (pending) await pending;
      setState((s) => (s.step !== "working" ? s : staffToken() ? { step: "done" } : { step: "refused", words: USED, tokenThen: null }));
    };
    const take = () => {
      const code = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("code");
      if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname);
      if (!code || sent.has(code)) { void decide(); return; }
      sent.add(code);
      latest = code;
      codeRef.current = null;   // break m1: an earlier link's set-password form and its late answer are over
      setState({ step: "working" });
      const mine = ++posts;
      pending = (async () => {
        try {
          const res = await fetch("/api/platform/session/callback", { method: "POST", headers: { accept: "application/json", "content-type": "application/json" }, body: JSON.stringify({ code }) });
          const text = await res.text();
          if (code !== latest) return;   // a newer link was opened meanwhile: its answer decides
          const data: unknown = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
          const r = data as { token?: unknown; expiresIn?: unknown; step?: unknown; email?: unknown };
          if (res.ok && typeof r?.token === "string") { setStaffToken(r.token, typeof r.expiresIn === "number" ? r.expiresIn : undefined); setState({ step: "done" }); return; }
          if (res.ok && r?.step === "set-password" && typeof r.email === "string" && r.email) { codeRef.current = code; setState({ step: "set-password", email: r.email }); return; }
          const p = problemOf(data, res.status);
          // Review I1: a set-password link past its 60 minutes is refused here, before any form: the person has no password
          // yet, so the sign-in card alone is no way forward; the Owner's new link is.
          setState({ step: "refused", words: p.detail ?? USED, tokenThen: staffToken(), askOwner: res.status === 401 && p.code === "SIGN_IN_CODE_REFUSED" });
        } catch {
          sent.delete(code);   // never reached the server: the same link may be opened again here (breaker m3)
          if (code !== latest) return;
          setState({ step: "refused", words: "Could not reach the server, so this link was not used. Open the link from your email again, or sign in below.", tokenThen: staffToken() });
        } finally { if (posts === mine) pending = null; }
      })();
    };
    take();
    window.addEventListener("hashchange", take);
    return () => window.removeEventListener("hashchange", take);
  }, []);
  // A sign-in from the card below (or another way) after the refusal opens Home (break M1; PF-18h: sign-in lands on Home).
  if (state.step === "done" || (state.step === "refused" && token && token !== state.tokenThen)) return <Navigate to="/home" replace />;
  if (state.step === "set-password") return (
    <Frame area="outside" title="Set your password">
      <SetPassword email={state.email!} codeRef={codeRef}
        onRefused={(words) => { codeRef.current = null; setState({ step: "refused", words: words ?? USED, tokenThen: staffToken(), askOwner: !words }); }} />
    </Frame>
  );
  const signedIn = state.step === "refused" && !!token;
  return (
    <Frame area="outside" title={signedIn ? "Sign-in link" : "Sign in"}>
      {state.step === "working" ? <p role="status" className="text-sm text-text-muted" data-loading>Signing you in…</p>
        // Signed in: one plain notice, never the refusal's "Sign in again" or "Not signed in" beside it (PF-6f DW2).
        : signedIn ? <div data-callback-notice className="mx-auto mt-6 max-w-md"><Notice tone="warn" title="This link was not used."
            action={<Link className="whitespace-nowrap text-text-link underline" to="/account">Open My account</Link>}>
            <span data-callback-refused>You are still signed in.</span></Notice></div>
        : <><Notice tone="danger" title="Not signed in" className="mx-auto mt-6 max-w-md"><span data-callback-refused>{state.words}</span>
          {state.askOwner ? <span className="mt-1 block" data-ask-owner>{ASK_OWNER}</span> : null}</Notice>
          <SignInCard /></>}
    </Frame>
  );
}

/** PF-4bs3b: the first password for the invited email, then the authenticator set-up (PasswordSignIn's code step). */
/** `onRefused()`: the link is used or expired (ask the Owner); `onRefused(words)`: the password may be set but the sign-in after
 *  it failed (review I2): the person signs in below with it, and the Owner is not asked for a link that can no longer help. */
function SetPassword({ email, codeRef, onRefused }: { email: string; codeRef: React.RefObject<string | null>; onRefused: (words?: string) => void }) {
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [shown, setShown] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [errors, setErrors] = React.useState<{ password?: string; confirm?: string; form?: string }>({});
  const [next, setNext] = React.useState<({ who: string } & Start) | null>(null);
  const [signedIn, setSignedIn] = React.useState(false);
  const passwordField = React.useRef<HTMLInputElement>(null), confirmField = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => { passwordField.current?.focus(); }, []);
  if (signedIn) return <Navigate to="/home" replace />;
  if (next) return (
    <div className="mx-auto mt-6 max-w-md rounded-lg border border-border bg-surface p-6" data-set-password-done>
      <Notice tone="ok" title="Your password is set.">Now add ExpatReady to your authenticator app to finish signing in.</Notice>
      <div className="mt-4"><PasswordSignIn start={next} onSignedIn={() => setSignedIn(true)} /></div>
    </div>
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (password !== confirm) { setErrors({ confirm: "The two passwords are not the same. Type it again." }); confirmField.current?.focus(); return; }
    const code = codeRef.current;
    if (!code) { onRefused(); return; }
    setBusy(true); setErrors({});
    let res: Response, text: string;
    // Break n1: the answer's body is read inside the try too, so a connection lost mid-answer never leaves the button busy.
    try { res = await fetch("/api/platform/session/callback", { method: "POST", headers: { accept: "application/json", "content-type": "application/json" }, body: JSON.stringify({ code, password }) }); text = await res.text(); }
    catch { setBusy(false); setErrors({ form: UNREACHABLE }); return; }
    // Break m1: another link opened in this tab meanwhile (a new code in the ref, or none): this answer no longer decides.
    if (codeRef.current !== code) return;
    const data: unknown = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
    setBusy(false);
    setPassword(""); setConfirm("");   // the password is never kept past the answer, whatever it is
    const b = data as ({ token?: unknown; expiresIn?: unknown } & Partial<Start>) | null;
    if (res.ok && typeof b?.token === "string") { codeRef.current = null; setStaffToken(b.token, typeof b.expiresIn === "number" ? b.expiresIn : undefined); setSignedIn(true); return; }
    if (res.ok && b && (b.step === "code" || (b.step === "set-up" && typeof b.key === "string" && b.key)) && typeof b.attempt === "string") {
      codeRef.current = null; setNext({ who: email, step: b.step, attempt: b.attempt, key: b.key, otpauth: b.otpauth }); return;
    }
    if (res.ok) { codeRef.current = null; setErrors({ form: "Your password is set, but the server answered in a way this page does not understand. Sign in with your email and new password." }); return; }
    const p = problemOf(data, res.status);
    if (res.status === 401 && p.code === "SIGN_IN_CODE_REFUSED") { onRefused(); return; }   // used, expired or replayed
    if (res.status === 422 && p.code === "PASSWORD_RULE") { setErrors({ password: p.detail ?? PASSWORD_RULE_WORDS }); requestAnimationFrame(() => passwordField.current?.focus()); return; }
    // The lock: the password's own wait ran out (503 FIRM_BUSY, firm-lock.ts busyOnLockTimeout; Copilot on #6242) or 409:
    // the transaction rolled back, nothing was set and the link still works. The sign-in step after the set never answers it.
    if (res.status === 409 || (res.status === 503 && p.code === "FIRM_BUSY")) { setErrors({ form: p.detail ?? "Someone is setting this password right now. Try again in a moment." }); return; }
    // Any other refusal may come from the sign-in step that runs after the password is set (a locked firm, too many tries, the
    // provider): never "not set" and never "ask your Owner" (review I2).
    onRefused(`${p.detail ? `${p.detail} ` : ""}${MAYBE_SET}`);
  };

  return (
    <div className="mx-auto mt-6 max-w-md rounded-lg border border-border bg-surface p-6" data-set-password>
      <h2 className="text-base font-semibold">Set your password</h2>
      <p className="mt-1 text-sm text-text-muted">Choose the password you'll use to sign in to your firm. After this you'll add ExpatReady to an authenticator app on your phone, so have one installed.</p>
      <form className="mt-4 flex flex-col gap-3" onSubmit={submit} noValidate>
        <Field label="Email"><Input type="text" value={email} readOnly autoComplete="username" data-set-password-email /></Field>
        <Field label="New password" hint={errors.password ? undefined : PASSWORD_RULE_WORDS} error={errors.password}>
          {/* Break m3: no maxLength: a longer password is never cut silently; the server's rule refuses it in words. */}
          <Input ref={passwordField} type={shown ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} readOnly={busy} autoComplete="new-password" required data-new-password />
        </Field>
        <Field label="Type the password again" error={errors.confirm}>
          <Input ref={confirmField} type={shown ? "text" : "password"} value={confirm} onChange={(e) => setConfirm(e.target.value)} readOnly={busy} autoComplete="new-password" required data-confirm-password />
        </Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={shown} onChange={(e) => setShown(e.target.checked)} data-show-password />Show password</label>
        {errors.form ? <Notice tone="danger" title="Password not set"><span data-set-password-error>{errors.form}</span></Notice> : null}
        <Button type="submit" busy={busy} className="self-start">Set password</Button>
      </form>
    </div>
  );
}
