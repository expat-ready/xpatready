// PF-117 part 3 (R1.117; SA-7-5, SA-7-6, SA-7-23; QA-875): the invite link's page, /system/accept-invite#token=…, under our
// console's frame (never the firm Studio's shell: QA-875). Before any session: part 1's `POST /api/system/invites/look`
// says whose invite it is and what is next, then `accept` sets the password (step 1) and the second step (step 2; on the
// local stand-in a confirmation, no app). The token stays in the address's fragment and travels only in the request
// body (never a path or a query: they reach logs), and no console token is ever sent with these calls. A used, replaced,
// cancelled or expired link shows the server's own words (410), an unknown one its 404 words.
import * as React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Frame, tabName, useWhere } from "@/components/frame";
import { Button, Field, Input, Notice } from "@/components/ui/controls";
import { problemOf } from "@/modules/front-office/sales/contract";
import { momentWords } from "./contract";
import { SystemApiError } from "./session";
import { ACCEPT_COPY as C, InviteAccepted, InviteLook } from "./staff-contract";

/** The link's door: no authorization header, ever (the person has no session yet). */
async function inviteCall<T>(path: "look" | "accept", json: unknown): Promise<T> {
  const res = await fetch(`/api/system/invites/${path}`, { method: "POST", headers: { accept: "application/json", "content-type": "application/json" }, body: JSON.stringify(json) });
  const text = await res.text();
  const data: unknown = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
  if (!res.ok) throw new SystemApiError(res.status, problemOf(data, res.status));
  return data as T;
}
const tokenOf = (hash: string) => new URLSearchParams(hash.replace(/^#/, "")).get("token")?.trim() || null;
const fieldOf = (e: unknown, k: string) => (e instanceof SystemApiError ? (e.problem.fields?.[k] as string | undefined) ?? null : null);

function Steps({ token, look }: { token: string; look: InviteLook }) {
  const [step, setStep] = React.useState<"password" | "second-step" | "done">(look.next);
  const [pw, setPw] = React.useState(""), [again, setAgain] = React.useState(""), [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null), [pwError, setPwError] = React.useState<string | null>(null), [againError, setAgainError] = React.useState<string | null>(null);
  const heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => { heading.current?.focus(); }, [step]);
  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = pw.length < 12 ? C.tooShort : null, a = !p && pw !== again ? C.mismatch : null;
    setPwError(p); setAgainError(a); setError(null);
    if (p || a) return;
    setBusy(true);
    try { InviteAccepted.parse(await inviteCall("accept", { token, password: pw })); setPw(""); setAgain(""); setStep("second-step"); }
    catch (x) { const f = fieldOf(x, "password"); if (f) setPwError(f); else setError(x instanceof SystemApiError ? x.message : "Could not save. Please try again."); }
    finally { setBusy(false); }
  };
  const saveSecond = async () => {
    setBusy(true); setError(null);
    try { InviteAccepted.parse(await inviteCall("accept", { token, secondStep: true })); setStep("done"); }
    catch (x) { setError(x instanceof SystemApiError ? x.message : "Could not save. Please try again."); }
    finally { setBusy(false); }
  };
  const h = (t: string) => <h2 ref={heading} tabIndex={-1} className="text-base font-semibold outline-none" data-accept-step={step}>{t}</h2>;
  if (step === "done") return <div className="mt-4 flex flex-col gap-3" data-accept-done>
    {h(C.doneTitle)}<p className="text-sm">{C.done}</p>
    <Link to="/system" className="self-start text-sm font-medium text-text-link underline">{C.signIn}</Link></div>;
  return (
    <div className="mt-4 flex flex-col gap-3">
      {step === "password" ? <>
        {h(C.step1)}
        <form className="flex flex-col gap-3" onSubmit={savePassword} noValidate>
          <input type="email" autoComplete="username" value={look.email} readOnly hidden />
          <Field label={C.passwordLabel} hint={C.passwordHint} error={pwError}><Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} data-field="password" aria-invalid={!!pwError || undefined} /></Field>
          <Field label={C.confirmLabel} error={againError}><Input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} data-field="password-again" aria-invalid={!!againError || undefined} /></Field>
          <Button type="submit" busy={busy} className="self-start" data-save-password>{C.savePassword}</Button>
        </form>
      </> : <>
        {h(C.step2)}
        <p className="text-sm text-text-muted">{C.secondStepLead}</p>
        <Button busy={busy} className="self-start" onClick={() => void saveSecond()} data-save-second-step>{C.secondStepDone}</Button>
      </>}
      {error ? <Notice tone="danger" title={C.linkFailed}><span role="alert" data-accept-error>{error}</span></Notice> : null}
    </div>
  );
}

function Body() {
  // Breaker r1 m1: the token is kept in memory and taken out of the address bar and history at once (as the other link pages);
  // a newer link opened in this tab (m2) changes the fragment and is read again.
  const [link, setLink] = React.useState(() => ({ token: tokenOf(window.location.hash), opened: 0 }));
  const token = link.token;
  React.useEffect(() => {
    const clear = () => { if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search); };
    clear();
    const changed = () => { const t = tokenOf(window.location.hash); if (t) { setLink((l) => ({ token: t, opened: l.opened + 1 })); clear(); } };   // the same link again is read again
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  const look = useQuery({ queryKey: ["invite-look", token, link.opened], enabled: !!token, retry: false, staleTime: Infinity, gcTime: 0, queryFn: async () => InviteLook.parse(await inviteCall("look", { token })) });
  const err = look.error instanceof SystemApiError ? look.error : null;
  return (
    <section aria-labelledby="accept-title" className="mx-auto mt-6 max-w-md rounded-xl border border-border bg-surface-raised p-6 shadow-sm" data-accept-invite>
      <h1 id="accept-title" className="text-lg font-semibold">{C.title}</h1>
      {!token ? <Notice tone="danger" title={C.linkFailed} className="mt-3"><span data-accept-error>{C.noToken}</span></Notice>
        : look.isPending ? <p role="status" className="mt-3 text-sm text-text-muted" data-loading>{C.checking}</p>
          : look.isError ? <Notice tone="danger" title={err?.problem.title ?? C.linkFailed} className="mt-3"><span role="alert" data-accept-error>{err ? err.message : "Could not check the link. Please reload the page."}</span></Notice>
            : <>
              <p className="mt-1 text-sm [overflow-wrap:anywhere]" data-accept-who>{C.greeting(look.data.name, look.data.email)}</p>
              <p className="mt-1 text-xs text-text-muted">{C.expires(momentWords(look.data.expiresAt))}</p>
              <Steps key={`${link.opened}`} token={token} look={look.data} />
            </>}
    </section>
  );
}

function Place() { useWhere([{ label: "Console", to: "/system" }, { label: C.title }], null); return null; }

export function AcceptInvitePage() {
  React.useEffect(() => { const was = document.title; document.title = tabName(C.title, "Console"); return () => { document.title = was; }; }, []);
  return <Frame area="outside" title="Console" home="/system"><Place /><Body /></Frame>;
}
