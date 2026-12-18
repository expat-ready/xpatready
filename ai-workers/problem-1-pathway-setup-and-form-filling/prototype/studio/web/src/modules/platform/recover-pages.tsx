// AG1-RECOVER (R1.5; AG-1-11, AG-1-77, AG-1-78): a staff member who forgot their password resets it themselves, from the
// sign-in card's "Forgot your password?" (password-sign-in.tsx), on two public pages over session/recover.ts's doors:
//   /sign-in/forgot  the email → POST /api/platform/session/forgot, which answers the same words for every email (no
//                    enumeration, R1.5 BR-5); the page then opens the second page with those words, whatever the email.
//   /sign-in/reset   the code from the email and a new password (twice) → POST /api/platform/session/reset; on success every
//                    session of the person has ended, and the sign-in card below asks for the new password and the
//                    authenticator code (the authenticator is not reset here: a lost phone is the Owner or Admin's reset).
// * Neither page sends a bearer token (there is no session; an older tab's is no proof), so the calls are this file's own.
// * The email travels between the pages in the router's state only (never the address); the code and the passwords live
//   in this component's memory and are emptied after each answer.
// * "Show password" is SHOW-PASSWORD's (#7678), not this row's: these fields are plain password fields until it merges.
import * as React from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Frame } from "@/components/frame";
import { Button, Field, Input, Notice } from "@/components/ui/controls";
import { problemOf } from "@/modules/front-office/sales/contract";
import { SignInCard } from "./frame";
import { staffHandle, useStaffToken } from "./session";

/** The pool's password rule as the server words it (provider.ts PASSWORD_RULE_WORDS; check_ag1_recover_browser.ts fails
 *  when the two differ); the server decides. */
const PASSWORD_RULE_WORDS = "Use 12 to 256 characters, with an upper-case letter, a lower-case letter and a digit, and no space at the start or end.";
const UNREACHABLE = "Could not reach the server. Check your connection and try again.";
type Answer = { ok: true; body: { words?: unknown } | null } | { ok: false; status: number; code: string | null; words: string };
async function door(path: "forgot" | "reset", json: unknown): Promise<Answer> {
  let res: Response, text: string;
  try { res = await fetch(`/api/platform/session/${path}`, { method: "POST", headers: { accept: "application/json", "content-type": "application/json" }, body: JSON.stringify(json) }); text = await res.text(); }
  catch { return { ok: false, status: 0, code: null, words: UNREACHABLE }; }
  const data: unknown = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
  if (res.ok) return { ok: true, body: data as { words?: unknown } | null };
  const p = problemOf(data, res.status);
  return { ok: false, status: res.status, code: p.code ?? null, words: p.detail ?? p.title ?? "That didn't work. Try again." };
}
type ResetState = { email?: string; sent?: string };

/** /sign-in/forgot: the email, then the reset page with the door's words (the same for every email). */
export function ForgotPage() {
  const navigate = useNavigate();
  const from = (useLocation().state as ResetState | null)?.email ?? "";
  const [email, setEmail] = React.useState(from);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const field = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => { field.current?.focus(); }, []);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const who = email.trim();
    if (!who) { setError("Type the email you sign in with."); field.current?.focus(); return; }
    setBusy(true); setError(null);
    const a = await door("forgot", { email: who });
    setBusy(false);
    if (a.ok && typeof a.body?.words === "string") { navigate("/sign-in/reset", { state: { email: who, sent: a.body.words } satisfies ResetState }); return; }
    setError(a.ok ? "The server answered in a way this page does not understand. Try again." : a.words);
    requestAnimationFrame(() => field.current?.focus());
  };
  return (
    <Frame area="outside" title="Reset your password">
      <section aria-labelledby="forgot-h" className="mx-auto mt-6 max-w-md rounded-xl border border-border bg-surface-raised p-6 shadow-sm" data-forgot-page>
        <h1 id="forgot-h" className="text-lg font-semibold">Forgot your password?</h1>
        <p className="mt-1 text-sm text-text-muted">Type the email you sign in with. If it belongs to a staff member, we'll email it a code to set a new password. Your authenticator app stays as it is.</p>
        <form className="mt-4 flex flex-col gap-3" onSubmit={send} noValidate>
          <Field label="Email" error={error}>
            <Input ref={field} type="text" inputMode="email" spellCheck={false} autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} readOnly={busy} autoComplete="username" required data-forgot-email />
          </Field>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" busy={busy}>Send code</Button>
            <Link className="text-sm text-text-link underline" to="/home" data-back-to-sign-in>Back to sign in</Link>
          </div>
        </form>
      </section>
    </Frame>
  );
}

/** /sign-in/reset: the code and a new password; on success, the sign-in card for the new password and the code. */
export function ResetPage() {
  const state = (useLocation().state as ResetState | null) ?? {};
  const [email, setEmail] = React.useState(state.email ?? "");
  const [code, setCode] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [errors, setErrors] = React.useState<{ email?: string; code?: string; password?: string; confirm?: string; form?: string }>({});
  const [done, setDone] = React.useState<string | null>(null);
  const token = useStaffToken(), [tokenThen, setTokenThen] = React.useState<string | null>(null);   // a sign-in from the card below opens Home (handles compared, QA-1302: a refreshed or dormant session is the same one)
  const emailField = React.useRef<HTMLInputElement>(null), codeField = React.useRef<HTMLInputElement>(null), passwordField = React.useRef<HTMLInputElement>(null), confirmField = React.useRef<HTMLInputElement>(null), doneRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { (state.email ? codeField : emailField).current?.focus(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps -- once, on opening
  React.useEffect(() => { if (done) doneRef.current?.focus(); }, [done]);
  const focus = (r: React.RefObject<HTMLInputElement | null>) => requestAnimationFrame(() => r.current?.focus());

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const who = email.trim(), typed = code.replace(/\s/g, "");
    if (!who) { setErrors({ email: "Type the email you sign in with." }); focus(emailField); return; }
    if (!/^\d{6}$/.test(typed)) { setErrors({ code: "Type the 6-digit code from the email." }); focus(codeField); return; }
    if (password !== confirm) { setErrors({ confirm: "The two passwords are not the same. Type it again." }); focus(confirmField); return; }
    setBusy(true); setErrors({});
    const a = await door("reset", { email: who, code: typed, password });
    setBusy(false);
    setPassword(""); setConfirm("");   // never kept past the answer, whatever it is
    if (a.ok) { setCode(""); setTokenThen(staffHandle()); setDone(typeof a.body?.words === "string" ? a.body.words : "Your password is changed. Sign in with your new password and your authenticator code."); return; }
    if (a.status === 422 && a.code === "PASSWORD_RULE") { setErrors({ password: a.words || PASSWORD_RULE_WORDS }); focus(passwordField); return; }
    if (a.status === 401) { setCode(""); setErrors({ code: a.words }); focus(codeField); return; }
    setErrors({ form: a.words });
  };

  if (done && token && token !== tokenThen) return <Navigate to="/home" replace />;
  if (done) return (
    <Frame area="outside" title="Reset your password">
      <div className="mx-auto mt-6 max-w-md" data-reset-done>
        <div ref={doneRef} tabIndex={-1} className="outline-none"><Notice tone="ok" title="Password changed"><span data-reset-done-words>{done}</span></Notice></div>
      </div>
      <SignInCard />
    </Frame>
  );
  return (
    <Frame area="outside" title="Reset your password">
      <section aria-labelledby="reset-h" className="mx-auto mt-6 max-w-md rounded-xl border border-border bg-surface-raised p-6 shadow-sm" data-reset-page>
        <h1 id="reset-h" className="text-lg font-semibold">Set a new password</h1>
        {state.sent ? <Notice tone="info" title="Check your email" className="mt-3"><span data-reset-sent>{state.sent}</span></Notice> : null}
        <p className="mt-3 text-sm text-text-muted">Type the code from the email "Reset your password" and choose a new password. Every session you have open ends; then you sign in with the new password and your authenticator code.</p>
        <form className="mt-4 flex flex-col gap-3" onSubmit={submit} noValidate>
          <Field label="Email" error={errors.email}>
            <Input ref={emailField} type="text" inputMode="email" spellCheck={false} autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} readOnly={busy} autoComplete="username" required data-reset-email />
          </Field>
          <Field label="Code from the email" error={errors.code}>
            <Input ref={codeField} value={code} onChange={(e) => setCode(e.target.value)} readOnly={busy} inputMode="numeric" autoComplete="one-time-code" maxLength={9} required data-reset-code />
          </Field>
          <Field label="New password" hint={errors.password ? undefined : PASSWORD_RULE_WORDS} error={errors.password}>
            <Input ref={passwordField} type="password" value={password} onChange={(e) => setPassword(e.target.value)} readOnly={busy} autoComplete="new-password" required data-reset-password />
          </Field>
          <Field label="Type the new password again" error={errors.confirm}>
            <Input ref={confirmField} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} readOnly={busy} autoComplete="new-password" required data-reset-confirm />
          </Field>
          {errors.form ? <Notice tone="danger" title="Password not changed"><span data-reset-error>{errors.form}</span></Notice> : null}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" busy={busy}>Change password</Button>
            <Link className="text-sm text-text-link underline" to="/sign-in/forgot" state={{ email: email.trim() } satisfies ResetState} data-new-code>Send a new code</Link>
          </div>
        </form>
      </section>
    </Frame>
  );
}
