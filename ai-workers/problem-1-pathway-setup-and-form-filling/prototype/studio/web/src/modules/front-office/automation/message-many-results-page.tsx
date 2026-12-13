// FO-12s (R1.36; concept screens/fo-12s-automation r2 BR-8, BR-10; AG-2-90 rules 6, 7): Sales › Message many. The list of
// the person's sends (everyone's for a reader who sees all leads, the server's rule) and one send's results: totals sent,
// opened, replied, skipped and cancelled, and each person with their state and reason. While the send is still going the
// page re-reads every 5 seconds and offers Cancel, which stops the people still queued and says how many were already
// sent (rule 6). Opened and replied stay empty until AG-10 reports them (not known yet, FO-12c).
import * as React from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Notice, Table } from "@/components/ui/controls";
import { Skeleton } from "@/components/ui/skeleton";
import { SalesFrame } from "../sales/sales-frame";
import { staffApi, StaffApiError } from "../sales/session";
import { Cancelled, MM_PAGE, MM_PATH, recipientWords, Results, SEND_STATE, SendList } from "./contract";

const WHEN = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short" });
const when = (iso: string) => WHEN.format(new Date(iso));
const NO_KEY = "Message many is for the people your firm lets send it (Owner, Admin and Case Manager). Ask your firm's Owner or Admin.";
const refused = (e: unknown) => e instanceof StaffApiError && e.status === 403;
const failWords = (e: unknown, what: string) => refused(e) ? NO_KEY : e instanceof StaffApiError && e.status < 500 ? e.message : `Could not load ${what}. Please try again.`;

function Total({ k, label, n }: { k: string; label: string; n: number }) {
  return <div className="rounded-lg border border-border bg-surface px-3 py-2" data-mm-total={k}><p className="text-xs text-text-muted">{label}</p><p className="text-2xl font-semibold" data-mm-count>{n}</p></div>;
}

function ResultsBody({ id }: { id: string }) {
  const qc = useQueryClient(), key = ["fo", "message-many", id];
  const q = useQuery({ queryKey: key, retry: false, queryFn: async () => Results.parse(await staffApi(`${MM_PATH}/${encodeURIComponent(id)}`)), refetchInterval: (s) => (s.state.data?.state === "SENDING" ? 5_000 : false) });
  const [asking, setAsking] = React.useState(false), done = React.useRef(false), cancelRef = React.useRef<HTMLButtonElement>(null), opener = React.useRef<HTMLButtonElement>(null);
  const cancel = useMutation({
    mutationFn: async () => Cancelled.parse(await staffApi(`${MM_PATH}/${encodeURIComponent(id)}/cancel`, { method: "POST", json: {} })),
    // Break m8, r2 m1: a confirmed cancel removes the Cancel button once the page re-reads, so focus goes to the page's
    // heading, decided now rather than by whether the button is still there when the dialog closes.
    onSuccess: () => { done.current = true; },
    onSettled: () => { setAsking(false); void qc.invalidateQueries({ queryKey: key }); },
  });
  if (q.isPending) return <div role="status" aria-label="Loading the send" className="mx-auto flex max-w-5xl flex-col gap-3"><Skeleton className="h-8 w-1/2" /><Skeleton className="h-24" /><Skeleton className="h-48" /></div>;
  if (q.isError) {
    const gone = q.error instanceof StaffApiError && q.error.status === 404;
    return <section className="mx-auto max-w-xl rounded-xl border border-border bg-surface-raised p-6"><h1 className="text-lg font-semibold">{gone ? "Send not found" : "Could not load the send"}</h1>
      <p className="mt-1 text-sm text-text-muted">{gone ? "There is no such Message many send, or it is not one you may see." : failWords(q.error, "the send")}</p>
      {gone || refused(q.error) ? <Link to={MM_PAGE} className="mt-3 inline-block text-sm text-text-link hover:underline">Back to Message many</Link> : <Button className="mt-3" variant="secondary" size="sm" onClick={() => void q.refetch()}>Try again</Button>}</section>;
  }
  const s = q.data, t = s.totals;
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <header>
        <h1 tabIndex={-1} className="text-2xl font-semibold outline-none [overflow-wrap:anywhere]">{s.subject}</h1>
        <p className="mt-1 text-sm text-text-muted"><span data-mm-state>{SEND_STATE[s.state] ?? s.state}</span> · Email · started {when(s.startedAt)}{s.finishedAt ? ` · finished ${when(s.finishedAt)}` : ""}{s.cancelledAt ? ` · cancelled ${when(s.cancelledAt)}` : ""}</p>
        {/* Break M1: the counts are the server's when Send was pressed (it reads the list again then), not the preview's. */}
        <p className="mt-1 text-sm">When Send was pressed: {s.preview.willSend} to get it, {s.preview.skipped} skipped. Consent and the frequency limit were checked again for each person when it sent.</p>
      </header>
      {s.state === "SENDING" ? <Notice tone="info" title="Still sending" action={<Button ref={opener} variant="destructive" size="sm" data-mm-cancel onClick={() => setAsking(true)}>Cancel</Button>}>This page updates every few seconds. Cancel stops the people still queued; messages already sent stay sent.</Notice> : null}
      {cancel.isSuccess ? <p role="status" className="text-sm text-text-ok" data-mm-cancelled>Cancelled: {cancel.data.cancelled} queued {cancel.data.cancelled === 1 ? "person gets" : "people get"} nothing. {cancel.data.sentCount} already sent stay sent.</p> : null}
      {cancel.isError ? <p role="alert" className="text-sm text-text-danger">{failWords(cancel.error, "the cancel")}</p> : null}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="Totals" role="group">
        <Total k="sent" label="Sent" n={t.sent} /><Total k="opened" label="Opened" n={t.opened} /><Total k="replied" label="Replied" n={t.replied} /><Total k="skipped" label="Skipped" n={t.skipped} /><Total k="cancelled" label="Cancelled" n={t.cancelled} />
      </div>
      <p className="text-xs text-text-muted">Opened and replied are counted once your email provider reports them.</p>
      <Table label="Each person" head={["Person", "State", "Sent"]}>
        {s.people.map((p) => (
          <tr key={p.partyId} data-mm-recipient={p.name}>
            <td>{p.leadId ? <Link to={`/front-office/leads/${p.leadId}`} className="text-text-link hover:underline [overflow-wrap:anywhere]">{p.name}</Link> : p.name}</td>
            <td data-mm-recipient-state>{recipientWords(p)}</td>
            <td>{p.sentAt ? when(p.sentAt) : <span className="text-text-muted">—</span>}</td>
          </tr>
        ))}
      </Table>
      <Dialog open={asking} onOpenChange={setAsking} title="Cancel this send?" initialFocus={() => cancelRef.current as unknown as HTMLInputElement | null} returnFocus={() => !done.current && opener.current?.isConnected ? opener.current : document.querySelector<HTMLElement>("main h1")}
        footer={<><Button ref={cancelRef} variant="secondary" onClick={() => setAsking(false)}>Keep sending</Button><Button variant="destructive" busy={cancel.isPending} data-mm-cancel-confirm onClick={() => { if (!cancel.isPending) cancel.mutate(); }}>Cancel the send</Button></>}>
        <p className="text-sm">People still queued get nothing. Messages already sent stay sent.</p>
      </Dialog>
    </div>
  );
}

function ListBody() {
  const q = useQuery({ queryKey: ["fo", "message-many", "list"], retry: false, queryFn: async () => SendList.parse(await staffApi(MM_PATH)) });
  // Break r3 m1: arriving from "Close and check" (a send not confirmed), focus starts at the heading and the page says why.
  const unconfirmed = !!(useLocation().state as { unconfirmed?: boolean } | null)?.unconfirmed, h1 = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => { if (unconfirmed) h1.current?.focus(); }, [unconfirmed]);
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <header><h1 ref={h1} tabIndex={-1} className="text-2xl font-semibold outline-none">Message many</h1><p className="mt-1 text-sm text-text-muted">Emails sent once to a list of leads. Start one from Leads with Message many.</p>
        {unconfirmed ? <p role="status" className="mt-2 text-sm" data-mm-unconfirmed>Your last send was not confirmed. If it is listed here, it went out: do not send it again.</p> : null}</header>
      {q.isPending ? <div role="status" aria-label="Loading the sends"><Skeleton className="h-32" /></div>
        : q.isError ? <Notice tone={refused(q.error) ? "info" : "danger"} title={failWords(q.error, "the sends")} action={refused(q.error) ? undefined : <Button variant="secondary" size="sm" onClick={() => void q.refetch()}>Try again</Button>} />
          : !q.data.length ? <p className="rounded-xl border border-dashed border-border bg-surface-raised px-4 py-8 text-center text-sm text-text-muted" data-mm-none>No sends yet. Use Message many on Leads to send one.</p>
            : <Table label="Sends" head={["Subject", "State", "Started", "Sent", "Skipped"]}>
              {q.data.map((s) => <tr key={s.id} data-mm-send-row><td><Link to={`${MM_PAGE}/${s.id}`} className="text-text-link hover:underline [overflow-wrap:anywhere]">{s.subject}</Link></td><td>{SEND_STATE[s.state] ?? s.state}</td><td>{when(s.startedAt)}</td><td>{s.sent}</td><td>{s.skipped}</td></tr>)}
            </Table>}
    </div>
  );
}

export function MessageManyResultsPage() {
  const { id = "" } = useParams();
  return <SalesFrame crumbs={[{ label: "Message many", to: MM_PAGE }, { label: "Send" }]} back={{ to: MM_PAGE, label: "Message many" }}><ResultsBody id={id} /></SalesFrame>;
}
export function MessageManyListPage() {
  return <SalesFrame crumbs={[{ label: "Message many" }]}><ListBody /></SalesFrame>;
}
