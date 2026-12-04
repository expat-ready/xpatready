// PF-113 part 2 (R1.113; concept screens/PF-113/concept-part2.md BR-2 to BR-7, §4, §5; SA-12-20, SA-12-22, SA-12-25): our
// console's Maintenance page, /system/maintenance, for holders of system/maintenance-mode:toggle (the Platform Owner only,
// Sample). The state in force, Turn on (both messages, an optional estimated end, a reason, with a preview of what firms
// and clients see), Change message or end while on, Turn off (a reason only), and the last 50 changes with who by name.
// Part 1's GET and POST /api/system/maintenance as they answer: a 422 names its fields (shown on them), a 409 SAME_STATE
// says nothing changed. Before a dialog opens and again before it sends, the state is read again: a change by someone
// else meanwhile stops the send and says so (BR-5b, challenge m5). Without the key: the API's own 403 words.
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Field, Input, Notice, Pill, Table, Textarea } from "@/components/ui/controls";
import { localMoment, MAINTENANCE_COPY as FIRM } from "@/lib/maintenance";
import { SystemFrame, useSystemStaff } from "./frame";
import { systemApi, SystemApiError, useSystemToken } from "./session";
import { isoToLocalInput, localInputToIso, MAINTENANCE_COPY as C, MAINTENANCE_KEY, MAINTENANCE_MESSAGE_MAX, maintenanceWho, MaintenanceRead, momentWords } from "./contract";

type Draft = { messageEn: string; messageFr: string; end: string; reason: string };
const readNow = async () => MaintenanceRead.parse(await systemApi("/maintenance"));
const fieldWords = (x: unknown): Record<string, string> => {
  // BR-6: anything that is not a field's words is one line in the dialog, with Retry when sending again can help (no
  // answer, or a 5xx; Copilot on #4873). `retry` is a flag, never shown.
  if (!(x instanceof SystemApiError)) return { other: C.saveFailed, retry: "1" };
  if (x.problem.code === "SAME_STATE") return { other: C.same };
  const f = x.problem.fields ?? {};
  return Object.keys(f).length ? { ...(f.estimatedEnd ? { end: f.estimatedEnd } : {}), ...Object.fromEntries(Object.entries(f).filter(([k]) => k !== "estimatedEnd")) }
    : { other: x.message || C.saveFailed, ...(x.status >= 500 ? { retry: "1" } : {}) };
};

/** What firms and clients will see (EXPERIENCE §2.4: the preview beside the editor). */
function Preview({ d }: { d: Draft }) {
  const end = localInputToIso(d.end);
  return (
    <section aria-label={C.preview} className="rounded-xl border border-dashed border-border bg-surface-sunken p-3 text-sm" data-mm-preview>
      <p className="text-xs font-medium text-text-muted">{C.preview}</p>
      <div className="mt-2 rounded-lg border border-border bg-surface-raised p-3">
        <p className="font-semibold">{FIRM.en.heading}</p>
        <p lang="fr" className="text-xs text-text-muted">{FIRM.fr.heading}</p>
        <p className="mt-2 [overflow-wrap:anywhere]">{d.messageEn.trim() || "…"}</p>
        <p lang="fr" className="mt-1 [overflow-wrap:anywhere]">{d.messageFr.trim() || "…"}</p>
        <p className="mt-2 text-xs text-text-muted">{end ? `${FIRM.en.end} ${localMoment(end, "en")}` : FIRM.en.noEnd}</p>
      </div>
    </section>
  );
}

/** The fields a dialog starts from: the messages in force, else the last used (nothing typed twice); the end only when changing,
 *  and only while it is still ahead (a passed end would be refused, break m2). */
const draftOf = (r: MaintenanceRead, mode: "on" | "change" | "off"): Draft => {
  const last = r.history.find((h) => h.messageEn && h.messageFr);
  return { messageEn: r.state.messageEn ?? last?.messageEn ?? "", messageFr: r.state.messageFr ?? last?.messageFr ?? "", end: mode === "change" && r.state.estimatedEnd && Date.parse(r.state.estimatedEnd) > Date.now() ? isoToLocalInput(r.state.estimatedEnd) : "", reason: "" };
};

/** Mounted once per opening (keyed), so it starts from the state read just before it opened. */
function ChangeDialog({ mode, base, onClose, onDone, onFresh, returnFocus }: { mode: "on" | "change" | "off"; base: MaintenanceRead; onClose: () => void; onDone: (words: string) => void; onFresh: () => void; returnFocus: () => HTMLElement | null }) {
  const [d, setD] = React.useState<Draft>(() => draftOf(base, mode));
  const [errors, setErrors] = React.useState<Record<string, string>>({}), [busy, setBusy] = React.useState(false), [tries, setTries] = React.useState(0);
  const seen = React.useRef<string | null>(base.state.changedAt), form = React.useRef<HTMLFormElement>(null);
  const fill = (r: MaintenanceRead) => { seen.current = r.state.changedAt; setD(draftOf(r, mode)); };
  React.useEffect(() => { if (tries) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [tries]);
  const put = (k: keyof Draft, v: string) => { setD((o) => ({ ...o, [k]: v })); setErrors((o) => { if (!(k in o) && !o.other) return o; const rest = { ...o }; delete rest[k === "end" ? "end" : k]; delete rest.other; delete rest.retry; return rest; }); };
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return;
    setBusy(true); setErrors({});
    try {
      // BR-5b: someone else changed it since this dialog was filled → say so, refill, send nothing.
      const now = await readNow();
      if (now.state.changedAt !== seen.current) {
        fill(now); onFresh();   // the page behind (state, history, band) shows the change too
        setErrors({ other: C.changedMeanwhile(maintenanceWho(now.state.changedBy, now.state.changedByName), now.state.changedAt ? momentWords(now.state.changedAt) : "") });
        setTries((n) => n + 1); return;
      }
      const end = localInputToIso(d.end);
      if (d.end.trim() && !end) { setErrors({ end: "Pick a date and time." }); setTries((n) => n + 1); return; }
      const body = mode === "off" ? { on: false, reason: d.reason } : { on: true, messageEn: d.messageEn, messageFr: d.messageFr, estimatedEnd: end, reason: d.reason };
      await systemApi("/maintenance", { method: "POST", json: body });
      onDone(mode === "off" ? C.turnedOff : mode === "on" ? C.turnedOn : C.changed);
    } catch (x) { setErrors(fieldWords(x)); setTries((n) => n + 1); }
    finally { setBusy(false); }
  };
  const title = mode === "off" ? C.turnOff : mode === "change" ? C.change : C.turnOn;
  const endIso = localInputToIso(d.end);
  const count = (v: string) => `${[...v].length} / ${MAINTENANCE_MESSAGE_MAX}`;
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }} title={title} wide={mode !== "off"} guard returnFocus={returnFocus}
      description={mode === "off" ? C.offLead : undefined}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="mm-form" busy={busy} variant={mode === "off" ? "destructive" : "default"} data-mm-submit>{title}</Button></>}>
      <form id="mm-form" ref={form} onSubmit={send} noValidate className={mode === "off" ? "flex flex-col gap-3" : "grid gap-4 md:grid-cols-[1fr_minmax(0,18rem)]"}>
        <div className="flex flex-col gap-3">
          {mode !== "off" ? <>
            <Field label="English message" hint={`${C.enHint} ${count(d.messageEn)}`} error={errors.messageEn}>
              <Textarea rows={3} value={d.messageEn} onChange={(e) => put("messageEn", e.target.value)} aria-invalid={!!errors.messageEn || undefined} data-field="messageEn" /></Field>
            <Field label="French message" hint={count(d.messageFr)} error={errors.messageFr}>
              <Textarea rows={3} lang="fr" value={d.messageFr} onChange={(e) => put("messageFr", e.target.value)} aria-invalid={!!errors.messageFr || undefined} data-field="messageFr" /></Field>
            <Field label="Estimated end (optional)" hint={<>{C.endHint}{endIso ? <span className="block font-medium" data-mm-end-utc> = {momentWords(endIso)}</span> : null}</>} error={errors.end}>
              <Input type="datetime-local" value={d.end} onChange={(e) => put("end", e.target.value)} aria-invalid={!!errors.end || undefined} data-field="estimatedEnd" /></Field>
          </> : null}
          <Field label="Reason" hint={C.reasonHint} error={errors.reason}>
            <Input value={d.reason} onChange={(e) => put("reason", e.target.value)} aria-invalid={!!errors.reason || undefined} data-field="reason" /></Field>
          {errors.other ? <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-text-danger" data-mm-error>{errors.other}</p>
            {errors.retry ? <Button type="submit" form="mm-form" variant="outline" size="sm" busy={busy} data-mm-retry>Retry</Button> : null}
          </div> : null}
        </div>
        {mode !== "off" ? <Preview d={d} /> : null}
      </form>
    </Dialog>
  );
}

function MaintenanceBody() {
  const me = useSystemStaff(), token = useSystemToken(), qc = useQueryClient();
  const q = useQuery({ queryKey: ["sys", "maintenance", "read", token], enabled: !!token, retry: false, queryFn: readNow });
  const [open_, setOpen] = React.useState<{ mode: "on" | "change" | "off"; base: MaintenanceRead; n: number } | null>(null);
  const [done, setDone] = React.useState<string | null>(null), [opening, setOpening] = React.useState<string | null>(null);
  const last = React.useRef<HTMLElement | null>(null), count = React.useRef(0);
  const refused = q.error instanceof SystemApiError ? q.error : null;
  const refresh = () => void qc.invalidateQueries({ queryKey: ["sys", "maintenance"] });   // the page and the band
  // BR-5b: read again just before a dialog opens, so it starts from the state in force.
  const open = async (m: "on" | "change" | "off", from: HTMLElement) => {
    last.current = from; setOpening(m); setDone(null);
    try { const r = await readNow(); qc.setQueryData(["sys", "maintenance", "read", token], r); count.current += 1; setOpen({ mode: m, base: r, n: count.current }); }
    catch { setDone(C.loadFailed); }
    finally { setOpening(null); }
  };
  const head = (on: boolean | null) => (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 id="mm-title" tabIndex={-1} className="flex items-center gap-2 text-2xl font-semibold outline-none">{C.title}
          {on === null ? null : on ? <Pill tone="warn" title="Firms and clients see the maintenance page"><span aria-hidden="true">▲</span> ON</Pill> : <Pill tone="neutral" title="Firms and clients work as usual"><span aria-hidden="true">○</span> OFF</Pill>}</h1>
        <p className="mt-1 max-w-3xl text-sm text-text-muted">{C.lead}</p>
        {done ? <p role="status" className="mt-1 text-sm text-text-ok" data-done>{done}</p> : null}
      </div>
      {on === null ? null : <div className="flex flex-wrap gap-2">
        {on ? <Button variant="outline" busy={opening === "change"} onClick={(e) => void open("change", e.currentTarget)} className="max-sm:min-h-11" data-mm-change>{C.change}</Button> : null}
        <Button variant={on ? "outline" : "default"} busy={opening === "on" || opening === "off"} className={on ? "text-text-danger max-sm:min-h-11" : "max-sm:min-h-11"} onClick={(e) => void open(on ? "off" : "on", e.currentTarget)} data-mm-main>{on ? C.turnOff : C.turnOn}</Button>
      </div>}
    </header>
  );
  if (!me.keys.includes(MAINTENANCE_KEY) || refused?.status === 403)
    return <div className="mx-auto flex max-w-7xl flex-col gap-4">{head(null)}<Notice tone="danger" title="Not available"><span data-mm-refused>{refused?.message ?? "Only ExpatReady staff who may turn maintenance mode on or off can open this page."}</span></Notice></div>;
  if (!q.data) return <div className="mx-auto flex max-w-7xl flex-col gap-4">{head(null)}
    {q.isError ? <Notice tone="danger" title="Not available" action={<Button variant="outline" size="sm" onClick={() => void q.refetch()}>Retry</Button>}><span data-mm-error>{refused?.message || C.loadFailed}</span></Notice>
      : <p role="status" className="text-sm text-text-muted" data-loading>Loading maintenance mode…</p>}</div>;
  const { state: s, history } = q.data;
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4">
      {head(s.on)}
      <section aria-labelledby="mm-now" className="rounded-xl border border-border bg-surface-raised p-4" data-mm-now={s.on ? "on" : "off"}>
        <h2 id="mm-now" className="text-base font-semibold">{C.inForce}</h2>
        {s.on ? <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[10rem_1fr]">
          <dt className="text-text-muted">English</dt><dd dir="auto" className="[overflow-wrap:anywhere]" data-mm-now-en>{s.messageEn}</dd>
          <dt className="text-text-muted">French</dt><dd lang="fr" dir="auto" className="[overflow-wrap:anywhere]" data-mm-now-fr>{s.messageFr}</dd>
          <dt className="text-text-muted">Estimated end</dt><dd>{s.estimatedEnd ? momentWords(s.estimatedEnd) : C.bandNoEnd}</dd>
          <dt className="text-text-muted">Since</dt><dd>{s.changedAt ? momentWords(s.changedAt) : ""}, by {maintenanceWho(s.changedBy, s.changedByName)}</dd>
          <dt className="text-text-muted">Reason</dt><dd className="[overflow-wrap:anywhere]">{s.reason}</dd>
        </dl> : <p className="mt-1 text-sm text-text-muted">{C.offNow}{s.changedAt ? ` Turned off ${momentWords(s.changedAt)} by ${maintenanceWho(s.changedBy, s.changedByName)}.` : ""}</p>}
      </section>
      <section aria-labelledby="mm-history" className="flex flex-col gap-2">
        <h2 id="mm-history" className="text-base font-semibold">History</h2>
        {!history.length ? <p data-mm-history-empty className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-text-muted">{C.historyEmpty}</p>
          : <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Maintenance history"><Table label="Maintenance history" head={["When", "Change", "By", "Reason", "English message", "French message", "Estimated end"]}>
            {history.map((h) => <tr key={h.seq} data-mm-history={h.seq}>
              <td className="whitespace-nowrap text-sm"><time dateTime={h.at}>{momentWords(h.at)}</time></td>
              <td className="whitespace-nowrap text-sm">{h.on ? <span className="text-text-warn"><span aria-hidden="true">▲ </span>ON</span> : <span><span aria-hidden="true">○ </span>OFF</span>}</td>
              <td className="min-w-28 text-sm [overflow-wrap:anywhere]" data-mm-who>{maintenanceWho(h.actor, h.actorName)}</td>
              <td className="min-w-32 text-sm [overflow-wrap:anywhere]">{h.reason}</td>
              <td dir="auto" className="max-w-56 truncate text-sm focus:whitespace-normal focus:[overflow-wrap:anywhere]" title={h.messageEn ?? ""} tabIndex={h.messageEn ? 0 : undefined}>{h.on ? h.messageEn : "—"}</td>
              <td lang="fr" dir="auto" className="max-w-56 truncate text-sm focus:whitespace-normal focus:[overflow-wrap:anywhere]" title={h.messageFr ?? ""} tabIndex={h.messageFr ? 0 : undefined}>{h.on ? h.messageFr : "—"}</td>
              <td className="whitespace-nowrap text-sm">{h.on && h.estimatedEnd ? momentWords(h.estimatedEnd) : "—"}</td>
            </tr>)}
          </Table></div>}
      </section>
      {open_ ? <ChangeDialog key={open_.n} mode={open_.mode} base={open_.base} returnFocus={() => last.current} onClose={() => { setOpen(null); refresh(); }} onFresh={refresh}
        onDone={(w) => { setOpen(null); setDone(w); refresh(); }} /> : null}
    </div>
  );
}

export function MaintenancePage() {
  return <SystemFrame crumbs={[{ label: "Maintenance" }]}><MaintenanceBody /></SystemFrame>;
}
