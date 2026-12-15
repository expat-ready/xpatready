// PF-115 part 2 (concept screens/PF-115/concept-part2.md SR-4, SR-5, §8 M2): one setting's versions newest first, with
// "Revert to this version" for the Platform Owner on each version whose value differs from the current one. A revert is
// part 1's POST /api/system/platform-settings/:key/revert { version, expectedVersion, reason }: a new version with N's value;
// no version is changed or deleted. Shared by both sections of the Security settings page (PF-116 part 2 reuses it).
import * as React from "react";
import { Button, Dialog, Field, Input } from "@/components/ui/controls";
import { momentWords } from "./contract";
import { localWords } from "./security-settings-contract";
import { systemApi, SystemApiError } from "./session";
import { StepUpCancelled } from "./confirm-its-you";
import { useRecording } from "@/lib/demo-chrome";
import { filmReason } from "./film-words";   // QA-1309
import { canRevertTo, reasonProblem, refusalOf, SECURITY_COPY as C, valueWords, whoWords, type Setting, type SettingVersion } from "./security-settings-contract";

type Run = <T>(fn: () => Promise<T>) => Promise<T>;

function RevertDialog({ setting, to, run, unsaved, onClose, onDone, onReload, returnFocus }: { setting: Setting; to: SettingVersion; run: Run; unsaved?: boolean; onClose: () => void; onDone: (n: number) => void; onReload: () => void; returnFocus: () => HTMLElement | null }) {
  const [reason, setReason] = React.useState(""), [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<{ reason?: string; other?: string; retry?: boolean }>({});
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return;
    const bad = reasonProblem(reason);
    if (bad) { setError({ reason: bad }); return; }
    setBusy(true); setError({});
    try {
      const r = await run(() => systemApi<{ version: number }>(`/platform-settings/${encodeURIComponent(setting.key)}/revert`, { method: "POST", json: { version: to.version, expectedVersion: setting.version, reason } }));
      onDone(r.version);
    } catch (x) {
      if (x instanceof StepUpCancelled) return;
      if (x instanceof SystemApiError) {
        if (x.problem.fields?.reason) { setError({ reason: x.problem.fields.reason }); return; }
        const w = refusalOf(x.status, x.problem.code, x.message, to.version);
        if (w.reload) onReload();
        setError({ other: w.words, retry: w.retry });
      } else setError({ other: C.saveFailed, retry: true });
    } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }} title={C.revertTitle(to.version)} description={C.revertLead(to.version)} returnFocus={returnFocus}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="sec-revert-form" busy={busy} data-revert-submit>{C.revert}</Button></>}>
      <form id="sec-revert-form" onSubmit={send} noValidate className="flex flex-col gap-3">
        <p className="text-sm [overflow-wrap:anywhere]" data-revert-value>{valueWords(setting.key, to.value)}</p>
        {unsaved ? <p className="text-sm text-text-warn" data-revert-unsaved>{C.revertDropsUnsaved}</p> : null}
        <Field label={C.reason} hint={C.reasonHint} error={error.reason}>
          <Input value={reason} onChange={(e) => { setReason(e.target.value); setError({}); }} aria-invalid={!!error.reason || undefined} data-field="revert-reason" /></Field>
        {error.other ? <div className="flex flex-wrap items-center gap-2"><p role="alert" className="text-sm text-text-danger" data-revert-error>{error.other}</p>
          {error.retry ? <Button type="submit" form="sec-revert-form" variant="outline" size="sm" busy={busy}>Retry</Button> : null}</div> : null}
      </form>
    </Dialog>
  );
}

/** SR-4: newest first; "Current" on the newest; "Reverted to version M" where a version is a revert. */
export function Versions({ setting, run, unsaved, onChanged, onReload }: { setting: Setting; run: Run; unsaved?: boolean; onChanged: (words: string, version: number) => void; onReload: () => void }) {
  const [to, setTo] = React.useState<SettingVersion | null>(null);
  const recording = useRecording();   // QA-1309
  const from = React.useRef<HTMLElement | null>(null);
  const id = `sec-versions-${setting.key.replace(/\W/g, "-")}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2" data-versions={setting.key}>
      <h3 id={id} className="text-sm font-semibold">{C.versions}</h3>
      <ol className="flex flex-col divide-y divide-border rounded-xl border border-border bg-surface-raised">
        {setting.versions.map((v) => (
          <li key={v.version} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2 text-sm" data-version={v.version}>
            <div className="min-w-0 flex-1">
              <p className="font-medium"><span tabIndex={-1} className="outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" data-version-heading>Version {v.version}</span>{v.version === setting.version ? <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-xs text-text-link" data-current>{C.current}</span> : null}
                {v.revertOf ? <span className="ml-2 text-xs text-text-muted" data-revert-of={v.revertOf}>{C.revertedFrom(v.revertOf)}</span> : null}</p>
              <p className="[overflow-wrap:anywhere]" data-version-value>{valueWords(setting.key, v.value)}</p>
              <p className="text-xs text-text-muted [overflow-wrap:anywhere]">{whoWords(v)} · <time dateTime={v.at}>{momentWords(v.at)}</time>{localWords(v.at) ? <span data-local-time> ({localWords(v.at)})</span> : null} · <span data-version-reason>{filmReason(v.reason, recording)}</span></p>
            </div>
            {setting.canChange && canRevertTo(setting, v)
              ? <Button variant="outline" size="sm" className="max-sm:min-h-11" aria-label={`${C.revertTo}: version ${v.version}`} onClick={(e) => { from.current = e.currentTarget; setTo(v); }} data-revert={v.version}>{C.revertTo}</Button> : null}
          </li>
        ))}
      </ol>
      {to ? <RevertDialog key={to.version} setting={setting} to={to} run={run} unsaved={unsaved} returnFocus={() => from.current} onReload={onReload} onClose={() => setTo(null)}
        onDone={(n) => { setTo(null); onChanged(C.reverted(n, to.version), n); }} /> : null}
    </section>
  );
}
