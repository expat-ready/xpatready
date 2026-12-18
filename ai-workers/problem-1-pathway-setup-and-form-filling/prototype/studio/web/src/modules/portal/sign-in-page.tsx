// PF-4ps (b2) (concept BR-3, BR-6, BR-8, §4 "Sign in" and "Forgot password"; PF-4pa part 2's door): the client's sign-in at
// /portal/:firmKey/sign-in. Any wrong email or password shows the server's one SIGN_IN_REFUSED sentence; an account's status
// only as the server says it once the password matched. After a refusal the password is cleared and the email kept. The
// firm's brand comes from the page's own firm key (challenge m2: no firm name is known before sign-in).
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { Button, Input, Notice } from "@/components/ui/controls";
import { isProblem, PASSWORD_MAX, PASSWORD_MIN, Session, type Problem } from "./contract";
import { COPY } from "./copy";
import { PageHeading, PasswordField, PortalFrame, useFrameBrand } from "./frame";
import { endPortalSession, portalApi, setPortalSession, takePortalReturn, usePortalEnded, usePortalToken, type Ended } from "./session";
import { StateBody } from "./states";

/** Why Sign in shows: signed out on purpose, or a session that ended by itself (BR-6). */
function endedWords(ended: Ended | null): string | null {
  const code = ended?.code;
  if (!code) return null;
  if (code === "TOKEN_EXPIRED") return COPY.timedOut(ended?.minutes ?? 60);   // QA-1421: the time ran out
  if (code === "SESSION_MAX_AGE") return ended?.detail ?? COPY.signInAgain;   // QA-1421: Stay signed in's limit, in the server's words
  return code === "SIGNED_OUT" ? COPY.signedOut : code === "SIGNED_OUT_HERE" ? COPY.signedOutHere : code === "PASSWORD_RESET" ? COPY.passwordReset : COPY.signInAgain;
}

export function SignInPage() {
  const { firmKey = "" } = useParams();
  const navigate = useNavigate();
  const token = usePortalToken(firmKey), ended = usePortalEnded();
  const drawn = useFrameBrand(firmKey);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [errors, setErrors] = React.useState<{ email?: string; password?: string }>({});
  const [refused, setRefused] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const emailField = React.useRef<HTMLInputElement>(null), passwordField = React.useRef<HTMLInputElement>(null);
  const emailId = React.useId(), sending = React.useRef(false);
  const [goTo, setGoTo] = React.useState<string | null>(null);   // QA-1421: the page a timed-out client was on, once they sign in again
  if (token) return <Navigate to={goTo ?? `/portal/${encodeURIComponent(firmKey)}`} replace />;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || sending.current) return;   // two submits in one task send once (breaker N1)
    const who = email.trim();
    const missing = { email: who ? undefined : COPY.emailNeeded, password: password ? undefined : COPY.passwordNeeded };
    setErrors(missing); setRefused(null);
    if (missing.email) { emailField.current?.focus(); return; }
    if (missing.password) { passwordField.current?.focus(); return; }
    setBusy(true); sending.current = true;
    try {
      const s = Session.parse(await portalApi("/session/sign-in", { method: "POST", json: { firmKey, email: who, password } }));
      const back = takePortalReturn(s.firmKey, s.token);
      setGoTo(back);
      setPortalSession({ token: s.token, expiresIn: s.expiresIn, firmKey: s.firmKey });
      navigate(back ?? `/portal/${encodeURIComponent(s.firmKey)}`, { replace: true });
    } catch (x) {
      setBusy(false); sending.current = false; setPassword("");   // BR-3: the password never stays after a refusal
      setRefused(!isProblem(x) ? COPY.odd : x.status === 0 ? COPY.noAnswer : x.detail ?? COPY.loadFailed);
      requestAnimationFrame(() => passwordField.current?.focus());
    }
  };

  const why = refused ? null : endedWords(ended);
  return (
    <PortalFrame title={COPY.signInTitle} firmName={null} drawn={drawn}>
      <section className="flex flex-col gap-4" data-portal-page="sign-in">
        <PageHeading>{COPY.signInTitle}</PageHeading>
        {why ? <Notice tone="info"><span data-portal-ended={ended?.code}>{why}</span></Notice> : null}
        <form className="flex flex-col gap-4" onSubmit={send} noValidate>
          {/* The same label and error sizes as the password field below (review b2 Nit 4). */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor={emailId} className="text-sm font-medium">{COPY.email}</label>
            <Input ref={emailField} id={emailId} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} readOnly={busy}
              aria-invalid={errors.email ? true : undefined} aria-describedby={errors.email ? `${emailId}-note` : undefined} className="h-11 text-base" data-portal-email />
            {errors.email ? <p id={`${emailId}-note`} role="alert" className="text-sm text-text-danger" data-field-error>{errors.email}</p> : null}
          </div>
          <PasswordField ref={passwordField} label={COPY.password} error={errors.password} value={password} onChange={setPassword} autoComplete="current-password" readOnly={busy} />
          {refused ? <Notice tone="danger" title="Not signed in"><span data-portal-error>{refused}</span></Notice> : null}
          <Button type="submit" className="min-h-11 self-start" busy={busy} data-portal-submit>{COPY.signInButton}</Button>
        </form>
        <Link to={`/portal/${encodeURIComponent(firmKey)}/forgot-password`} className="inline-flex min-h-11 items-center self-start text-text-link underline" data-portal-forgot>{COPY.forgot}</Link>
      </section>
    </PortalFrame>
  );
}

/** CP1-PASSWORD (GJ10): the email the client signs in with → the server's one sentence, the same whether or not an account
 *  uses it (the page never says which). The email is kept after sending, so a typo can be seen and sent again. */
export function ForgotPasswordPage() {
  const { firmKey = "" } = useParams();
  const drawn = useFrameBrand(firmKey);
  const [email, setEmail] = React.useState("");
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const field = React.useRef<HTMLInputElement>(null), sending = React.useRef(false);
  const id = React.useId();
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || sending.current) return;
    const who = email.trim();
    setError(null); setFieldError(who ? null : COPY.emailNeeded);
    if (!who) { field.current?.focus(); return; }
    setBusy(true); sending.current = true;
    try {
      const r = await portalApi<{ message?: string }>("/password/forgot", { method: "POST", json: { firmKey, email: who } });
      setSent(typeof r?.message === "string" ? r.message : COPY.odd);
    } catch (x) {
      setError(!isProblem(x) ? COPY.odd : x.status === 0 ? COPY.noAnswer : x.fields?.email ?? x.detail ?? COPY.loadFailed);
    } finally { setBusy(false); sending.current = false; }
  };
  return (
    <PortalFrame title={sent ? COPY.forgotSentTitle : COPY.forgotTitle} firmName={null} drawn={drawn}>
      <section className="flex flex-col gap-4" data-portal-page="forgot-password">
        <PageHeading>{sent ? COPY.forgotSentTitle : COPY.forgotTitle}</PageHeading>
        {sent ? <Notice tone="info"><span data-portal-forgot-sent>{sent}</span></Notice> : (
          <>
            <p className="text-base [overflow-wrap:anywhere]">{COPY.forgotLead}</p>
            <form className="flex flex-col gap-4" onSubmit={send} noValidate>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={id} className="text-sm font-medium">{COPY.email}</label>
                <Input ref={field} id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} readOnly={busy}
                  aria-invalid={fieldError ? true : undefined} aria-describedby={fieldError ? `${id}-note` : undefined} className="h-11 text-base" data-portal-email />
                {fieldError ? <p id={`${id}-note`} role="alert" className="text-sm text-text-danger" data-field-error>{fieldError}</p> : null}
              </div>
              {error ? <Notice tone="danger" title="Not sent"><span data-portal-error>{error}</span></Notice> : null}
              <Button type="submit" className="min-h-11 self-start" busy={busy} data-portal-submit>{COPY.forgotButton}</Button>
            </form>
          </>
        )}
        <Link to={`/portal/${encodeURIComponent(firmKey)}/sign-in`} className="inline-flex min-h-11 items-center self-start text-text-link underline" data-portal-back>{COPY.backToSignIn}</Link>
      </section>
    </PortalFrame>
  );
}

/** CP1-PASSWORD: the forgot-password email's link /portal/:firmKey/reset/:token. As Set up: no referrer, the one dead-link page
 *  and no form for any dead link. On success every session has ended: Sign in says so, and the token leaves the history. */
export function ResetPasswordPage() {
  const { firmKey = "", token = "" } = useParams();
  const navigate = useNavigate();
  React.useEffect(() => {
    const m = Object.assign(document.createElement("meta"), { name: "referrer", content: "no-referrer" });
    document.head.prepend(m);
    return () => m.remove();
  }, []);
  const drawn = useFrameBrand(firmKey);
  const path = `/password/reset/${encodeURIComponent(firmKey)}/${encodeURIComponent(token)}`;
  const link = useQuery({ queryKey: ["portal", firmKey, "reset", token], retry: false, refetchOnWindowFocus: false, queryFn: () => portalApi<{ firmKey: string; expiresAt: string }>(path) });
  const [password, setPassword] = React.useState("");
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [deadMidway, setDeadMidway] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const field = React.useRef<HTMLInputElement>(null), sending = React.useRef(false);
  const problem = link.error as unknown as Problem | null;
  const dead = deadMidway || problem?.status === 404;
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || sending.current) return;
    setError(null);
    const local = password.length < PASSWORD_MIN ? COPY.tooShort : password.length > PASSWORD_MAX ? COPY.tooLong : null;
    setFieldError(local);
    if (local) { field.current?.focus(); return; }
    setBusy(true); sending.current = true;
    try {
      await portalApi(path, { method: "POST", json: { password } });
      endPortalSession("PASSWORD_RESET");
      navigate(`/portal/${encodeURIComponent(firmKey)}/sign-in`, { replace: true });
    } catch (x) {
      setBusy(false); sending.current = false;
      if (!isProblem(x)) { setError(COPY.odd); return; }
      if (x.status === 404) { setDeadMidway(true); return; }
      if (x.fields?.password) { setFieldError(x.fields.password); field.current?.focus(); return; }
      setError(x.status === 0 ? COPY.noAnswer : x.detail ?? COPY.loadFailed);
    }
  };
  const again = <Link to={`/portal/${encodeURIComponent(firmKey)}/forgot-password`} className="inline-flex min-h-11 items-center self-start text-text-link underline" data-portal-ask-again>{COPY.askNewLink}</Link>;
  return (
    <PortalFrame title={dead ? COPY.resetDeadTitle : COPY.resetTitle} firmName={null} drawn={link.isPending ? { brand: null, waiting: true } : drawn}>
      {dead ? <StateBody state="link-dead" title={COPY.resetDeadTitle} words={COPY.resetDead} action={again} />
        : link.isError ? <StateBody state="error" title={COPY.errorTitle} words={problem?.status === 0 ? COPY.noAnswer : problem?.detail ?? COPY.errorBody}
            action={<Button type="button" className="min-h-11 self-start" onClick={() => void link.refetch()} data-portal-retry>{COPY.tryAgain}</Button>} />
        : link.data ? (
          <section className="flex flex-col gap-4" data-portal-page="reset-password">
            <PageHeading>{COPY.resetTitle}</PageHeading>
            <p className="text-base [overflow-wrap:anywhere]">{COPY.resetLead}</p>
            <form className="flex flex-col gap-4" onSubmit={send} noValidate>
              <PasswordField ref={field} label={COPY.newPassword} hint={COPY.passwordHint} error={fieldError} value={password} onChange={setPassword} autoComplete="new-password" readOnly={busy} />
              {error ? <Notice tone="danger" title="Not saved"><span data-portal-error>{error}</span></Notice> : null}
              <Button type="submit" className="min-h-11 self-start" busy={busy} data-portal-submit>{COPY.resetButton}</Button>
            </form>
          </section>
        ) : null}
    </PortalFrame>
  );
}
