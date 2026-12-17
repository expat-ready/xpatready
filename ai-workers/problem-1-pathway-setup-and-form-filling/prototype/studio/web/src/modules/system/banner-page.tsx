// PF-114 part 2 (R1.114; concept-part2 BR-1 to BR-6, §4; SA-12-23, SA-12-25): our console's Banner page. The Platform
// Owner (system/platform-config:manage, the registered menu key) publishes one banner at a time in English and French for
// a window, edits it, and ends it (End now; a scheduled one is cancelled). The list, the rules and every refusal are part
// 1's (api/src/platform/banner/contract.ts): each refusal gets its own words and action, Retry only where a retry can
// succeed (challenge M1). Publish, Edit and End now show only when the list says canChange. The preview is the firm bar
// itself (BannerBar). Times are typed in the browser's zone with UTC beside them; every window shows UTC (the console's
// time) and the reader's own time beside it (concept BR-2).
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BannerBar } from "@/modules/platform/platform-banner";
import { Button, Dialog, Field, Input, Notice, Pill, Textarea } from "@/components/ui/controls";
import { FoldOut } from "@/components/fold-out";
import { momentWords } from "./contract";
import { fromLocalBox } from "./privacy/contract";
import { SystemFrame, useSystemStaff } from "./frame";
import { systemApi, SystemApiError, useSystemToken } from "./session";
import { BANNER_MANAGE_KEY, BannerList, blankDraft, cancelledBeforeStart, COPY, counterWords, draftOf, editBody, MESSAGE_MAX, messageLength, overlapping, publishBody, refusalOf, StaffBanner, yourTime, type Draft } from "./banner-contract";

const SEVERITY_WORDS = { info: "Info", warning: "Warning" } as const;
const statusWords = (b: StaffBanner) => (b.status === "current" ? "Showing now" : b.status === "scheduled" ? "Scheduled" : "Ended");
const errorOf = (x: unknown) => (x instanceof SystemApiError ? refusalOf(x.status, x.problem) : refusalOf(null, null));
/** "UTC" words beside a box (the box is the browser's own zone). */
const zoneName = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const utcBeside = (box: string) => { const iso = fromLocalBox(box); return iso ? momentWords(iso) : ""; };

function Severity({ s }: { s: StaffBanner["severity"] }) {
  return <Pill tone={s === "warning" ? "warn" : "info"}><span aria-hidden="true">{s === "warning" ? "▲ " : "i "}</span>{SEVERITY_WORDS[s]}</Pill>;
}

function Window({ b }: { b: StaffBanner }) {
  return <p className="text-xs text-text-muted" data-banner-window>{momentWords(b.startAt)} → {momentWords(b.endAt)} <span className="whitespace-nowrap">({yourTime(b.startAt)} → {yourTime(b.endAt)})</span></p>;
}

/** One current or scheduled banner: as firms see it, the window and who, and its actions. */
function BannerCard({ b, canChange, onEdit, onEnd }: { b: StaffBanner; canChange: boolean; onEdit: (b: StaffBanner, at: HTMLElement) => void; onEnd: (b: StaffBanner, at: HTMLElement) => void }) {
  return (
    <article id={`banner-${b.id}`} tabIndex={-1} aria-label={`${statusWords(b)} banner`} className="rounded-lg border border-border p-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" data-banner={b.status}>
      <BannerBar banner={b} preview />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Window b={b} />
          <p className="text-xs text-text-muted">Published by {b.createdByName} · {b.dismissible ? "Firm users can dismiss it" : "Cannot be dismissed"}</p>
        </div>
        {canChange ? <div className="flex gap-2">
          <Button variant="outline" size="sm" className="max-sm:min-h-11" onClick={(e) => onEdit(b, e.currentTarget)} data-banner-edit={b.status}>Edit</Button>
          <Button variant="outline" size="sm" className="max-sm:min-h-11" onClick={(e) => onEnd(b, e.currentTarget)} data-banner-end={b.status}>{b.status === "scheduled" ? "Cancel it" : "End now"}</Button>
        </div> : null}
      </div>
    </article>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const id = `banner-section-${title.toLowerCase().replace(/\s+/g, "-")}`;
  return <section aria-labelledby={id} className="rounded-xl border border-border bg-surface-raised p-4 shadow-sm"><h2 id={id} className="mb-3 text-base font-semibold">{title}</h2>{children}</section>;
}

function History({ rows }: { rows: StaffBanner[] }) {
  if (!rows.length) return <p className="text-sm text-text-muted" data-banner-history-empty>{COPY.noHistory}</p>;
  return (
    <div className="max-h-[28rem] overflow-auto" tabIndex={0} role="region" aria-label="History of banners">
      <table className="w-full text-left text-sm" data-banner-history>
        <thead className="text-xs text-text-muted"><tr><th className="py-1 pr-3 font-medium">Window (UTC)</th><th className="py-1 pr-3 font-medium">Severity</th><th className="py-1 pr-3 font-medium">Messages</th><th className="py-1 pr-3 font-medium">Published by</th><th className="py-1 font-medium">Ended</th></tr></thead>
        <tbody>{rows.map((b) => { const never = cancelledBeforeStart(b); return (
          <tr key={b.id} className="border-t border-border align-top" data-banner-history-row data-banner-cancelled={never || undefined}>
            <td className="py-2 pr-3 text-xs">{never
              ? <><span className="font-medium">Cancelled before it started: firms never saw it.</span><span className="block">Was to start {momentWords(b.startAt)}</span><span className="block text-text-muted">{yourTime(b.startAt)}</span></>
              : <>{momentWords(b.startAt)} → {momentWords(b.endAt)}<span className="block text-text-muted">{yourTime(b.startAt)} → {yourTime(b.endAt)}</span></>}</td>
            <td className="py-2 pr-3"><Severity s={b.severity} /></td>
            <td className="max-w-96 py-2 pr-3 [overflow-wrap:anywhere]"><p lang="en">{b.messageEn}</p><p className="text-text-muted" lang="fr">{b.messageFr}</p></td>
            <td className="py-2 pr-3 text-xs">{b.createdByName}</td>
            <td className="py-2 text-xs">{b.endedAt ? `${never ? "Cancelled by " : ""}${b.endedByName ?? "Our staff"}, ${momentWords(b.endedAt)}` : "Ran to its end"}</td>
          </tr>); })}
        </tbody>
      </table>
    </div>
  );
}

/** Publish (no banner) or edit (a current or scheduled banner). */
function Composer({ open, banner, kept, list, onClose, onDone, onShow, returnFocus }: { open: boolean; banner: StaffBanner | null; /** A publish's words kept over "Show it" (BR-6). */ kept: Draft | null; list: BannerList; onClose: () => void; onDone: (published: boolean) => void; onShow: (id: string, d: Draft | null) => void; returnFocus: () => HTMLElement | null }) {
  const qc = useQueryClient();
  // A fresh form per opening: the parent keys this dialog on each opening, so the fields start from the props.
  const [d, setD] = React.useState<Draft>(() => (banner ? draftOf(banner) : kept ?? blankDraft(new Date())));
  const [errors, setErrors] = React.useState<Record<string, string>>({}), [busy, setBusy] = React.useState(false);
  const [advanced, setAdvanced] = React.useState(() => !!banner && (banner.severity !== "info" || !banner.dismissible));
  const [inWay, setInWay] = React.useState<string | null>(null), [refused, setRefused] = React.useState(0);
  const [base, setBase] = React.useState<StaffBanner | null>(banner);
  const form = React.useRef<HTMLFormElement>(null);
  React.useEffect(() => { if (refused) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [refused]);
  const put = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((o) => ({ ...o, [k]: v }));
    const f = k === "start" ? "startAt" : k === "end" ? "endAt" : k;
    setErrors((o) => (f in o ? Object.fromEntries(Object.entries(o).filter(([n]) => n !== f)) : o));
  };
  const started = base?.status === "current";
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    // An empty or unreadable time box is named here, in the page's words (breaker m3); the API checks the rest.
    const empty: Record<string, string> = {};
    if (!(base?.status === "current") && !fromLocalBox(d.start)) empty.startAt = COPY.pickStart;
    if (!fromLocalBox(d.end)) empty.endAt = COPY.pickEnd;
    if (Object.keys(empty).length) { setErrors(empty); setRefused((n) => n + 1); return; }
    setBusy(true); setErrors({}); setInWay(null);
    try {
      if (base) await systemApi(`/banners/${base.id}`, { method: "PATCH", json: editBody(base, d) });
      else await systemApi("/banners", { method: "POST", json: publishBody(d) });
      onDone(!base);
    } catch (x) {
      const r = errorOf(x);
      if (r.kind === "signedOut") return;   // the console's sign-in card takes over, with its reason
      if (r.kind === "fields") setErrors(r.fields);
      else if (r.kind === "overlap") {
        setErrors({ startAt: r.words, endAt: r.words });
        // The banner in the way may be newer than the page's list (published elsewhere): read it again (breaker m1).
        const fresh = await qc.fetchQuery({ queryKey: ["sys", "banners", "now"], staleTime: 0, queryFn: async () => BannerList.parse(await systemApi("/banners")) }).catch(() => list);
        void qc.invalidateQueries({ queryKey: ["sys", "banners"] });
        setInWay(overlapping(fresh, fromLocalBox(d.start) ?? (started && base ? base.startAt : null), fromLocalBox(d.end), base?.id ?? null)?.id ?? null);
      } else if (r.kind === "stale" && base) {
        // Re-read the list; the dialog now holds the banner as it stands, or says it is no longer open to change.
        const fresh = await systemApi("/banners").then((v) => BannerList.parse(v)).catch(() => null);
        const now = fresh ? [fresh.current, ...fresh.scheduled].find((b) => b?.id === base.id) ?? null : null;
        void qc.invalidateQueries({ queryKey: ["sys", "banners"] });
        if (now) { setBase(now); setD(draftOf(now)); setErrors({ other: r.words }); }
        else setErrors({ other: fresh ? COPY.endedMeanwhile : r.words });
      } else if (r.kind === "ended") { void qc.invalidateQueries({ queryKey: ["sys", "banners"] }); setBase(null); setErrors({ other: r.words }); }
      else if (r.kind === "gone") { void qc.invalidateQueries({ queryKey: ["sys", "banners"] }); setBase(null); setErrors({ other: `${r.words} Your words are kept: publish them as a new banner.` }); }
      else if (r.kind === "forbidden") { void qc.invalidateQueries({ queryKey: ["sys"] }); setErrors({ other: r.words }); }
      else setErrors({ other: r.words });
      setRefused((n) => n + 1);
    } finally { setBusy(false); }
  };
  const msg = (k: "messageEn" | "messageFr", label: string, lang: string) => (
    <Field label={label} hint={<span className={messageLength(d[k]) > MESSAGE_MAX ? "text-text-danger" : undefined} data-counter={k}>{counterWords(d[k])}</span>} error={errors[k]}>
      <Textarea rows={2} lang={lang} value={d[k]} onChange={(e) => put(k, e.target.value)} aria-invalid={errors[k] ? true : undefined} data-field={k} /></Field>);
  const box = (k: "start" | "end", label: string, hint?: string) => {
    const f = k === "start" ? "startAt" : "endAt";
    return (
      <Field label={label} hint={<>{hint ? <span className="block">{hint}</span> : null}{utcBeside(d[k]) ? <span className="block" data-utc={k}><span className="sr-only">In UTC: </span>{utcBeside(d[k])}</span> : null}</>} error={errors[f]}>
        <Input type="datetime-local" value={d[k]} onChange={(e) => put(k, e.target.value)} aria-invalid={errors[f] ? true : undefined} data-field={f} />
      </Field>);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }} title={base ? COPY.editTitle : COPY.publishTitle} description={COPY.noLinks} wide guard returnFocus={returnFocus}
      footer={<><Button type="button" variant="outline" className="max-sm:min-h-11" onClick={onClose}>Cancel</Button>
        <Button type="submit" form="banner-composer" busy={busy} className="max-sm:min-h-11" data-banner-send>{base ? "Save the changes" : "Publish"}</Button></>}>
      <form id="banner-composer" ref={form} onSubmit={send} noValidate className="flex flex-col gap-4">
        {msg("messageEn", "English message", "en")}
        {msg("messageFr", "French message", "fr")}
        {started ? <p className="text-xs text-text-muted" data-banner-dismissed-stay>{COPY.dismissedStay}</p> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          {started && base ? <div className="flex flex-col gap-1 text-sm"><span className="text-xs font-medium text-text">Start</span><span data-banner-started>{momentWords(base.startAt)}</span><span className="text-xs text-text-muted">{COPY.started}</span></div>
            : box("start", "Start", COPY.startHint(zoneName()))}
          {box("end", "End")}
        </div>
        {inWay ? <Button type="button" variant="link" className="self-start px-0" onClick={() => onShow(inWay, base ? null : d)} data-banner-show-it>Show it</Button> : null}
        <FoldOut open={advanced} onToggle={(e) => setAdvanced((e.target as HTMLDetailsElement).open)} className="rounded-lg border border-border p-3" data-banner-advanced
          summary="Advanced" summaryClassName="text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <div className="mt-3 flex flex-col gap-3">
            <fieldset className="flex flex-col gap-1.5">
              <legend className="text-xs font-medium text-text">Severity</legend>
              <div className="flex gap-4">{(["info", "warning"] as const).map((s) => <label key={s} className="flex items-center gap-2 text-sm">
                <input type="radio" name="banner-severity" className="size-4 accent-[var(--color-primary)]" checked={d.severity === s} onChange={() => put("severity", s)} data-severity={s} />{SEVERITY_WORDS[s]}</label>)}</div>
              {errors.severity ? <p role="alert" className="text-xs text-text-danger">{errors.severity}</p> : null}
            </fieldset>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={d.dismissible} onChange={(e) => put("dismissible", e.target.checked)} data-field="dismissible" />Firm users can dismiss it</label>
            {base?.dismissible && !d.dismissible ? <p className="text-xs text-text-muted" data-banner-comes-back>{COPY.comesBack}</p> : null}
          </div>
        </FoldOut>
        <Field label={COPY.reasonLabel} error={errors.reason}><Input value={d.reason} onChange={(e) => put("reason", e.target.value)} data-field="reason" /></Field>
        <div><p className="mb-1 text-xs font-medium text-text-muted">Preview</p>
          <BannerBar banner={{ messageEn: d.messageEn.trim() || "English message", messageFr: d.messageFr.trim() || "Message en français", severity: d.severity, dismissible: d.dismissible }} preview /></div>
        {errors.other ? <Notice tone="danger"><span data-banner-error>{errors.other}</span></Notice> : null}
      </form>
    </Dialog>
  );
}

/** End now (current) or Cancel it (scheduled): part 1's End now with the version seen. */
function EndDialog({ banner, onClose, onDone, returnFocus }: { banner: StaffBanner | null; onClose: () => void; onDone: () => void; returnFocus: () => HTMLElement | null }) {
  const qc = useQueryClient();
  const [reason, setReason] = React.useState(""), [busy, setBusy] = React.useState(false), [error, setError] = React.useState<string | null>(null);
  // The version this dialog ends: a stale answer reads the banner again, so the next press ends what is there now (breaker M1).
  const [seen, setSeen] = React.useState<StaffBanner | null>(banner), [gone, setGone] = React.useState(false);
  const scheduled = banner?.status === "scheduled";
  const send = async () => {
    if (!seen || busy || gone) return;
    setBusy(true); setError(null);
    try { await systemApi(`/banners/${seen.id}/end`, { method: "POST", json: reason.trim() ? { expectedVersion: seen.version, reason: reason.trim() } : { expectedVersion: seen.version } }); onDone(); }
    catch (x) {
      const r = errorOf(x);
      if (r.kind === "signedOut") return;
      if (r.kind !== "retry") void qc.invalidateQueries({ queryKey: ["sys", "banners"] });
      if (r.kind === "stale") {
        const fresh = await systemApi("/banners").then((v) => BannerList.parse(v)).catch(() => null);
        const now = fresh ? [fresh.current, ...fresh.scheduled].find((b) => b?.id === seen.id) ?? null : null;
        if (now) { setSeen(now); setError(COPY.endStale); } else { setGone(true); setError(COPY.endedMeanwhile); }
      } else { if (r.kind === "ended" || r.kind === "gone") setGone(true); setError(r.kind === "fields" ? Object.values(r.fields).join(" ") : r.words); }
    } finally { setBusy(false); }
  };
  return (
    <Dialog open={!!banner} onOpenChange={(o) => { if (!o) onClose(); }} title={scheduled ? COPY.cancelTitle : COPY.endTitle} description={scheduled ? COPY.cancelLead : COPY.endLead} returnFocus={returnFocus}
      footer={<><Button type="button" variant="outline" className="max-sm:min-h-11" onClick={onClose}>{gone ? "Close" : "Keep it"}</Button>
        {gone ? null : <Button type="button" variant="destructive" busy={busy} className="max-sm:min-h-11" onClick={() => void send()} data-banner-end-send>{scheduled ? "Cancel it" : "End now"}</Button>}</>}>
      <div className="flex flex-col gap-3">
        <Field label={COPY.reasonLabel}><Input value={reason} onChange={(e) => setReason(e.target.value)} data-field="end-reason" /></Field>
        {error ? <Notice tone="danger"><span data-banner-end-error>{error}</span></Notice> : null}
      </div>
    </Dialog>
  );
}

function Body() {
  const me = useSystemStaff(), token = useSystemToken(), qc = useQueryClient();
  const allowed = me.keys.includes(BANNER_MANAGE_KEY);
  const q = useQuery({ queryKey: ["sys", "banners", token], enabled: !!token && allowed, retry: false, queryFn: async () => BannerList.parse(await systemApi("/banners")) });
  const [editing, setEditing] = React.useState<{ open: boolean; banner: StaffBanner | null; n: number }>({ open: false, banner: null, n: 0 });
  const [ending, setEnding] = React.useState<StaffBanner | null>(null), [kept, setKept] = React.useState<Draft | null>(null);
  const opener = React.useRef<HTMLElement | null>(null), publishButton = React.useRef<HTMLButtonElement>(null);
  const [said, setSaid] = React.useState("");
  const header = (action: React.ReactNode) => <header className="flex flex-wrap items-start justify-between gap-3">
    <div><h1 className="text-2xl font-semibold">{COPY.title}</h1><p className="mt-1 text-sm text-text-muted">{COPY.lead}</p></div>{action}</header>;
  if (!allowed) return <>{header(null)}<Notice tone="warn"><span data-not-yours="/system/banner">{COPY.notYours}</span></Notice></>;
  if (q.isError) return <>{header(null)}<Notice tone="danger" title={COPY.readFailed} action={<Button variant="outline" size="sm" onClick={() => void q.refetch()}>Retry</Button>}>
    <span data-banner-read-error>{q.error instanceof SystemApiError ? q.error.message : ""}</span></Notice></>;
  if (!q.data) return <>{header(null)}<p role="status" className="text-sm text-text-muted" data-loading>Loading the banners…</p></>;
  const list = q.data;
  const reload = (words: string) => { setSaid(words); void qc.invalidateQueries({ queryKey: ["sys", "banners"] }); };
  const show = (id: string, d: Draft | null) => { setKept(d); setEditing((o) => ({ ...o, open: false })); setTimeout(() => { const el = document.getElementById(`banner-${id}`); el?.scrollIntoView({ block: "center" }); el?.focus(); }, 50); };
  return (
    <>
      {header(list.canChange ? <Button ref={publishButton} className="max-sm:min-h-11" onClick={() => { opener.current = publishButton.current; setEditing((o) => ({ open: true, banner: null, n: o.n + 1 })); }} data-banner-publish>Publish a banner</Button> : null)}
      <p role="status" className="sr-only" data-banner-said>{said}</p>
      <Section title="Showing now">
        {list.current ? <BannerCard b={list.current} canChange={list.canChange} onEdit={(b, at) => { opener.current = at; setEditing((o) => ({ open: true, banner: b, n: o.n + 1 })); }} onEnd={(b, at) => { opener.current = at; setEnding(b); }} />
          : <p className="text-sm text-text-muted" data-banner-none>{COPY.none}</p>}
      </Section>
      <Section title="Scheduled">
        {list.scheduled.length ? <div className="flex flex-col gap-3">{list.scheduled.map((b) => <BannerCard key={b.id} b={b} canChange={list.canChange} onEdit={(x, at) => { opener.current = at; setEditing((o) => ({ open: true, banner: x, n: o.n + 1 })); }} onEnd={(x, at) => { opener.current = at; setEnding(x); }} />)}</div>
          : <p className="text-sm text-text-muted" data-banner-none-scheduled>{COPY.noneScheduled}</p>}
      </Section>
      <Section title="History"><History rows={list.history} /></Section>
      <Composer key={editing.n} open={editing.open} banner={editing.banner} kept={editing.banner ? null : kept} list={list} onClose={() => setEditing((o) => ({ ...o, open: false }))} onShow={show} returnFocus={() => opener.current}
        onDone={(published) => { setKept(null); setEditing((o) => ({ ...o, open: false })); reload(published ? "Banner published." : "Banner saved."); }} />
      <EndDialog key={ending?.id ?? "none"} banner={ending} onClose={() => setEnding(null)} returnFocus={() => opener.current?.isConnected ? opener.current : publishButton.current}
        onDone={() => { const was = ending; setEnding(null); reload(was?.status === "scheduled" ? "Banner cancelled." : "Banner ended."); }} />
    </>
  );
}

export function BannerPage() {
  return (
    <SystemFrame crumbs={[{ label: "Banner" }]}>
      <div className="mx-auto flex max-w-5xl flex-col gap-4">
        <Body />
      </div>
    </SystemFrame>
  );
}
