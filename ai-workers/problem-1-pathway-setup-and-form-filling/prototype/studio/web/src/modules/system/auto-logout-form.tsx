// PF-116 part 2 (R1.116; concept screens/PF-116/concept-part2.md SR-6, SR-7, §9; SA-12-27, SA-12-29, SA-7-10): the
// Platform Owner's Auto-logout form inside PF-115's Security settings › Auto-logout section. The idle minutes, the absolute
// minutes, the mode only where the deployment allows it off (part 1's `offAllowed`, never in production), a reason, Save:
// PF-115's PUT /api/system/platform-settings/staff.auto_logout { value, expectedVersion, reason } as it answers. The client
// checks only what part 1's schema checks, in its words; a 422 names each field and sums up at the top; a step-up refusal
// opens "Confirm it's you" and keeps what was typed; a stale version shows theirs beside yours. After a save every session
// clock in this tab re-reads the policy.
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Field, Input } from "@/components/ui/controls";
import { systemApi, SystemApiError, useSystemToken } from "./session";
import { StepUpCancelled, type useStepUp } from "./confirm-its-you";
import { rereadSession } from "./session-watch";
import { AUTO_LOGOUT_KEY, reasonProblem, refusalOf, sameValue, SECURITY_COPY as S, valueWords, type Setting } from "./security-settings-contract";
import { AUTO_LOGOUT_COPY as C, autoLogoutFields, span, draftOf, draftProblems, draftValue, SessionRead, type Draft, type DraftErrors } from "./auto-logout-contract";

type Errors = DraftErrors & { other?: string; retry?: boolean; summary?: string[] };

export function AutoLogoutForm({ s, run, reload, said }: { s: Setting; run: ReturnType<typeof useStepUp>["run"]; reload: () => void; said: (w: string) => void }) {
  const token = useSystemToken();
  // Part 1's session read says whether this deployment may turn auto-logout off (offAllowed: never in production).
  const sq = useQuery({ queryKey: ["sys", "session", "read", token], enabled: !!token, retry: false, queryFn: async () => SessionRead.parse(await systemApi("/session", { background: true })) });
  const offAllowed = sq.data?.offAllowed ?? false;   // Save waits for the answer (review nit); a failed read keeps the mode hidden and the stored mode
  const [draft, setDraft] = React.useState<Draft>(() => draftOf(s.value));
  const [based, setBased] = React.useState<number | null>(null), [stale, setStale] = React.useState(false);
  const [errors, setErrors] = React.useState<Errors>({}), [busy, setBusy] = React.useState(false);
  const summary = React.useRef<HTMLDivElement>(null);
  // A newer stored value (a save, a revert) shows in the form while nothing is being edited here.
  const [seen, setSeen] = React.useState(s.version);
  if (seen !== s.version) { setSeen(s.version); if (based === null) setDraft((d) => ({ ...draftOf(s.value), reason: d.reason })); }
  // Breaker m3: without the session read's answer the stored mode is kept as it is (the server refuses DISABLED in production).
  const valueNow = (d: Draft) => ({ ...draftValue(d), mode: !sq.data || offAllowed ? d.mode : "ENFORCED" as const });
  const edited = !draftProblems(draft) && !sameValue(valueNow(draft), s.value);
  const set = (k: keyof Draft, v: string) => {
    if (k !== "reason" && based === null) setBased(s.version);
    setDraft((d) => ({ ...d, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined, summary: undefined, other: undefined }));
  };
  const focus = (f: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-auto-logout-form] [data-al-field="${f}"]`)?.focus());
  const loadTheirs = () => { setDraft((d) => ({ ...draftOf(s.value), reason: d.reason })); setBased(null); setStale(false); setErrors({}); focus("idle"); };

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return;
    const bad = draftProblems(draft), why = reasonProblem(draft.reason);
    if (bad || why) { setErrors({ ...bad, reason: why ?? undefined }); focus(bad?.idle ? "idle" : bad?.absolute ? "absolute" : "reason"); return; }
    if (sameValue(valueNow(draft), s.value)) { setErrors({ other: S.same }); return; }
    setBusy(true); setErrors({});
    try {
      const r = await run(() => systemApi<{ version: number }>(`/platform-settings/${AUTO_LOGOUT_KEY}`, { method: "PUT", json: { value: valueNow(draft), expectedVersion: based ?? s.version, reason: draft.reason } }));
      setBased(null); setStale(false); setDraft((d) => ({ ...d, reason: "" })); reload(); rereadSession(); said(S.saved(r.version));
    } catch (x) {
      if (x instanceof StepUpCancelled) return;
      if (x instanceof SystemApiError && x.status === 422 && x.problem.fields) {
        const f = autoLogoutFields(x.problem.fields);
        setErrors({ ...f.errors, summary: [x.message || C.summary, f.errors.value ?? "", ...f.other] });
        requestAnimationFrame(() => summary.current?.focus());
      } else if (x instanceof SystemApiError) {
        const w = refusalOf(x.status, x.problem.code, x.message);
        if (w.reload) reload();
        if (x.problem.code === "STALE_VERSION") setStale(true);
        setErrors({ other: w.words, retry: w.retry });
      } else setErrors({ other: S.saveFailed, retry: true });
    } finally { setBusy(false); }
  };

  const absMinutes = Number(draft.absolute);
  return (
    <form onSubmit={save} noValidate className="flex max-w-[40rem] flex-col gap-3" data-auto-logout-form>
      {errors.summary ? <div ref={summary} tabIndex={-1} role="alert" className="rounded-lg border border-danger/40 bg-danger/5 p-2 text-sm text-text-danger outline-none" data-al-summary>{errors.summary.filter(Boolean).map((w, i) => <p key={i}>{w}</p>)}</div> : null}
      <Field label={C.idle} hint={C.idleHint} error={errors.idle}>
        <Input inputMode="numeric" value={draft.idle} onChange={(e) => set("idle", e.target.value)} className="max-w-32" data-al-field="idle" /></Field>
      <Field label={C.absolute} hint={<>{C.absoluteHint}{Number.isInteger(absMinutes) && absMinutes > 0 ? <span data-absolute-span> That is {span(absMinutes)}.</span> : null}</>} error={errors.absolute}>
        <Input inputMode="numeric" value={draft.absolute} onChange={(e) => set("absolute", e.target.value)} className="max-w-32" data-al-field="absolute" /></Field>
      {offAllowed ? <fieldset className="flex flex-col gap-1.5" data-al-field="mode" aria-describedby={errors.mode ? "al-mode-error" : undefined}>
        <legend className="mb-1 text-xs font-medium text-text">{C.mode}</legend>
        {(["ENFORCED", "DISABLED"] as const).map((m) => <label key={m} className="flex items-center gap-2 text-sm">
          <input type="radio" name="auto-logout-mode" value={m} checked={draft.mode === m} onChange={() => set("mode", m)} data-mode={m} />{m === "ENFORCED" ? C.enforced : C.off}</label>)}
        {errors.mode ? <p id="al-mode-error" role="alert" className="text-xs text-text-danger">{errors.mode}</p> : null}
      </fieldset> : null}
      <Field label={S.reason} hint={S.reasonHint} error={errors.reason}>
        <Input value={draft.reason} onChange={(e) => set("reason", e.target.value)} data-al-field="reason" /></Field>
      {stale && based !== null && (s.version ?? 0) > based ? <div className="flex flex-col gap-2 rounded-lg border border-warn/50 bg-warn/10 p-3 text-sm" data-al-stale>
        <p className="font-medium">{S.theirs(s.version ?? 0)} <span data-al-theirs>{valueWords(s.key, s.value)}</span></p>
        <p className="text-xs text-text-muted">{S.staleHow}</p>
        <Button type="button" variant="outline" size="sm" className="self-start max-sm:min-h-11" onClick={loadTheirs} data-al-load-theirs>{S.loadTheirs}</Button>
      </div> : null}
      {errors.other ? <div className="flex flex-wrap items-center gap-2"><p role="alert" className="text-sm text-text-danger" data-al-save-error>{errors.other}</p>
        {errors.retry ? <Button type="submit" variant="outline" size="sm" busy={busy} data-al-retry>Retry</Button> : null}</div> : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" busy={busy || sq.isPending} className="max-sm:min-h-11" data-al-save>{S.save}</Button>
        {edited ? <span className="text-sm text-text-warn" data-al-not-saved>{S.notSaved}</span> : null}
      </div>
    </form>
  );
}
