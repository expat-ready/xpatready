// FO-7s3a part 3 (R1.58; concept-trust.md walk step 4; AG-6-62, AG-6-63; FO-7t's `GET …/trust/requests/:id` and
// `POST …/trust/requests/:id/cancel`): one trust request at /money/trust/requests/:id: its DR- number (none while unsent),
// status in the API's words (Waiting, Prepared, Sent, Part paid, Paid, Cancelled), amount, paid, purpose and the client.
// Record trust deposit… while it takes money and the firm takes new trust money (answer Yes); Cancel… with a reason while
// nothing is paid on it. FO-7s3r part 2: while PREPARED (R1.60's deposit request), Send, Edit amount… and Don't send…
// (prepared-actions.tsx) in place of Cancel, and the estimated tax and total due. Out of view, another firm's, unknown, or trust not shown: the same plain "not found" (C5).
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { Button, Dialog, Field, Input, Notice, Pill } from "@/components/ui/controls";
import { Loading } from "@/modules/front-office/sales/loading";
import { PlatformFrame, usePlatformStaff } from "@/modules/platform/frame";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";
import { MONEY_AREA, MoneyMenuSmall } from "../../area";
import { money } from "../../invoices/contract";
import { useTrustAnswer } from "../question";
import { mayCancel, partyPath, REQUEST_KEY, RequestView, statusWords, takesMoney } from "./contract";
import { RecordDepositPanel } from "./record-deposit";
import { PreparedActions, useActionAnswer } from "./prepared-actions";   // FO-7s3r part 2

const Fact = ({ k, v, data }: { k: string; v: React.ReactNode; data: string }) => <div className="min-w-0"><dt className="text-xs font-medium text-text-muted">{k}</dt><dd className="text-sm tabular-nums [overflow-wrap:anywhere]" data-fact={data}>{v}</dd></div>;
function Body() {
  const { id = "" } = useParams(), token = useStaffToken(), me = usePlatformStaff(), qc = useQueryClient();
  const q = useQuery({ queryKey: ["fo", "money", "trust", "request", token, id], enabled: !!token, retry: false, queryFn: async () => RequestView.parse(await staffApi(`/front-office/money/trust/requests/${encodeURIComponent(id)}`)) });
  const yes = useTrustAnswer().data?.answer === "YES";
  const summary = useQuery({ queryKey: ["fo", "money", "request-party-name", token, q.data?.personId ? "person" : "company", q.data?.personId ?? q.data?.companyId ?? ""], enabled: !!token && !!q.data, retry: false,
    queryFn: async () => (await staffApi(`/front-office/money/parties/${q.data!.personId ? "person" : "company"}/${q.data!.personId ?? q.data!.companyId}/summary`)) as { party?: { name?: string | null } } });
  const [depositing, setDepositing] = React.useState(false), [cancelling, setCancelling] = React.useState(false), [reason, setReason] = React.useState(""), [reasonErr, setReasonErr] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false), [said, setSaid] = React.useState<string | null>(null), [failed, setFailed] = React.useState<string | null>(null);
  const depOpener = React.useRef<HTMLButtonElement>(null), cancelOpener = React.useRef<HTMLButtonElement>(null), sending = React.useRef(false), saidBox = React.useRef<HTMLDivElement>(null);
  const answer = useActionAnswer(q.dataUpdatedAt);   // FO-7s3r: Send, Edit amount and Don't send's answer outlives the actions it came from
  if (q.isError) {
    const e = q.error instanceof StaffApiError ? q.error : null;
    return e?.status === 404 ? <Notice tone="info" title="Trust request not found"><span data-request-missing>There is no trust request at this address, or it is not one you can see. <Link to="/money/trust" className="text-text-link underline">Back to Trust</Link></span></Notice>
      : <Notice tone="danger" title="Could not load the trust request"><span data-request-error>{e?.message ?? "Please reload the page."}</span></Notice>;
  }
  if (!q.data) return <Loading label="Loading the trust request" rows={4} />;
  const r = q.data, c = r.currency, canWrite = me.keys.includes(REQUEST_KEY), name = summary.data?.party?.name ?? "the client", home = partyPath(r);
  const cancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending.current) return;
    if (!reason.trim()) { setReasonErr("Say why the request is cancelled."); return; }
    sending.current = true; setBusy(true); setFailed(null);
    try {
      // Break M2: money may have landed since the page was read (the route itself cancels a paid request: a question for the
      // tech lead). The request is read again first; once anything is paid on it, it is not cancelled from here.
      const now = RequestView.parse(await staffApi(`/front-office/money/trust/requests/${r.id}`));
      if (!mayCancel(now)) { setFailed(now.status === "Cancelled" ? `${now.number ?? "This request"} is already cancelled. Nothing was changed.` : `${money(now.paidMinor, now.currency)} has been paid on ${now.number ?? "this request"}, so it is not cancelled. Nothing was changed.`); return; }
      await staffApi(`/front-office/money/trust/requests/${r.id}/cancel`, { method: "POST", json: { reason: reason.trim() } });
      setCancelling(false); setSaid(`${r.number ?? "The request"} is cancelled. It takes no money now.`); requestAnimationFrame(() => saidBox.current?.focus());   // break m3
    } catch (x) { setFailed(x instanceof StaffApiError ? x.message : "Not saved. Please try again."); }
    finally { sending.current = false; setBusy(false); await qc.invalidateQueries({ queryKey: ["fo", "money"] }); }
  };
  return (
    <div className="flex flex-col gap-6">
      <MoneyMenuSmall keys={me.keys} />
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold"><span data-request-number>{r.number ?? `${r.retainerVersionId ? "Deposit request" : "Trust request"} (not sent)`}</span><Pill tone={r.status === "Paid" ? "ok" : r.status === "Cancelled" ? "neutral" : "warn"}><span data-request-status>{statusWords(r.status)}</span></Pill></h1>
          <p className="mt-1 text-base"><strong className="tabular-nums" data-figure>{money(r.amountMinor, c)}</strong> requested from {home ? <Link to={home} className="text-text-link underline underline-offset-2" data-request-party>{name}</Link> : "the client"}</p>
        </div>
        {canWrite ? (
          <div className="flex flex-wrap gap-2">
            {takesMoney(r) && yes ? <Button ref={depOpener} className="max-sm:h-11" onClick={() => setDepositing(true)} data-action="RECORD_DEPOSIT">Record trust deposit…</Button> : null}
            {r.status === "Prepared" ? <PreparedActions r={r} name={name} onDone={answer.onDone} /> : null}
            {mayCancel(r) && r.status !== "Prepared" ? <Button ref={cancelOpener} variant="outline" className="max-sm:h-11" onClick={() => { setReason(""); setReasonErr(null); setFailed(null); setCancelling(true); }} data-action="CANCEL_REQUEST">Cancel request…</Button> : null}
          </div>
        ) : null}
      </header>
      {answer.line}
      {said ? <div ref={saidBox} tabIndex={-1} className="outline-none"><Notice tone="ok" title="Saved"><span data-request-said>{said}</span></Notice></div> : null}
      <section aria-labelledby="req-facts-h" className="flex flex-col gap-3">
        <h2 id="req-facts-h" className="text-lg font-semibold">Request</h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
          <Fact k="Amount" v={money(r.amountMinor, c)} data="amount" />
          {r.estimatedTaxMinor != null ? <Fact k="Estimated tax" v={money(r.estimatedTaxMinor, c)} data="tax" /> : null}
          {r.totalMinor != null ? <Fact k="Total due" v={money(r.totalMinor, c)} data="total" /> : null}
          <Fact k="Paid into trust" v={money(r.paidMinor, c)} data="paid" />
          <Fact k="Status" v={statusWords(r.status)} data="status" />
          <Fact k="What it is for" v={r.purpose} data="purpose" />
          {r.extraNote ? <Fact k="Note" v={r.extraNote} data="extra" /> : null}
        </dl>
        {r.status === "Waiting" ? <p className="text-sm text-text-muted" data-request-waiting>Not sent: add your trust payment details in the payment settings, then cancel this request and make it again.</p> : null}
      </section>
      <RecordDepositPanel open={depositing} onOpenChange={setDepositing} returnFocus={() => depOpener.current}
        party={{ personId: r.personId, companyId: r.companyId, name }} request={{ id: r.id, number: r.number, currency: r.currency, caseId: r.caseId, openMinor: Math.max(0, r.amountMinor - r.paidMinor) }} />
      <Dialog open={cancelling} onOpenChange={setCancelling} guard title={`Cancel ${r.number ?? "this trust request"}`} returnFocus={() => cancelOpener.current ?? saidBox.current}
        description="A cancelled request keeps its number and takes no money. The client is not emailed."
        footer={<><Button variant="outline" onClick={() => setCancelling(false)}>Keep it</Button><Button type="submit" form="cancel-request" variant="destructive" busy={busy} disabled={busy} data-cancel-submit>Cancel request</Button></>}>
        <form id="cancel-request" onSubmit={cancel} className="flex flex-col gap-4" noValidate>
          <Field label="Reason" error={reasonErr}><Input value={reason} maxLength={200} onChange={(e) => { setReason(e.target.value); setReasonErr(null); }} data-cancel-reason /></Field>
          {failed ? <p role="alert" className="text-sm text-text-danger" data-cancel-error>{failed}</p> : null}
        </form>
      </Dialog>
    </div>
  );
}

export function TrustRequestPage() {
  return <PlatformFrame area={MONEY_AREA} crumbs={[{ label: "Trust request" }]}><Body /></PlatformFrame>;
}
