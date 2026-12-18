// PF-4bs part 3a (R1.5; concept r3 §2, approved by the tech lead 24 Nov on #3214): our own sign-in, password then the
// authenticator code, on part 2a's two doors (both adapters behind SignInPort, so this page is the same on the local
// stand-in and on Cognito):
//   POST /api/platform/session/sign-in      {email, password} → {step: "code" | "set-up", attempt, key?, otpauth?}
//   POST /api/platform/session/sign-in/code {attempt, code}    → {token, expiresIn}
// * The doors take no bearer token (there is no session yet), so a refused try never ends a session held in this tab;
//   the calls are this file's own, not `staffApi`'s (which ends the session on any 401).
// * The sealed attempt is kept in this component's memory only: never in storage or the address. A reload starts again.
// * First sign-in (step "set-up"): "Install an authenticator app first" is said before the password (concept §2 item 4);
//   the key is shown as text plus an `otpauth://` link, no QR code (Lead 23's ruling 2, 24 Nov).
// * PF-4bs3b (part 3b): /sign-in/callback sets the first password (callback-page.tsx) and hands the door's answer (its set-up
//   step) to this component as `start`, so set-up is this same code step. A forgotten password: "Forgot your password?" under
//   the password field opens AG1-RECOVER's pages (recover-pages.tsx; DD-7a closed into it).
// * The password is never kept after the first door answers: the field is emptied whatever the answer.
// * PF-4bp part 3 (R1.5; concept screens/PF-4bp r2.1 §4, §6): under the password step, "Sign in with a passkey" (only where
//   the browser can use passkeys, BR-1): the email first, then POST session/passkey/start {email} → the browser's passkey
//   dialog → POST session/passkey {attempt, credential} → signed in, as the code step's answer (the refresh cookie too).
// * SA7-AUTH-STG1 (R1.93): `plane="system"` is our own staff's console on Cognito: the same steps on
//   /api/system/session/cognito and /cognito/code, the token handed to `onToken` (the console's own session, never
//   setStaffToken), no passkey (SA7-AUTH keeps it), and set-up words that name the console, not a firm.
// * PF-4bp-su (R1.5): `email` fixes the email (read-only): "Confirm it's you" signs the same person in again on a server that
//   is not the local stand-in (staff/step-up.tsx).
import * as React from "react";
import { Link } from "react-router-dom";
import { Button, Field, Input, Notice } from "@/components/ui/controls";
import { problemOf } from "@/modules/front-office/sales/contract";
import { assertionJson, passkeysWork, PASSKEY_PAGE_WORDS, requestOptions } from "./passkey";
import { setStaffToken } from "./session";

export type Start = { step: "code" | "set-up"; attempt: string; key?: string; otpauth?: string };
type Stage = { at: "password" } | ({ at: "code"; who: string } & Start);
/** One answer of a sign-in door: the body, or the server's plain reason and code. */
type Answer<T> = { ok: true; body: T } | { ok: false; status: number; code: string | null; words: string };

const UNREACHABLE = "Could not reach the server. Check your connection and try again.";
/** Each plane's two doors: the firm staff's (PF-4bs) and our own staff's console on Cognito (SA7-AUTH-STG1). */
const DOORS = { firm: { first: "sign-in", second: "sign-in/code" }, system: { first: "/api/system/session/cognito", second: "/api/system/session/cognito/code" } } as const;   // first: the password step; second: the code step
async function door<T>(path: string, json: unknown): Promise<Answer<T>> {
  let res: Response;
  try { res = await fetch(path.startsWith("/") ? path : `/api/platform/session/${path}`, { method: "POST", headers: { accept: "application/json", "content-type": "application/json" }, body: JSON.stringify(json) }); }
  catch { return { ok: false, status: 0, code: null, words: UNREACHABLE }; }
  const text = await res.text();
  const data: unknown = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
  if (res.ok) return { ok: true, body: data as T };
  const p = problemOf(data, res.status);
  return { ok: false, status: res.status, code: p.code ?? null, words: p.detail ?? p.title ?? "Could not sign in. Please try again." };
}
/** The key in groups of four, as authenticator apps show it, so it is easy to type. */
const grouped = (key: string) => key.replace(/(.{4})(?=.)/g, "$1 ");

/** Email and password, then the 6-digit code (or setting up the app first). `onSignedIn` runs after the token is kept.
 *  `start` (PF-4bs3b): a password door's answer got elsewhere (the set-password page), so this opens on its code step. */
export function PasswordSignIn({ headingLevel = 2, onSignedIn, start, email: fixed, plane = "firm", onToken }: { headingLevel?: 2 | 3 | 4; onSignedIn?: () => void | Promise<void>; start?: { who: string } & Start; email?: string;
  /** SA7-AUTH-STG1: "system" signs our own staff in to the console; `onToken` keeps that token (it may refuse in words by throwing). */
  plane?: "firm" | "system"; onToken?: (token: string, expiresIn: number | undefined) => Promise<void> }) {
  const [stage, setStage] = React.useState<Stage>(start ? { at: "code", ...start } : { at: "password" });
  const [email, setEmail] = React.useState(fixed ?? start?.who ?? "");
  const [password, setPassword] = React.useState("");
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState<null | "yes" | "no">(null);
  const [canPasskeyHere] = React.useState(passkeysWork);
  const canPasskey = canPasskeyHere && plane === "firm";   // SA7-AUTH keeps our staff's passkeys
  const doors = DOORS[plane];
  const emailField = React.useRef<HTMLInputElement>(null), passkeyButton = React.useRef<HTMLButtonElement>(null);
  const codeField = React.useRef<HTMLInputElement>(null), passwordField = React.useRef<HTMLInputElement>(null), stepHeading = React.useRef<HTMLHeadingElement>(null);
  const H = headingLevel === 4 ? "h4" : headingLevel === 3 ? "h3" : "h2";
  // Focus follows the step, so a keyboard or screen reader user lands on the field to type next.
  // Break m6: on set-up the heading takes focus, so a screen reader reads the steps and the key before the field.
  React.useEffect(() => { if (stage.at !== "code") return; if (stage.step === "set-up") stepHeading.current?.focus(); else codeField.current?.focus(); }, [stage]);
  // PF-4bp-su (review r1 nit): the email fixed ("Confirm it's you"): focus starts on the password.
  React.useEffect(() => { if (fixed !== undefined) passwordField.current?.focus(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps -- once, on opening

  const restart = (words: string | null) => { setStage({ at: "password" }); setCode(""); setCopied(null); setError(words); requestAnimationFrame(() => passwordField.current?.focus()); };

  const sendPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const who = email.trim();   // break m2: the attempt's email, whatever is typed while it is in flight (the fields are read-only then too)
    const a = await door<Start>(doors.first, { email: who, password });
    setPassword("");   // never kept past the first door's answer
    setBusy(false);
    // Break r2 m-a: Next is disabled while busy, so focus would fall to the page; it goes back to the password field.
    if (!a.ok) { setError(a.words); requestAnimationFrame(() => passwordField.current?.focus()); return; }
    const b = a.body as Partial<Start> | null;   // break m1: an empty or null body is not an answer
    if (!b || (b.step !== "code" && b.step !== "set-up") || typeof b.attempt !== "string" || (b.step === "set-up" && (typeof b.key !== "string" || !b.key))) { setError("The server answered in a way this page does not understand. Try again."); requestAnimationFrame(() => passwordField.current?.focus()); return; }   // break r2 m-b: a set-up needs a key
    setCode(""); setStage({ at: "code", who, ...(b as Start) });
  };

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stage.at !== "code") return;
    const typed = code.replace(/\s/g, "");
    if (!/^\d{6}$/.test(typed)) { setError("Type the 6 digits your authenticator app shows."); return; }
    setBusy(true); setError(null);
    const a = await door<{ token?: unknown; expiresIn?: unknown } | null>(doors.second, { attempt: stage.attempt, code: typed });
    setBusy(false);
    if (a.ok && typeof a.body?.token === "string" && plane === "system") {
      try { await onToken?.(a.body.token, typeof a.body.expiresIn === "number" ? a.body.expiresIn : undefined); }
      catch (x) { restart(x instanceof Error ? x.message : "Could not sign in. Please try again."); return; }
      await onSignedIn?.();
      return;
    }
    if (a.ok && typeof a.body?.token === "string") {
      // PF-4br part 2: this door also set the HttpOnly refresh cookie: the session is refreshed and a new tab opens signed in.
      setStaffToken(a.body.token, typeof a.body.expiresIn === "number" ? a.body.expiresIn : undefined, { remembered: true });
      await onSignedIn?.();
      return;
    }
    if (a.ok) { setError("The server answered in a way this page does not understand. Start again."); return; }
    // The attempt is over (too old, too many wrong codes, refused): back to the password with the server's words.
    // SA7-AUTH-STG1 (review N1, breaker m1): on the console a refusal after the right code (a domain off the list, …) has used
    // the attempt up, so any 401 but a wrong code starts again with the server's words.
    if (a.code === "ATTEMPT_EXPIRED" || a.code === "SIGN_IN_REFUSED" || a.status === 429 || (plane === "system" && a.status === 401 && a.code !== "CODE_REFUSED")) { restart(a.words); return; }
    setCode(""); setError(a.words); codeField.current?.focus();
  };

  /** PF-4bp part 3: email, then the browser's passkey dialog, then the door; every refusal in our words (concept §6). */
  const signInWithPasskey = async () => {
    const who = email.trim();
    if (!who) { setError(PASSKEY_PAGE_WORDS.noEmail); emailField.current?.focus(); return; }
    setBusy(true); setError(null); setPassword("");
    try {
      const s = await door<{ attempt?: unknown; options?: unknown }>("passkey/start", { email: who });
      if (!s.ok) { setError(s.words); return; }
      if (typeof s.body?.attempt !== "string" || !s.body.options || typeof s.body.options !== "object") { setError("The server answered in a way this page does not understand. Try again."); return; }
      let cred: Credential | null;
      try { cred = await navigator.credentials.get({ publicKey: requestOptions(s.body.options as Record<string, unknown>) }); }
      catch { setError(PASSKEY_PAGE_WORDS.none); return; }   // NotAllowedError and the rest: none here, or cancelled
      if (!cred) { setError(PASSKEY_PAGE_WORDS.none); return; }
      const a = await door<{ token?: unknown; expiresIn?: unknown } | null>("passkey", { attempt: s.body.attempt, credential: assertionJson(cred as PublicKeyCredential) });
      if (a.ok && typeof a.body?.token === "string") {
        setStaffToken(a.body.token, typeof a.body.expiresIn === "number" ? a.body.expiresIn : undefined, { remembered: true });
        await onSignedIn?.();
        return;
      }
      setError(a.ok ? "The server answered in a way this page does not understand. Try again." : a.words);
    } finally { setBusy(false); requestAnimationFrame(() => { if (passkeyButton.current?.isConnected) passkeyButton.current.focus(); }); }   // review N3: focus back on the button
  };

  const copyKey = async (key: string) => {
    try { await navigator.clipboard.writeText(key); setCopied("yes"); } catch { setCopied("no"); }
  };

  if (stage.at === "code") {
    const setUp = stage.step === "set-up";
    return (
      <div data-password-sign-in data-step={stage.step}>
        <H ref={stepHeading} tabIndex={-1} className="text-sm font-semibold outline-none">{setUp ? "Set up your authenticator app" : "Type your 6-digit code"}</H>
        {setUp && stage.key ? (
          <div className="mt-2 flex flex-col gap-2 text-sm" data-set-up>
            <p>{plane === "system" ? "The console asks for a code from an authenticator app each time you sign in. Add ExpatReady Console to your app now:" : "Your firm asks for a code from an authenticator app each time you sign in. Add ExpatReady to your app now:"}</p>
            <ol className="ml-5 list-decimal space-y-1">
              <li>In your authenticator app, choose to add an account by typing a key.</li>
              <li>Type this key (spaces don't matter):
                <span className="mt-1 flex flex-wrap items-center gap-2">
                  <code className="rounded-lg border border-border bg-surface px-2 py-1 font-mono text-sm tracking-wider" data-set-up-key><span aria-hidden>{grouped(stage.key)}</span><span className="sr-only">{stage.key.split("").join(" ")}</span></code>
                  <Button type="button" variant="secondary" size="sm" onClick={() => void copyKey(stage.key!)}>Copy key</Button>
                  {/* Break r2 m-d: the result is said, and announced, either way. */}
                  <span role="status" className="text-xs text-text-muted" data-copy-status>{copied === "yes" ? "Key copied." : copied === "no" ? "Could not copy: type the key instead." : ""}</span>
                </span>
              </li>
              <li>Type the 6-digit code the app then shows.</li>
            </ol>
            {stage.otpauth?.startsWith("otpauth://") ? <p>On this phone? <a className="text-text-link underline" href={stage.otpauth} data-otpauth>Open the key in your authenticator app</a>.</p> : null}
            <p className="text-text-muted">If you started this before and didn't finish, use this key: an earlier ExpatReady entry in your app may not work.</p>
          </div>
        ) : <p className="mt-1 text-sm text-text-muted">Open your authenticator app and type the code it shows for {plane === "system" ? "ExpatReady Console" : "ExpatReady"}.</p>}
        <form className="mt-4 flex flex-col gap-3" onSubmit={sendCode} noValidate>
          <Field label="6-digit code" hint={<span className="break-all">For {stage.who}</span>}>
            <Input ref={codeField} value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={9} pattern="[0-9 ]*" required data-code-field />
          </Field>
          {error ? <Notice tone="danger" title="Not signed in"><span data-sign-in-error>{error}</span></Notice> : null}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" busy={busy}>{setUp ? "Finish set-up" : "Verify"}</Button>
            <Button type="button" variant="link" onClick={() => restart(null)} disabled={busy}>Start again</Button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div data-password-sign-in data-step="password">
      <H className="sr-only">Email and password</H>
      {fixed === undefined ? <p className="text-sm text-text-muted">First time here? Install an authenticator app on your phone first: you'll add {plane === "system" ? "ExpatReady Console" : "ExpatReady"} to it after your password.</p> : null}
      <form className="mt-3 flex flex-col gap-3" onSubmit={sendPassword}>
        {/* Break M1: type="text", not "email": the browser's own check refuses an accented name and sends a non-English domain as
            punycode, so a staff member the server holds in Unicode could never sign in. The server decides what is an email. */}
        <Field label="Email"><Input ref={emailField} type="text" inputMode="email" spellCheck={false} autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} readOnly={busy || fixed !== undefined} autoComplete="username" required data-email-field /></Field>
        <Field label="Password"><Input ref={passwordField} type="password" value={password} onChange={(e) => setPassword(e.target.value)} readOnly={busy} autoComplete="current-password" required data-password-field /></Field>
        {/* AG1-RECOVER: the firm's staff reset a forgotten password themselves (recover-pages.tsx); not on the console, nor "Confirm it's you". */}
        {plane === "firm" && fixed === undefined ? <Link className="-mt-1 self-start text-sm text-text-link underline" to="/sign-in/forgot" state={{ email: email.trim() }} data-forgot-link>Forgot your password?</Link> : null}
        {error ? <Notice tone="danger" title="Not signed in"><span data-sign-in-error>{error}</span></Notice> : null}
        <Button type="submit" busy={busy} className="self-start">Next</Button>
      </form>
      {canPasskey ? (
        <div className="mt-4 flex flex-col gap-3" data-passkey-sign-in>
          <div className="flex items-center gap-3 text-xs text-text-muted" aria-hidden><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
          <Button ref={passkeyButton} type="button" variant="secondary" className="self-start" busy={busy} onClick={() => void signInWithPasskey()} data-passkey-button>
            <svg aria-hidden viewBox="0 0 24 24" className="mr-1 h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="7.5" cy="15.5" r="4.5" /><path d="m10.7 12.3 8.8-8.8M16 7l3 3M18 5l2 2" /></svg>
            Sign in with a passkey
          </Button>
        </div>
      ) : null}
    </div>
  );
}
