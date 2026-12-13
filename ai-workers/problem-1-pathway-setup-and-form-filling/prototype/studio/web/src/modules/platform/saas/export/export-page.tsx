// PF-11s (concept screens/PF-11s/concept.md C1–C6; AG-16-20 §3.5 "Key screens": one request button, status, download,
// export history; SA-2-33): My account › Security & your data, and its Export page over PF-11 part 1's routes. The Owner
// requests (one operationId per press, kept until the server answers, so a retry is the same request), watches Queued
// turn Ready (the list is read again every 3 s while one is Queued), and downloads their own; an Admin reads the history
// and is told in words who can request. Every rule is the server's (FirmExports); the page only shows its answers.
import * as React from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Notice, Pill, Table } from "@/components/ui/controls";
import { PlatformFrame, usePlatformStaff } from "../../frame";
import { endSession, staffApi, StaffApiError, staffToken, useStaffToken } from "../../session";
import { Billing, KEY as BILLING_KEY } from "../billing-contract";
import { AUDIT_READ, canDownload, EXPORT_KEY, ExportList, ExportRow, fileName, movedWords, panelLine, PATHS, rowNote, STATE, when, WORDS } from "./contract";

const POLL_MS = 3_000;   // Sample (concept C3)
const words = (e: unknown, fallback: string) => (e instanceof StaffApiError ? e.message : fallback);

function History({ rows, staffId, onDownload, busy }: { rows: ExportRow[]; staffId: string; onDownload: (r: ExportRow) => void; busy: string | null }) {
  if (rows.length === 0) return <p className="text-sm text-text-muted" data-export-empty>{WORDS.empty}</p>;
  return (
    <Table label="Data downloads, newest first" head={["Requested", "By", "Status", "Details", ""]} headClass={["whitespace-nowrap", "hidden sm:table-cell", undefined, undefined, undefined]}>
      {rows.map((r) => {
        const mine = r.requestedBy === staffId, s = STATE[r.state];
        return (
          <tr key={r.id} data-export-row={r.id} data-export-state={r.state}>
            <td className="whitespace-nowrap"><time dateTime={r.createdAt}>{when(r.createdAt)}</time></td>
            <td className="hidden min-w-[7rem] sm:table-cell [overflow-wrap:break-word]" data-export-by>{mine ? "You" : r.requestedByName ?? "Someone in your firm"}</td>
            <td><Pill tone={s.tone}><span data-export-status>{s.label}</span></Pill></td>
            <td className="min-w-[14rem] text-sm [overflow-wrap:break-word]" data-export-note>{rowNote(r, mine)}</td>
            <td className="whitespace-nowrap">{canDownload(r, staffId)
              ? <Button size="sm" variant={r.state === "READY" ? "default" : "outline"} onClick={() => onDownload(r)} aria-disabled={busy ? true : undefined} aria-busy={busy === r.id || undefined} data-export-download={r.id}>
                  {busy === r.id ? "Downloading…" : "Download"}<span className="sr-only"> the data requested {when(r.createdAt)}</span></Button>
              : null}</td>
          </tr>
        );
      })}
    </Table>
  );
}

function ExportBody() {
  const me = usePlatformStaff(), token = useStaffToken(), qc = useQueryClient();
  const canRequest = me.keys.includes(EXPORT_KEY.request), canList = me.keys.includes(EXPORT_KEY.list);
  const key = ["pf", "firm-export", token];
  const q = useQuery({ queryKey: key, enabled: !!token && canList, retry: false, queryFn: async () => ExportList.parse(await staffApi("/platform/firm-export")),
    refetchInterval: (query) => (query.state.data?.items.some((r) => r.state === "QUEUED") ? POLL_MS : false) });
  const [asking, setAsking] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [note, setNote] = React.useState<{ tone: "ok" | "danger"; text: string } | null>(null);
  const noteBox = React.useRef<HTMLDivElement>(null);
  /** One operationId per press, kept until the server answers: a retry after a lost answer is the same request (201 then 200). */
  const op = React.useRef<string | null>(null);
  React.useEffect(() => { if (note) noteBox.current?.focus(); }, [note]);
  // Challenge M3: one status region that stays; it says when the person's own Queued request turns Ready or Failed.
  const [status, setStatus] = React.useState("");
  const statusBox = React.useRef<HTMLParagraphElement>(null), focusStatus = React.useRef(false);
  const seen = React.useRef<Map<string, ExportRow["state"]> | null>(null);
  React.useEffect(() => {
    if (!q.data) return;
    const was = seen.current, now = new Map(q.data.items.map((r) => [r.id, r.state] as const));
    seen.current = now;
    // Break M2: once the list shows the row of a kept operationId, that request is settled; the next press is a new one.
    if (op.current && q.data.items.some((r) => r.operationId === op.current)) op.current = null;
    if (!was) { if (q.data.items.some((r) => r.state === "QUEUED" && r.requestedBy === me.staffId)) setStatus(WORDS.queued); return; }
    for (const r of q.data.items) {
      if (r.requestedBy !== me.staffId) continue;
      if (!was.has(r.id) && r.state === "QUEUED") setStatus(WORDS.queued);
      else if (was.get(r.id) !== r.state && (was.get(r.id) === "QUEUED" || !was.has(r.id))) { const w = movedWords(r); if (w) setStatus(w); }
    }
  }, [q.data, me.staffId]);
  React.useEffect(() => { if (focusStatus.current && status) { focusStatus.current = false; statusBox.current?.focus(); } }, [status]);
  // Challenge M2 (SA-2-38 names the data-download screen too): the deletion date, read from the billing record.
  const canBilling = me.keys.includes(BILLING_KEY.view);
  const bill = useQuery({ queryKey: ["pf", "billing", token], enabled: !!token && canBilling, retry: false, queryFn: async () => Billing.parse(await staffApi("/platform/billing")) });
  const leaving = bill.data && (bill.data.hold || bill.data.cancelAtPeriodEnd) ? panelLine(bill.data.hold?.deletionDate ?? null) : null;

  const request = async () => {
    if (asking) return;
    setAsking(true); setNote(null);
    op.current ??= globalThis.crypto.randomUUID();
    try {
      const row = ExportRow.parse(await staffApi("/platform/firm-export", { method: "POST", json: { operationId: op.current } }));
      op.current = null;
      // Said once, in the status region, focus there (challenge m4); a repeat answer (200) says the row's own state (break M2).
      focusStatus.current = true; setStatus(""); window.setTimeout(() => setStatus(row.state === "QUEUED" ? WORDS.queued : movedWords(row) ?? `That download is ${STATE[row.state].label.toLowerCase()}; see the history.`), 0);
    } catch (e) {
      if (e instanceof StaffApiError) { op.current = null; setNote({ tone: "danger", text: words(e, WORDS.requestError) }); }   // the server answered: nothing was made
      else setNote({ tone: "danger", text: WORDS.requestUnknown });   // break M2: no answer, so no claim either way; the next press is the same request
    } finally { setAsking(false); void qc.invalidateQueries({ queryKey: key }); }
  };

  const download = async (r: ExportRow) => {
    if (busy) return;
    setBusy(r.id); setNote(null);
    const sent = staffToken();
    try {
      const res = await fetch(`/api/platform/firm-export/${encodeURIComponent(r.id)}/download`, { headers: { accept: "application/zip, application/problem+json", ...(sent ? { authorization: `Bearer ${sent}` } : {}) } });
      if (!res.ok) {
        const p = await res.json().catch(() => ({})) as { code?: string; detail?: string; title?: string };
        if (res.status === 401) { if (staffToken() === sent) endSession(p.code ?? "NOT_SIGNED_IN"); return; }
        setNote({ tone: "danger", text: [p.title, p.detail].filter(Boolean).join(". ") || WORDS.downloadError });
        return;
      }
      const blob = await res.blob();
      if (staffToken() !== sent) { setNote({ tone: "danger", text: WORDS.sessionChanged }); return; }   // nothing is saved for the next person (break m4: said)
      const url = URL.createObjectURL(blob), a = document.createElement("a"), name = fileName(res.headers.get("content-disposition"));
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setNote({ tone: "ok", text: `Download saved: ${name}. It is recorded in the Activity log.` });
    } catch { setNote({ tone: "danger", text: WORDS.downloadError }); }
    finally { setBusy(null); void qc.invalidateQueries({ queryKey: key }); }
  };

  if (!canList && !canRequest) return <Notice tone="info" title={WORDS.noAccess}><span data-export-no-access>{WORDS.noAccessAsk}</span></Notice>;
  const queued = q.data?.items.some((r) => r.state === "QUEUED" && r.requestedBy === me.staffId) ?? false;
  return (
    <>
      {leaving ? <Notice tone="warn" title={WORDS.panelTitle} className="mb-4"><span data-export-leaving>{leaving}</span></Notice> : null}
      <section aria-labelledby="pf11s-request" className="rounded-xl border border-border bg-surface-raised p-5 shadow-sm" data-export-request-box>
        <h2 id="pf11s-request" className="text-base font-semibold">Request a download</h2>
        <p className="mt-1 text-sm text-text-muted">{WORDS.intro}</p>
        {canRequest
          ? <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button onClick={request} busy={asking} disabled={asking || queued} data-export-request>{asking ? WORDS.requesting : WORDS.request}</Button>
            </div>
          : <p className="mt-3 text-sm" data-export-owner-only>{WORDS.ownerOnly}</p>}
        {canRequest ? <p ref={statusBox} tabIndex={-1} role="status" className="mt-2 rounded-md text-sm text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-ring" data-export-status-line>{status}</p> : null}
        {note ? <div ref={noteBox} tabIndex={-1} className="mt-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"><Notice tone={note.tone}><span data-export-note-top>{note.text}</span></Notice></div> : null}
      </section>
      <section aria-labelledby="pf11s-history" className="mt-6">
        <h2 id="pf11s-history" className="mb-2 text-base font-semibold">Download history</h2>
        {!canList ? <p className="text-sm text-text-muted" data-export-no-history>{WORDS.noAccess}</p>
          : q.isError ? <Notice tone="danger" title="Not available" action={<Button variant="outline" size="sm" onClick={() => void q.refetch()} data-export-retry>Retry</Button>}><span data-export-list-error>{words(q.error, WORDS.listError)}</span></Notice>
          : !q.data ? <p role="status" className="text-sm text-text-muted">Loading downloads…</p>
          : <History rows={q.data.items} staffId={me.staffId} onDownload={(r) => void download(r)} busy={busy} />}
      </section>
    </>
  );
}

export function ExportPage() {
  return (
    <PlatformFrame crumbs={[{ label: WORDS.hubTitle, to: PATHS.hub }, { label: "Export" }]} back={{ to: PATHS.hub, label: `Back to ${WORDS.hubTitle}` }}>
      <h1 className="mb-1 text-2xl font-semibold">{WORDS.title}</h1>
      <p className="mb-4 text-sm text-text-muted">The firm's Owner requests it; Admins see the history.</p>
      <ExportBody />
    </PlatformFrame>
  );
}

/** My account › Security & your data: the index of the firm's data pages (concept C1; AUD-4s C5's Activity log moves here). */
function HubBody() {
  const me = usePlatformStaff();
  const entries: { to: string; title: string; text: string }[] = [];
  if (me.keys.includes(EXPORT_KEY.list) || me.keys.includes(EXPORT_KEY.request)) entries.push({ to: PATHS.export, title: "Export", text: "Request and download a copy of all your firm's data." });
  if (me.keys.includes(AUDIT_READ)) entries.push({ to: PATHS.activity, title: "Activity log", text: "Who changed what in your firm. Read-only." });
  if (entries.length === 0) return <Notice tone="info" title={WORDS.noAccess}><span data-your-data-no-access>{WORDS.noAccessAsk}</span></Notice>;
  entries.push({ to: "/platform/trust", title: "Trust", text: "How your firm's data is protected, and the proof you can check yourself." });   // IR-8
  return (
    <>
    <p className="mb-4 text-sm text-text-muted" data-your-data-intro>{WORDS.hubIntro}</p>
    <ul className="grid gap-3 sm:grid-cols-2" data-your-data>
      {entries.map((e) => (
        <li key={e.to}>
          <Link to={e.to} className="block h-full rounded-xl border border-border bg-surface-raised p-4 shadow-sm outline-none hover:bg-text/5 focus-visible:ring-[3px] focus-visible:ring-ring/50" data-your-data-link={e.to}>
            <span className="text-base font-semibold text-text-link">{e.title}</span>
            <span className="mt-1 block text-sm text-text-muted">{e.text}</span>
          </Link>
        </li>
      ))}
    </ul>
    </>
  );
}

export function YourDataPage() {
  return (
    <PlatformFrame crumbs={[{ label: WORDS.hubTitle }]}>
      <h1 className="mb-1 text-2xl font-semibold">{WORDS.hubTitle}</h1>
      <HubBody />
    </PlatformFrame>
  );
}
