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
// * Linking (#7588 review I4): a first Google sign-in links only from the person's own signed-in session: Profile's "Sign in
//   with Google" row (SocialLinks) → POST /api/platform/session/social/link {provider} (a sign-in in the last 5 minutes;
//   STEP_UP_REQUIRED opens "Confirm it's you", then the person chooses Link again) → {next} → the same provider round, the
//   set-up step, the code. A provider sign-in that is not linked yet comes back as social_error=not_linked.
import * as React from "react";
import { Link, Navigate } from "react-router-dom";
import { Frame } from "@/components/frame";
import { Button, buttonVariants, Field, Input, Notice } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { problemOf } from "@/modules/front-office/sales/contract";
import { SignInCard } from "./frame";
import { staffApi, refreshStaffToken, StaffApiError, staffToken, useRestoringSession, useStaffToken } from "./session";
import { ConfirmItsYou, staffChange, takeWaiting } from "./staff/step-up";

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
  not_linked: "This account isn't linked yet. Sign in with your email and password, then link it on your Profile page.",
  link_mismatch: "This account's email isn't the one you're signed in with. Choose the account with your work email.",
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
  const providers = useOffered() ?? [];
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
  // tokenThen: this tab's session at the refusal, taken once the tab's session restore (a full page load) has answered
  // (undefined until then). Signed in then (a Link round from Profile that was refused): the words with "You are still
  // signed in" and the way back to Profile, never "Not signed in" and the card (#7591 review I3, as CallbackPage's PF-6f
  // DW2). Signed out then: the card; a sign-in from it (or another tab) opens Home, as CallbackPage does (review I1).
  type Refused = { s: "refused"; words: string; tokenThen?: string | null };
  const [state, setState] = React.useState<{ s: "loading" } | { s: "step"; step: Step } | Refused | { s: "done" }>(
    error ? { s: "refused", words: SOCIAL_PAGE_WORDS[error] ?? UNKNOWN } : { s: "loading" });
  const token = useStaffToken(), restoring = useRestoringSession();
  const refuse = (words: string) => setState({ s: "refused", words });
  React.useEffect(() => {
    if (state.s !== "refused" || restoring) return;
    if (state.tokenThen === undefined) setState({ ...state, tokenThen: staffToken() });
    else if (state.tokenThen !== null && !token) setState({ ...state, tokenThen: null });   // signed out since: the card
  }, [state, restoring, token]);
  React.useEffect(() => {
    document.title = "Sign in · ExpatReady";
    if (error) return;
    let live = true;
    void (async () => {
      if (at === "signed-in") { const ok = await refreshStaffToken(); if (live) { if (ok) setState({ s: "done" }); else refuse(SOCIAL_PAGE_WORDS.expired); } return; }
      if (at !== "set-up" && at !== "code") { refuse(UNKNOWN); return; }
      const a = await ask<Step>("/api/platform/session/social/step");
      if (!live) return;
      if (!a.ok) { refuse(a.words); return; }
      const b = a.body;
      if (!b || (b.step !== "set-up" && b.step !== "code") || (b.step === "set-up" && typeof b.key !== "string")) { refuse(ODD); return; }
      setState({ s: "step", step: b });
    })();
    return () => { live = false; };
  }, [error, at]);
  if (state.s === "done" || (state.s === "refused" && state.tokenThen === null && token)) return <Navigate to="/home" replace />;
  const deciding = state.s === "refused" && state.tokenThen === undefined;
  const stillIn = state.s === "refused" && !!state.tokenThen && !!token;
  return (
    <Frame area="outside" title="Sign in">
      {state.s === "loading" || deciding ? <p role="status" className="mx-auto mt-6 max-w-md text-sm text-text-muted" data-loading>Signing you in…</p>
        : stillIn ? <div className="mx-auto mt-6 max-w-md" data-social-still-in><Notice tone="warn" title="You are still signed in."
            action={<Link className="whitespace-nowrap text-text-link underline" to="/account" data-social-back>Back to your Profile</Link>}>
            <span data-social-refused>{state.words}</span></Notice></div>
        : state.s === "step" ? <div className="mx-auto mt-6 max-w-md rounded-xl border border-border bg-surface-raised p-6 shadow-sm"><SocialCode step={state.step} onEnded={refuse} /></div>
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

/** The providers this server offers (the public providers door); null until it answers, [] when none or no answer. */
function useOffered(): Provider[] | null {
  const [providers, setProviders] = React.useState<Provider[] | null>(null);
  React.useEffect(() => {
    let live = true;
    void fetch("/api/platform/session/social/providers", { headers: { accept: "application/json" } })
      .then(async (r) => (r.ok ? ((await r.json()) as { providers?: unknown }).providers : []))
      .then((p) => { if (live) setProviders(Array.isArray(p) ? p.filter((x): x is Provider => x === "google" || x === "microsoft") : []); })
      .catch(() => { if (live) setProviders([]); });
    return () => { live = false; };
  }, []);
  return providers;
}

const LINK = "/platform/session/social/link";
export const LINK_WORDS = {
  about: "Link your work Google account once, then use \"Continue with Google\" on the sign-in page. You'll still type a code from your authenticator app. Linking signs you in again here and signs you out on your other devices.",
  afterSignIn: "After you sign in, choose Link again.",
  odd: "The server answered in a way this page does not understand. Try again.",
} as const;
/** Profile's "Sign in with Google" row: one Link button per provider this server offers; nothing when none. */
export function SocialLinks({ staffId }: { staffId: string }) {
  const offered = useOffered();
  const [busy, setBusy] = React.useState<Provider | null>(null), [said, setSaid] = React.useState<string | null>(null);
  const [ask, setAsk] = React.useState<React.ComponentProps<typeof ConfirmItsYou>["ask"]>(null);
  const first = React.useRef<HTMLButtonElement>(null), [back, setBack] = React.useState(false);
  // Its own waiting key (#7591 review I2): Profile's passkeys take the change waiting under the bare staff id first.
  const key = `social-link:${staffId}`;
  React.useEffect(() => {
    const w = takeWaiting(key);
    if (w?.path === LINK) { setSaid(LINK_WORDS.afterSignIn); setBack(true); }
  }, [key]);
  // Back from "Confirm it's you": focus the first Link button once the server has said which it offers.
  React.useEffect(() => { if (back && offered?.length) requestAnimationFrame(() => first.current?.focus()); }, [back, offered]);
  if (offered === null) return <span className="text-text-muted" role="status" data-social-links-loading>Checking…</span>;
  if (!offered.length) return <span className="text-text-muted" data-social-links-none>Not offered on this server.</span>;
  const link = async (p: Provider) => {
    setBusy(p); setSaid(null); setBack(false);
    try {
      const r = await staffChange<{ next?: unknown }>(LINK, { provider: p });
      if (typeof r?.next === "string" && /^https:\/\//.test(r.next)) { window.location.assign(r.next); return; }
      setSaid(LINK_WORDS.odd);
    } catch (e) {
      if (e instanceof StaffApiError && e.problem.code === "STEP_UP_REQUIRED") { setAsk({ staffId: key, path: LINK, json: { provider: p }, method: "POST", what: `link ${NAME[p]}`, need: `link ${NAME[p]}`, detail: e.message }); return; }
      setSaid(e instanceof StaffApiError ? e.message : LINK_WORDS.odd);
    } finally { setBusy(null); }
  };
  return (
    <div data-social-links>
      <p className="text-text-muted">{LINK_WORDS.about}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {offered.map((p, i) => <Button key={p} ref={i === 0 ? first : undefined} type="button" variant="secondary" size="sm" busy={busy === p} onClick={() => void link(p)} data-social-link={p}>Link {NAME[p]}</Button>)}
      </div>
      <div role="status" aria-live="polite" className="mt-2" data-social-link-result>{said === LINK_WORDS.afterSignIn ? <span data-social-link-said>{said}</span> : null}</div>
      <div role="alert" data-social-link-refused>{said && said !== LINK_WORDS.afterSignIn ? <span className="text-text-danger" data-social-link-said>{said}</span> : null}</div>
      <ConfirmItsYou ask={ask} after={LINK_WORDS.afterSignIn} onClose={() => { setAsk(null); requestAnimationFrame(() => first.current?.focus()); }} />
    </div>
  );
}

type FirmProviders = { google: boolean; microsoft: boolean; domain: string | null; offered: Provider[] };
/** Security's "Sign-in with Google or Microsoft" (agent/staff:manage): the firm's setting, off by default; a change needs a
 *  sign-in in the last 5 minutes ("Confirm it's you", then the change is sent once more). Microsoft needs the firm's domain. */
export function SignInProvidersSetting() {
  const KEY = "firm:sign-in-providers";   // the waiting change's key (step-up.tsx Waiting.staffId: any stable text)
  const [v, setV] = React.useState<FirmProviders | null>(null), [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false), [said, setSaid] = React.useState<{ ok: boolean; words: string } | null>(null);
  const [ask, setAsk] = React.useState<React.ComponentProps<typeof ConfirmItsYou>["ask"]>(null);
  const PATH = "/platform/settings/sign-in-providers";
  const [hidden, setHidden] = React.useState(false);
  const read = React.useCallback(async () => {
    try { setV(await staffApi<FirmProviders>(PATH)); setError(null); }
    catch (e) {
      // not this person's setting (review N4), or a server without the setting's door yet (part b not merged: review N-b)
      if (e instanceof StaffApiError && (e.status === 403 || e.status === 404)) { setHidden(true); return; }
      setError(e instanceof StaffApiError ? e.message : "Could not load the setting. Please try again.");
    }
  }, []);
  // A change waiting after "Confirm it's you" is sent instead of the first read, so a late read never shows the old value
  // over the saved one (review N1); its answer is the whole setting.
  React.useEffect(() => {
    const w = takeWaiting(KEY);
    if (w?.path !== PATH) { void read(); return; }
    void staffChange<FirmProviders>(PATH, w.json, "PUT").then((r) => { setV(r); setSaid({ ok: true, words: "Saved." }); },
      (e) => { setSaid({ ok: false, words: e instanceof StaffApiError ? e.message : "Could not save. Please try again." }); void read(); });
  }, [read]);
  if (hidden) return null;
  if (error) return <Notice tone="danger" title="Not available"><span data-sign-in-providers-refused>{error}</span></Notice>;
  if (!v) return <p role="status" className="text-sm text-text-muted" data-loading>Loading…</p>;
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setSaid(null);
    const json = { google: v.google, microsoft: v.microsoft, domain: v.domain?.trim() ? v.domain.trim().toLowerCase() : null };
    try { setV(await staffChange<FirmProviders>(PATH, json, "PUT")); setSaid({ ok: true, words: "Saved." }); }
    catch (err) {
      if (err instanceof StaffApiError && err.problem.code === "STEP_UP_REQUIRED") { setAsk({ staffId: KEY, path: PATH, json, method: "PUT", what: "change how staff sign in", need: "change how staff sign in", detail: err.message }); return; }
      setSaid({ ok: false, words: err instanceof StaffApiError ? err.message : "Could not save. Please try again." });
    } finally { setBusy(false); }
  };
  const box = (p: Provider) => v.offered.includes(p) || v[p] ? (
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v[p]} onChange={(e) => setV({ ...v, [p]: e.target.checked })} data-sign-in-provider={p} /> Staff may sign in with {NAME[p]}{v.offered.includes(p) ? "" : " (not offered on this server)"}</label>) : null;
  // The dialog stays outside the form: its own sign-in form's submit bubbles through the portal in React's tree and would
  // send Save again (found by the step-up test, review N-a).
  return (<>
    <form className="mt-6 flex max-w-xl flex-col gap-3 rounded-xl border border-border bg-surface-raised px-4 py-3" onSubmit={save} data-sign-in-providers>
      <h2 className="text-sm font-semibold">Sign-in with Google or Microsoft</h2>
      <p className="text-sm text-text-muted">Off by default. Invited staff link their own account once on their Profile page; everyone still types their authenticator code.</p>
      {v.offered.length ? null : <p className="text-sm text-text-muted" data-sign-in-providers-none>This server offers neither yet.</p>}
      {box("google")}{box("microsoft")}
      <Field label="Firm email domain (optional for Google, needed for Microsoft)"><Input value={v.domain ?? ""} onChange={(e) => setV({ ...v, domain: e.target.value })} placeholder="yourfirm.ca" data-sign-in-domain /></Field>
      <div><Button type="submit" busy={busy}>Save</Button></div>
      <div role="status" aria-live="polite" data-sign-in-providers-result>{said?.ok ? <span>{said.words}</span> : null}</div>
      <div role="alert" data-sign-in-providers-failed>{said && !said.ok ? <span className="text-text-danger">{said.words}</span> : null}</div>
    </form>
    <ConfirmItsYou ask={ask} onClose={() => setAsk(null)} />
  </>);
}
