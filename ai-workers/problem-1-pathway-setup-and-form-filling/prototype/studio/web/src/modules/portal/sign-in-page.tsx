// PF-4ps (b2) (concept BR-3, BR-6, BR-8, §4 "Sign in" and "Forgot password"; PF-4pa part 2's door): the client's sign-in at
// /portal/:firmKey/sign-in. Any wrong email or password shows the server's one SIGN_IN_REFUSED sentence; an account's status
// only as the server says it once the password matched. After a refusal the password is cleared and the email kept. The
// firm's brand comes from the page's own firm key (challenge m2: no firm name is known before sign-in).
import * as React from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { Button, Input, Notice } from "@/components/ui/controls";
import { isProblem, Session } from "./contract";
import { COPY } from "./copy";
import { PageHeading, PasswordField, PortalFrame, useFrameBrand } from "./frame";
import { portalApi, setPortalSession, usePortalEnded, usePortalToken } from "./session";

/** Why Sign in shows: signed out on purpose, or a session that ended by itself (BR-6). */
function endedWords(code: string | undefined): string | null {
  if (!code) return null;
  return code === "SIGNED_OUT" ? COPY.signedOut : code === "SIGNED_OUT_HERE" ? COPY.signedOutHere : COPY.signInAgain;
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
  if (token) return <Navigate to={`/portal/${encodeURIComponent(firmKey)}`} replace />;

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
      setPortalSession({ token: s.token, expiresIn: s.expiresIn, firmKey: s.firmKey });
      navigate(`/portal/${encodeURIComponent(s.firmKey)}`, { replace: true });
    } catch (x) {
      setBusy(false); sending.current = false; setPassword("");   // BR-3: the password never stays after a refusal
      setRefused(!isProblem(x) ? COPY.odd : x.status === 0 ? COPY.noAnswer : x.detail ?? COPY.loadFailed);
      requestAnimationFrame(() => passwordField.current?.focus());
    }
  };

  const why = refused ? null : endedWords(ended?.code);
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

/** No reset door on main (concept §6b, Not built): the client is told who can send a new link. */
export function ForgotPasswordPage() {
  const { firmKey = "" } = useParams();
  const drawn = useFrameBrand(firmKey);
  return (
    <PortalFrame title={COPY.forgotTitle} firmName={null} drawn={drawn}>
      <section className="flex flex-col gap-4" data-portal-page="forgot-password">
        <PageHeading>{COPY.forgotTitle}</PageHeading>
        <p className="text-base [overflow-wrap:anywhere]">{COPY.forgotBody(drawn.brand?.name ?? null)}</p>
        <Link to={`/portal/${encodeURIComponent(firmKey)}/sign-in`} className="inline-flex min-h-11 items-center self-start text-text-link underline">{COPY.backToSignIn}</Link>
      </section>
    </PortalFrame>
  );
}
