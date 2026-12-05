// PF-115 part 2 (R1.115; concept screens/PF-115/concept-part2.md SR-1 to SR-7, §8; SA-12-17, SA-12-27, SA-12-28, SA-7-10): our
// console's Security settings, /system/security, a fixed form (not a typed editor, SA-12-17). The Platform Owner
// (system/platform-config:manage) adds and removes our staff's approved email domains and saves them with a reason; each
// setting's versions newest first with "Revert to this version". Every other staff role with :view reads the same page.
// Part 1's GET /api/system/platform-settings and PUT …/:key { value, expectedVersion, reason } as they answer; a step-up
// refusal opens "Confirm it's you" and keeps the form. The Auto-logout section shows the policy and its versions, and
// PF-116 part 2's form for the Owner (auto-logout-form.tsx; Lead 23 on #5031).
import * as React from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Field, Input, Notice } from "@/components/ui/controls";
import { NOT_YOURS } from "./placeholders/sections";
import { SystemFrame, useSystemStaff } from "./frame";
import { systemApi, SystemApiError, useSystemToken } from "./session";
import { StepUpCancelled, useStepUp } from "./confirm-its-you";
import { Versions } from "./security-versions";
import { AutoLogoutForm } from "./auto-logout-form";
import { rereadSession } from "./session-watch";
import { AUTO_LOGOUT_KEY, CONFIG_MANAGE_KEY, CONFIG_VIEW_KEY, domainProblem, domainsOf, sameValue, DOMAINS_KEY, fieldsOnForm, reasonProblem, refusalOf, SECURITY_COPY as C, SettingsRead, valueWords, type Setting } from "./security-settings-contract";

type Errors = { domain?: string; list?: string; reason?: string; rows?: Record<number, string>; other?: string; retry?: boolean; summary?: string[] };

function Invalid({ s }: { s: Setting }) {
  return s.valid ? null : <Notice tone="warn" title="Check this setting"><span data-invalid={s.key}>{s.canChange ? C.invalidOwner : C.invalidReader}</span></Notice>;
}

function DomainsSection({ s, run, reload, said }: { s: Setting; run: ReturnType<typeof useStepUp>["run"]; reload: () => void; said: (w: string, focus?: string) => void }) {
  const current = domainsOf(s.value);
  const [pending, setPending] = React.useState<string[] | null>(null), [typed, setTyped] = React.useState(""), [reason, setReason] = React.useState("");
  const [errors, setErrors] = React.useState<Errors>({}), [busy, setBusy] = React.useState(false);
  // Review I-1: the version the typed list was built on. It is sent as expectedVersion until the person loads the newer one,
  // so after "Changed by someone else" a second Save is refused again instead of removing their change unseen.
  const [based, setBased] = React.useState<number | null>(null), [stale, setStale] = React.useState(false);
  const list = pending ?? current, changed = pending !== null && !sameValue(pending, current);
  const edit = (next: string[]) => { if (pending === null) setBased(s.version); setPending(next); };
  const loadTheirs = () => { setPending(null); setBased(null); setStale(false); setErrors({}); typedRef.current?.focus(); };
  const typedRef = React.useRef<HTMLInputElement>(null), summary = React.useRef<HTMLDivElement>(null);
  const add = () => {
    const bad = domainProblem(typed, list);
    if (bad) { setErrors({ domain: bad }); typedRef.current?.focus(); return; }
    edit([...list, typed.trim()]); setTyped(""); setErrors({}); typedRef.current?.focus();
  };
  const remove = (d: string, i: number) => {
    const next = list.filter((_, j) => j !== i);   // by position: a stored list may hold a domain twice (breaker m4)
    edit(next); setErrors({});
    // The focus goes to the next row's Remove, else the field (no focus lost on a removed button).
    requestAnimationFrame(() => (document.querySelector<HTMLElement>(`[data-domain-row="${i}"] [data-remove]`) ?? document.querySelector<HTMLElement>(`[data-domain-row="${i - 1}"] [data-remove]`) ?? typedRef.current)?.focus());
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return;
    const bad = reasonProblem(reason);
    if (!changed) { setErrors({ other: C.same }); return; }
    if (bad) { setErrors({ reason: bad }); document.querySelector<HTMLElement>('[data-field="reason"]')?.focus(); return; }
    setBusy(true); setErrors({});
    try {
      const r = await run(() => systemApi<{ version: number }>(`/platform-settings/${DOMAINS_KEY}`, { method: "PUT", json: { value: list, expectedVersion: based ?? s.version, reason } }));
      setPending(null); setBased(null); setStale(false); setReason(""); reload(); said(C.saved(r.version));
    } catch (x) {
      if (x instanceof StepUpCancelled) return;
      if (x instanceof SystemApiError && x.status === 422 && x.problem.fields) {
        const f = fieldsOnForm(x.problem.fields);
        setErrors({ rows: f.domains, list: f.list ?? undefined, reason: f.reason ?? undefined, summary: [x.message, ...f.other] });
        requestAnimationFrame(() => summary.current?.focus());
      } else if (x instanceof SystemApiError) {
        const w = refusalOf(x.status, x.problem.code, x.message);
        if (w.reload) reload();
        if (x.problem.code === "STALE_VERSION") setStale(true);
        setErrors({ other: w.words, retry: w.retry });
      } else setErrors({ other: C.saveFailed, retry: true });
    } finally { setBusy(false); }
  };
  return (
    <section aria-labelledby="sec-domains" className="flex flex-col gap-3 rounded-xl border border-border bg-surface-raised p-4" data-section={DOMAINS_KEY}>
      <h2 id="sec-domains" className="text-base font-semibold">{C.domains}</h2>
      <p className="-mt-2 text-sm text-text-muted">{C.domainsLead}</p>
      <Invalid s={s} />
      {!s.canChange ? <>
        <ul className="flex flex-col gap-1 text-sm" data-domains-read>{current.map((d) => <li key={d} className="[overflow-wrap:anywhere]">{d}</li>)}</ul>
        <p className="text-sm text-text-muted" data-owner-only>{C.ownerOnly}</p>
      </> : <form onSubmit={save} noValidate className="flex flex-col gap-3" data-domains-form>
        {errors.summary ? <div ref={summary} tabIndex={-1} role="alert" className="rounded-lg border border-danger/40 bg-danger/5 p-2 text-sm text-text-danger outline-none" data-summary>{errors.summary.filter(Boolean).map((w, i) => <p key={i}>{w}</p>)}</div> : null}
        <ul className="flex flex-col gap-1" aria-label={C.domains} data-domains>
          {list.map((d, i) => (
            <li key={`${i}:${d}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-1.5 text-sm" data-domain-row={i} data-domain={d}>
              <span className="min-w-0 [overflow-wrap:anywhere]">{d}{!current.includes(d) ? <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-xs text-text-link" data-new>{C.isNew}</span> : null}
                {errors.rows?.[i] ? <span className="block text-xs text-text-danger" data-row-error>{errors.rows[i]}</span> : null}</span>
              {list.length > 1 ? <Button type="button" variant="outline" size="sm" className="max-sm:min-h-11" aria-label={C.remove(d)} onClick={() => remove(d, i)} data-remove>Remove</Button> : null}
            </li>
          ))}
        </ul>
        {list.length === 1 ? <p className="text-xs text-text-muted" data-keep-one>{C.keepOne}</p> : null}
        {errors.list ? <p className="text-sm text-text-danger" data-list-error>{errors.list}</p> : null}
        <div className="flex flex-wrap items-end gap-2">
          <Field label={C.addDomain} error={errors.domain} className="min-w-0 flex-1">
            <Input ref={typedRef} value={typed} inputMode="url" autoCapitalize="none" spellCheck={false} placeholder="expatready.ca" onChange={(e) => { setTyped(e.target.value); if (errors.domain) setErrors({}); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} aria-invalid={!!errors.domain || undefined} data-field="domain" /></Field>
          <Button type="button" variant="outline" onClick={add} className="max-sm:min-h-11" data-add>{C.add}</Button>
        </div>
        <Field label={C.reason} hint={C.reasonHint} error={errors.reason}>
          <Input value={reason} onChange={(e) => { setReason(e.target.value); if (errors.reason) setErrors((o) => ({ ...o, reason: undefined })); }} aria-invalid={!!errors.reason || undefined} data-field="reason" /></Field>
        {stale ? <div className="flex flex-col gap-2 rounded-lg border border-warn/50 bg-warn/10 p-3 text-sm" data-stale>
          <p className="font-medium">{C.theirs(s.version ?? 0)}</p>
          <ul className="flex flex-col gap-0.5" data-theirs>{current.map((d) => <li key={d} className="[overflow-wrap:anywhere]">{d}{!list.includes(d) ? <span className="ml-2 text-xs text-text-danger" data-would-remove>{C.wouldRemove}</span> : null}</li>)}</ul>
          <p className="text-xs text-text-muted">{C.staleHow}</p>
          <Button type="button" variant="outline" size="sm" className="self-start max-sm:min-h-11" onClick={loadTheirs} data-load-theirs>{C.loadTheirs}</Button>
        </div> : null}
        {errors.other ? <div className="flex flex-wrap items-center gap-2"><p role="alert" className="text-sm text-text-danger" data-save-error>{errors.other}</p>
          {errors.retry ? <Button type="submit" variant="outline" size="sm" busy={busy} data-retry>Retry</Button> : null}</div> : null}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" busy={busy} className="max-sm:min-h-11" data-save>{C.save}</Button>
          {changed ? <span className="text-sm text-text-warn" data-not-saved>{C.notSaved}</span> : null}
        </div>
      </form>}
      <Versions setting={s} run={run} unsaved={changed} onReload={reload} onChanged={(w, n) => { loadTheirs(); reload(); said(w, `[data-versions="${s.key}"] [data-version="${n}"] [data-version-heading]`); }} />
    </section>
  );
}

function AutoLogoutSection({ s, run, reload, said }: { s: Setting; run: ReturnType<typeof useStepUp>["run"]; reload: () => void; said: (w: string, focus?: string) => void }) {
  return (
    <section aria-labelledby="sec-auto-logout" className="flex flex-col gap-3 rounded-xl border border-border bg-surface-raised p-4" data-section={AUTO_LOGOUT_KEY}>
      <h2 id="sec-auto-logout" className="text-base font-semibold">{C.autoLogout}</h2>
      <p className="-mt-2 text-sm text-text-muted">{C.autoLogoutLead}</p>
      <Invalid s={s} />
      <p className="text-sm font-medium" data-auto-logout-now>{valueWords(s.key, s.value)}</p>
      {/* PF-116 part 2 (SR-6, SR-7): the Owner's form; every other staff role reads the value above, no disabled inputs. */}
      {!s.canChange ? <p className="text-sm text-text-muted" data-owner-only>{C.ownerOnly}</p> : <AutoLogoutForm s={s} run={run} reload={reload} said={(w) => said(w)} />}
      <Versions setting={s} run={run} onReload={reload} onChanged={(w, n) => { reload(); rereadSession(); said(w, `[data-versions="${s.key}"] [data-version="${n}"] [data-version-heading]`); }} />
    </section>
  );
}

function SecurityBody() {
  const me = useSystemStaff(), token = useSystemToken(), qc = useQueryClient();
  const may = me.keys.includes(CONFIG_VIEW_KEY) || me.keys.includes(CONFIG_MANAGE_KEY);
  // Kept across a "Confirm it's you" token swap (no flash of loading, the forms stay mounted).
  const q = useQuery({ queryKey: ["sys", "platform-settings", token], enabled: !!token && may, retry: false, placeholderData: keepPreviousData, queryFn: async () => SettingsRead.parse(await systemApi("/platform-settings")) });
  const { run, dialog } = useStepUp();
  const [done, setDone] = React.useState<string | null>(null);
  const status = React.useRef<HTMLParagraphElement>(null);
  const reload = () => void qc.invalidateQueries({ queryKey: ["sys", "platform-settings"] });
  /** The words in the status line; the focus there, or (a revert, review N-1) on the new version's heading once it is listed. */
  const said = (w: string, focus?: string) => {
    setDone(w);
    if (!focus) { requestAnimationFrame(() => status.current?.focus()); return; }
    const until = Date.now() + 5_000;
    const find = () => { const el = document.querySelector<HTMLElement>(focus); if (el) el.focus(); else if (Date.now() < until) setTimeout(find, 100); else status.current?.focus(); };
    find();
  };
  const refused = q.error instanceof SystemApiError ? q.error : null;
  const head = (
    <header>
      <h1 className="text-2xl font-semibold">{C.title}</h1>
      <p className="mt-1 max-w-3xl text-sm text-text-muted">{C.lead}</p>
      <p ref={status} tabIndex={-1} role="status" className="mt-1 text-sm text-text-ok outline-none" data-done>{done}</p>
    </header>
  );
  if (!may || refused?.status === 403)
    return <div className="mx-auto flex max-w-2xl flex-col gap-4">{head}<Notice tone="danger" title="Not available"><span data-refused>{refused?.message ?? NOT_YOURS}</span></Notice></div>;
  if (!q.data) return <div className="mx-auto flex max-w-2xl flex-col gap-4">{head}
    {q.isError ? <Notice tone="danger" title="Not available" action={<Button variant="outline" size="sm" onClick={() => void q.refetch()}>Retry</Button>}><span data-load-error>{refused?.message || C.loadFailed}</span></Notice>
      : <p role="status" className="text-sm text-text-muted" data-loading>Loading the security settings…</p>}</div>;
  const by = (k: string) => q.data.settings.find((s) => s.key === k);
  const domains = by(DOMAINS_KEY), auto = by(AUTO_LOGOUT_KEY);
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4" data-security-page>
      {head}
      {domains ? <DomainsSection s={domains} run={run} reload={reload} said={said} /> : null}
      {auto ? <AutoLogoutSection s={auto} run={run} reload={reload} said={said} /> : null}
      {dialog}
    </div>
  );
}

export function SecurityPage() {
  return <SystemFrame crumbs={[{ label: C.title }]}><SecurityBody /></SystemFrame>;
}
