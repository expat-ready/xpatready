// SOCIAL-SIGN-IN part c (design product/screens/social-sign-in/concept.md §4, §5): "Continue with Google" (and Microsoft, where
// this server offers it) on the staff sign-in card, beside email and password, and /sign-in/social, the page the server's
// social door sends the person back to (api: identity/session/social-door.ts):
//   GET  /api/platform/session/social/providers → {providers}: which buttons to show (none: no buttons, no "or")
//   a button is a plain link to GET /api/platform/session/social/start?provider=… (the server sends the browser on to
//   Cognito, then Google; no token, code or verifier ever passes through this page or its address)
//   /sign-in/social?social=set-up|code → GET session/social/step, then POST session/social/code {code} → {next}: the page
//     goes to `next` (one more round at the provider, usually no page), which comes back as ?social=signed-in
//   /sign-in/social?social=signed-in → the HttpOnly refresh cookie the server set becomes this tab's session
//     (refreshStaffToken), then Home
//   /sign-in/social?social_error=<code> → the firm's words for it (SOCIAL_PAGE_WORDS), then the sign-in card
// * The code step keeps our authenticator code after the provider (the founder: "our code kept after social sign-in"); the
//   first time it shows the key for one new authenticator entry, as the password sign-in's set-up does.
// * Every refusal is a danger Notice (role="alert"); focus follows the step, as PasswordSignIn's does.
import * as React from "react";
import { Navigate } from "react-router-dom";
import { Frame } from "@/components/frame";
import { Button, buttonVariants, Field, Input, Notice } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { problemOf } from "@/modules/front-office/sales/contract";
import { SignInCard } from "./frame";
import { refreshStaffToken } from "./session";

type Provider = "google" | "microsoft";
const NAME: Record<Provider, string> = { google: "Google", microsoft: "Microsoft" };
/** The server's words (social-door.ts SOCIAL_WORDS), by the code it puts in the address; check_social_sign_in_page_browser.ts
 *  fails when the two differ. */
export const SOCIAL_PAGE_WORDS: Record<string, string> = {
  not_invited: "We couldn't find an invitation for this account. Ask your firm's Owner or Admin to invite this email address.",
  not_verified: "Your provider hasn't confirmed this email address. Confirm it with them, or sign in with your email and password.",
  not_active: "This staff account has been deactivated. Ask your firm's Owner or Admin.",
  firm_locked: "This firm's ExpatReady account is locked, so sign-in is not possible at the moment. ExpatReady will contact the firm's Owner.",
  firm_closed: "This firm's ExpatReady account is closed. Sign-in is no longer possible.",
  provider_off: "Your firm signs in with email and password.",
  other_account: "Your staff account is already linked to another account with this provider. Sign in with that account, or with your email and password.",
  expired: "That took too long. Start again.",
  cancelled: "Sign-in was cancelled. Start again, or sign in with your email and password.",
  refused: "That didn't work. Start again, or sign in with your email and password.",
  off: "Sign-in with Google is not set up on this server. Sign in with your email and password.",
};
const UNKNOWN = "That didn't work. Start again, or sign in with your email and password.";
const ODD = "The server answered in a way this page does not understand. Start again.";
const UNREACHABLE = "Could not reach the server. Check your connection and try again.";
const grouped = (key: string) => key.replace(/(.{4})(?=.)/g, "$1 ");

/** The provider buttons and an "or" under them; nothing while the server offers none (or cannot say). */
export function SocialButtons() {
  const [providers, setProviders] = React.useState<Provider[]>([]);
  React.useEffect(() => {
    let live = true;
    void fetch("/api/platform/session/social/providers", { headers: { accept: "application/json" } })
      .then(async (r) => (r.ok ? ((await r.json()) as { providers?: unknown }).providers : []))
      .then((p) => { if (live && Array.isArray(p)) setProviders(p.filter((x): x is Provider => x === "google" || x === "microsoft")); })
      .catch(() => { /* no buttons: email and password still work */ });
    return () => { live = false; };
  }, []);
  if (!providers.length) return null;
  return (
    <div className="flex flex-col gap-3" data-social-sign-in>
      {providers.map((p) => (
        <a key={p} href={`/api/platform/session/social/start?provider=${p}`} className={cn(buttonVariants({ variant: "secondary" }), "self-start")} data-social-button={p}>
          Continue with {NAME[p]}
        </a>
      ))}
      <div className="flex items-center gap-3 text-xs text-text-muted" aria-hidden><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
    </div>
  );
}

type Step = { step: "set-up" | "code"; provider: Provider; key?: string; otpauth?: string };
type Answer<T> = { ok: true; body: T } | { ok: false; status: number; code: string | null; words: string };
async function ask<T>(path: string, init?: RequestInit): Promise<Answer<T>> {
  let res: Response;
  try { res = await fetch(path, { credentials: "same-origin", ...init, headers: { accept: "application/json", "content-type": "application/json", ...(init?.headers ?? {}) } }); }
  catch { return { ok: false, status: 0, code: null, words: UNREACHABLE }; }
  const text = await res.text();
  const data: unknown = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
  if (res.ok) return { ok: true, body: data as T };
  const p = problemOf(data, res.status);
  return { ok: false, status: res.status, code: p.code ?? null, words: p.detail ?? p.title ?? UNKNOWN };
}

/** /sign-in/social: the step after the provider, its refusal, or the signed-in hand-over. */
export function SocialPage() {
  const q = new URLSearchParams(window.location.search);
  const error = q.get("social_error"), at = q.get("social");
  const [state, setState] = React.useState<{ s: "loading" } | { s: "step"; step: Step } | { s: "refused"; words: string } | { s: "done" }>(
    error ? { s: "refused", words: SOCIAL_PAGE_WORDS[error] ?? UNKNOWN } : { s: "loading" });
  React.useEffect(() => {
    document.title = "Sign in · ExpatReady";
    if (error) return;
    let live = true;
    void (async () => {
      if (at === "signed-in") { const ok = await refreshStaffToken(); if (live) setState(ok ? { s: "done" } : { s: "refused", words: SOCIAL_PAGE_WORDS.expired }); return; }
      if (at !== "set-up" && at !== "code") { setState({ s: "refused", words: UNKNOWN }); return; }
      const a = await ask<Step>("/api/platform/session/social/step");
      if (!live) return;
      if (!a.ok) { setState({ s: "refused", words: a.words }); return; }
      const b = a.body;
      if (!b || (b.step !== "set-up" && b.step !== "code") || (b.step === "set-up" && typeof b.key !== "string")) { setState({ s: "refused", words: ODD }); return; }
      setState({ s: "step", step: b });
    })();
    return () => { live = false; };
  }, [error, at]);
  if (state.s === "done") return <Navigate to="/home" replace />;
  return (
    <Frame area="outside" title="Sign in">
      {state.s === "loading" ? <p role="status" className="mx-auto mt-6 max-w-md text-sm text-text-muted" data-loading>Signing you in…</p>
        : state.s === "step" ? <div className="mx-auto mt-6 max-w-md rounded-xl border border-border bg-surface-raised p-6 shadow-sm"><SocialCode step={state.step} onEnded={(words) => setState({ s: "refused", words })} /></div>
        : <><Notice tone="danger" title="Not signed in" className="mx-auto mt-6 max-w-md"><span data-social-refused>{state.words}</span></Notice><SignInCard /></>}
    </Frame>
  );
}

/** The 6-digit code after the provider (the first time, the key for one new authenticator entry first). */
function SocialCode({ step, onEnded }: { step: Step; onEnded: (words: string) => void }) {
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState<null | "yes" | "no">(null);
  const heading = React.useRef<HTMLHeadingElement>(null), field = React.useRef<HTMLInputElement>(null);
  const setUp = step.step === "set-up", name = NAME[step.provider];
  React.useEffect(() => { if (setUp) heading.current?.focus(); else field.current?.focus(); }, [setUp]);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const typed = code.replace(/\s/g, "");
    if (!/^\d{6}$/.test(typed)) { setError("Type the 6 digits your authenticator app shows."); field.current?.focus(); return; }
    setBusy(true); setError(null);
    const a = await ask<{ next?: unknown }>("/api/platform/session/social/code", { method: "POST", body: JSON.stringify({ code: typed }) });
    if (a.ok && typeof a.body?.next === "string" && /^https:\/\//.test(a.body.next)) { window.location.assign(a.body.next); return; }   // one more round at the provider
    setBusy(false);
    if (a.ok) { onEnded(ODD); return; }
    if (a.code === "CODE_REFUSED") { setCode(""); setError(a.words); field.current?.focus(); return; }
    onEnded(a.words);   // the attempt is over (too old, too many wrong codes, deactivated, turned off): the words, then the card
  };
  const copyKey = async (key: string) => { try { await navigator.clipboard.writeText(key); setCopied("yes"); } catch { setCopied("no"); } };
  return (
    <div data-social-step={step.step}>
      <h2 ref={heading} tabIndex={-1} className="text-sm font-semibold outline-none">{setUp ? `Set up your code for ${name} sign-in` : "Type your 6-digit code"}</h2>
      {setUp && step.key ? (
        <div className="mt-2 flex flex-col gap-2 text-sm" data-social-set-up>
          <p>{name} has confirmed who you are. Your firm also asks for a code from an authenticator app. Add one new entry now (you'll use it each time you sign in with {name}):</p>
          <ol className="ml-5 list-decimal space-y-1">
            <li>In your authenticator app, choose to add an account by typing a key.</li>
            <li>Type this key (spaces don't matter):
              <span className="mt-1 flex flex-wrap items-center gap-2">
                <code className="rounded-lg border border-border bg-surface px-2 py-1 font-mono text-sm tracking-wider" data-social-key><span aria-hidden>{grouped(step.key)}</span><span className="sr-only">{step.key.split("").join(" ")}</span></code>
                <Button type="button" variant="secondary" size="sm" onClick={() => void copyKey(step.key!)}>Copy key</Button>
                <span role="status" className="text-xs text-text-muted">{copied === "yes" ? "Key copied." : copied === "no" ? "Could not copy: type the key instead." : ""}</span>
              </span>
            </li>
            <li>Type the 6-digit code the app then shows.</li>
          </ol>
          {step.otpauth?.startsWith("otpauth://") ? <p>On this phone? <a className="text-text-link underline" href={step.otpauth}>Open the key in your authenticator app</a>.</p> : null}
        </div>
      ) : <p className="mt-1 text-sm text-text-muted">{name} has confirmed who you are. Open your authenticator app and type the code it shows for ExpatReady ({name} sign-in).</p>}
      <form className="mt-4 flex flex-col gap-3" onSubmit={send} noValidate>
        <Field label="6-digit code"><Input ref={field} value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={9} pattern="[0-9 ]*" required data-social-code /></Field>
        {error ? <Notice tone="danger" title="Not signed in"><span data-social-error>{error}</span></Notice> : null}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" busy={busy}>{setUp ? "Finish set-up" : "Verify"}</Button>
          <a className="text-sm text-text-link underline" href="/home">Start again</a>
        </div>
      </form>
    </div>
  );
}
