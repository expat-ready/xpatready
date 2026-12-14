// FO-7s3b part 1 (R1.58; concept screens/fo-7s-money/concept-trust.md (e); AG-6-60 r1-4, r6-8, AG-6-25 to -27, AG-6-59 r5-6;
// BR-1, BR-3, BR-4; P-634 (1), P-694): a client's Money view at /money/parties/:kind/:id (Lead B, rev 16.36). FO-7r's summary,
// one column per currency and never a total across them; then, only while trust shows, "Trust held" per currency (AG-6-60 r6)
// and FO-7t's ledger, newest first with the server's running balance: Date, Entry, Reference, Payer, Amount, Balance; a
// withdrawal names its invoice (a link waits on the invoice's id in the ledger's answer: contract gap); a balance below zero (only after a reversal) is red with "Trust shortfall after a reversal".
// Out of the caller's view, another firm's or unknown: one plain "not found", never "CAD 0 held" (C5). Not here yet: Pay from
// trust (on the invoice, FO-7s3b part 1b); Refund to client is part 1c (refund-to-client.tsx), Send statement (FO-7s5), the case's own view /money/cases/:id (part 1b).
// FO-7tm: "Move to a case" (move-to-case.tsx) under each currency's ledger heading while money is held before a case.
// FO-7s3r part 2 (R1.60 j_60 W4): "Trust requests" under Trust, before the ledgers: FO-7s3r part 1's list, newest first, with
// Send, Edit amount and Don't send on a Prepared one for a holder of agent/payment:record (others read the row).
import * as React from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { Button, Notice, Table } from "@/components/ui/controls";
import { SendStatement } from "../statements/send-statement";   // FO-7s5
import { Loading } from "@/modules/front-office/sales/loading";
import { PlatformFrame, usePlatformStaff } from "@/modules/platform/frame";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";
import { MONEY_AREA, MoneyMenuSmall } from "../area";
import { money } from "../invoices/contract";
import { entryWords, heldWords, kindWord, LedgerPage, SHORTFALL_LABEL, shortfallWords, Summary, type Figures } from "./contract";
import { MOVE_KEY, MoveToCase } from "./move-to-case";
import { REFUND_KEY, RefundToClient } from "./refund-to-client";   // FO-7s3b part 1c
import { TrustMoneyIn } from "./requests/actions";
import { REQUEST_KEY, requestListPath, requestPath, RequestList, statusWords } from "./requests/contract";   // FO-7s3r part 2
import { PreparedActions, useActionAnswer } from "./requests/prepared-actions";

const NOT_TRACKED = "Not tracked yet";
/** A negative trust figure is never bare (BR-3, DW7): red, with its label. */
const Short = ({ minor, currency }: { minor: number; currency: string }) => <><span className="font-semibold tabular-nums text-text-danger" data-balance>{money(minor, currency)}</span><span className="block text-xs text-text-danger">{SHORTFALL_LABEL}</span></>;
const ROWS: { label: string; of: (f: Figures) => React.ReactNode; trust?: boolean }[] = [
  { label: "Billed", of: (f) => money(f.billedMinor, f.currency) }, { label: "Paid", of: (f) => money(f.paidMinor, f.currency) },
  { label: "Paid from trust", of: (f) => money(f.paidFromTrustMinor, f.currency), trust: true }, { label: "Credited", of: (f) => money(f.creditedMinor, f.currency) },
  { label: "Written off", of: (f) => money(f.writtenOffMinor, f.currency) }, { label: "Refunded", of: (f) => money(f.refundedMinor, f.currency) },
  { label: "Owed", of: (f) => money(f.owedMinor, f.currency) }, { label: "Oldest overdue", of: (f) => (f.oldestOverdueDays === null ? "—" : `${f.oldestOverdueDays} days`) },
  { label: "Trust held", of: (f) => (f.trustMinor === null ? "—" : f.trustMinor < 0 ? <Short minor={f.trustMinor} currency={f.currency} /> : money(f.trustMinor, f.currency)), trust: true },
  { label: "Credit", of: (f) => money(f.creditMinor, f.currency) }, { label: "Unbilled", of: () => NOT_TRACKED },
];
const at = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** One ledger per currency (BR-4; concept (e) "Trust ledger — … (CAD)"): FO-7t's order (seq) is per party and currency, so
 *  newest first holds only within one currency (break M2). */
function Ledger({ param, id, currency, cases }: { param: string; id: string; currency: string; cases: Map<string, string | null> }) {
  const token = useStaffToken(), firstNew = React.useRef<number | null>(null);
  const q = useInfiniteQuery({
    queryKey: ["fo", "money", "trust", "ledger", token, param, id, currency], enabled: !!token, retry: false, initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => LedgerPage.parse(await staffApi(`/front-office/money/trust/ledger?${new URLSearchParams({ [param]: id, currency, ...(pageParam ? { after: pageParam } : {}) })}`)),
    getNextPageParam: (last) => last.next,
  });
  const failed = q.isError ? <Notice tone="danger" title={q.data ? "Could not load more entries" : "Could not load the trust ledger"}><span data-ledger-error>{q.error instanceof StaffApiError ? q.error.message : "Please try again."}</span></Notice> : null;
  if (!q.data) return failed ?? <Loading label="Loading the trust ledger" rows={3} />;
  const rows = q.data.pages.flatMap((p) => p.items);
  if (!rows.length) return <p data-ledger-empty className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-text-muted">No {currency} trust entries for this client yet.</p>;
  return (
    <>
      <Table label={`Trust ledger in ${currency}`} head={["Date", "Entry", "Reference", "Payer", "Amount", "Balance"]} headClass={[undefined, undefined, "hidden md:table-cell", "hidden lg:table-cell", undefined, undefined]}>
        {rows.map((e, i) => {
          const short = e.balanceAfterMinor < 0, where = e.caseId ? cases.get(e.caseId) ?? "A case" : "Before a case";
          return (
            <tr key={e.id} data-ledger-row={e.kind} data-short={short || undefined} tabIndex={i === firstNew.current ? -1 : undefined}
              ref={i === firstNew.current ? (el) => { if (el) { el.focus(); firstNew.current = null; } } : undefined}>
              <td className="whitespace-nowrap">{at(e.at)}</td>
              <td>{entryWords(e)}
                <span className="block text-xs text-text-muted">{where}</span></td>
              <td className="hidden md:table-cell [overflow-wrap:anywhere]">{e.reference ?? "—"}</td>
              <td className="hidden lg:table-cell [overflow-wrap:anywhere]">{e.payer ?? "—"}</td>
              <td className="whitespace-nowrap tabular-nums" data-figure>{e.amountMinor < 0 ? `${money(-e.amountMinor, e.currency)} out` : money(e.amountMinor, e.currency)}</td>
              <td className="whitespace-nowrap">{short ? <Short minor={e.balanceAfterMinor} currency={e.currency} /> : <span className="tabular-nums" data-balance>{money(e.balanceAfterMinor, e.currency)}</span>}</td>
            </tr>
          );
        })}
      </Table>
      {failed}
      {q.hasNextPage ? <div><Button variant="outline" busy={q.isFetchingNextPage} onClick={() => { firstNew.current = rows.length; void q.fetchNextPage(); }} data-show-more>Show more</Button></div> : null}
    </>
  );
}

/** QA-846: true from Tailwind's md (48rem, at any default font size, as find-box.tsx reads it), following resizes. */
const WIDE = "(min-width: 48rem)";
function useWide() {
  const [wide, set] = React.useState(() => typeof window === "undefined" || window.matchMedia(WIDE).matches);
  React.useEffect(() => { const m = window.matchMedia(WIDE), on = () => set(m.matches); on(); m.addEventListener("change", on); return () => m.removeEventListener("change", on); }, []);
  return wide;
}

/** FO-7s3r part 2: the client's trust requests (`GET …/trust/requests?party=`, newest first, 50 a page). A deposit request
 *  is the one prepared from a signed retainer (it names its retainer version); its words and figures are the server's. */
function TrustRequests({ party, name }: { party: { kind: "person" | "company"; id: string }; name: string }) {
  const token = useStaffToken(), me = usePlatformStaff(), acts = me.keys.includes(REQUEST_KEY), wide = useWide();
  const q = useInfiniteQuery({
    queryKey: ["fo", "money", "trust", "requests", token, party.kind, party.id], enabled: !!token, retry: false, initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => RequestList.parse(await staffApi(requestListPath(party, pageParam))), getNextPageParam: (last) => last.next,
  });
  const failed = q.isError ? <Notice tone="danger" title={q.data ? "Could not load more requests" : "Could not load the trust requests"}><span data-requests-error>{q.error instanceof StaffApiError ? q.error.message : "Please try again."}</span></Notice> : null;
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [], answer = useActionAnswer(q.dataUpdatedAt);
  return (
    <div className="flex flex-col gap-3" data-trust-requests>
      <h3 className="text-base font-semibold">Trust requests</h3>
      {answer.line}
      {!q.data ? failed ?? <Loading label="Loading the trust requests" rows={2} /> : !rows.length ? <p data-requests-empty className="text-sm text-text-muted">No trust requests for this client yet.</p> : (
        <Table label="Trust requests" head={["Request", "Status", "Amount", "Estimated tax", "Total due", "Paid", ...(acts ? ["Actions"] : [])]} headClass={[undefined, undefined, "hidden md:table-cell", "hidden md:table-cell", undefined, "hidden lg:table-cell", "hidden md:table-cell"]}>
          {rows.map((r) => {
            const kind = r.retainerVersionId ? "Deposit request" : "Trust request";
            return (
              <tr key={r.id} data-request-row={r.status}>
                <td><Link to={requestPath(r.id)} className="text-text-link underline underline-offset-2" data-request-link>{r.number ? `${r.number} · ${kind}` : `${kind} (not sent)`}</Link>
                  <span className="block text-xs text-text-muted [overflow-wrap:anywhere]">{r.purpose} · {at(r.createdAt)}</span>
                  {/* QA-846: below 768 px the actions sit under the request, in view, not in a column past the table's edge (one copy
                      only, so its open dialog or refusal is never split between two). */}
                  {acts && !wide && r.status === "Prepared" ? <div className="mt-2" data-request-actions-narrow><PreparedActions r={r} name={name} compact onDone={answer.onDone} /></div> : null}</td>
                <td data-request-status>{statusWords(r.status)}</td>
                <td className="hidden whitespace-nowrap tabular-nums md:table-cell">{money(r.amountMinor, r.currency)}</td>
                <td className="hidden whitespace-nowrap tabular-nums md:table-cell">{r.estimatedTaxMinor === null ? "—" : money(r.estimatedTaxMinor, r.currency)}</td>
                <td className="whitespace-nowrap font-medium tabular-nums" data-request-total>{money(r.totalMinor, r.currency)}{r.estimatedTaxMinor ? <span className="block text-xs font-normal text-text-muted">incl. estimated tax</span> : null}</td>
                <td className="hidden whitespace-nowrap tabular-nums lg:table-cell">{money(r.paidMinor, r.currency)}</td>
                {acts ? <td className="hidden md:table-cell">{wide && r.status === "Prepared" ? <PreparedActions r={r} name={name} compact onDone={answer.onDone} /> : null}</td> : null}
              </tr>
            );
          })}
        </Table>
      )}
      {q.data ? failed : null}
      {q.hasNextPage ? <div><Button variant="outline" busy={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} data-requests-more>Show more</Button></div> : null}
    </div>
  );
}

function Body() {
  const { kind = "", id = "" } = useParams(), token = useStaffToken(), me = usePlatformStaff(), param = kindWord(kind);
  const q = useQuery({ queryKey: ["fo", "money", "summary", token, kind, id], enabled: !!token && !!param, retry: false,
    queryFn: async () => Summary.parse(await staffApi(`/front-office/money/parties/${encodeURIComponent(kind)}/${encodeURIComponent(id)}/summary`)) });
  const missing = <Notice tone="info" title="Client not found"><span data-party-missing>There is no client at this address, or it is not one you can see. <Link to="/money/invoices" className="text-text-link underline">Back to invoices</Link></span></Notice>;
  if (!param) return missing;
  if (q.isError) {
    const e = q.error instanceof StaffApiError ? q.error : null;
    return e?.status === 404 ? missing : <Notice tone="danger" title="Could not load this client's money"><span data-party-error>{e?.message ?? "Please reload the page."}</span></Notice>;
  }
  if (!q.data) return <Loading label="Loading this client's money" rows={4} />;
  const s = q.data, cols = s.totals, rows = ROWS.filter((r) => s.trustShows || !r.trust), cases = new Map(s.cases.filter((c) => c.caseId).map((c) => [c.caseId!, c.caseLabel]));
  const held = s.trustShows ? cols.filter((f) => (f.trustMinor ?? 0) >= 0).map((f) => heldWords(s.cases, f.currency, money, f.trustMinor ?? 0)).filter((x): x is string => !!x) : [];
  const short = s.trustShows ? cols.filter((f) => (f.trustMinor ?? 0) < 0) : [];
  // break M1: a case (or the money before a case) below zero is shown on its own, red and labelled, even when the client's
  // total in that currency is above zero; it is never counted as holding money.
  /** FO-7tm: what can move to a case in a currency: held before a case, never more than held in all (the server's rule too). */
  const movable = (f: Figures) => Math.min(s.cases.find((c) => !c.caseId && c.currency === f.currency)?.trustMinor ?? 0, f.trustMinor ?? 0);
  const shortCases = s.trustShows ? s.cases.filter((c) => (c.trustMinor ?? 0) < 0 && !short.some((f) => f.currency === c.currency)) : [];
  return (
    <div className="flex flex-col gap-8" data-party-money>
      <header className="flex flex-col gap-2"><MoneyMenuSmall keys={me.keys} /><h1 className="text-2xl font-semibold [overflow-wrap:anywhere]">{s.party.name ?? "Client"} — Money</h1>
        <SendStatement kind={kind} id={id} name={s.party.name} keys={me.keys} />
        <p className="text-sm text-text-muted">Each currency is shown on its own and never added to another.</p></header>
      <section aria-labelledby="summary" className="flex flex-col gap-3">
        <h2 id="summary" className="text-lg font-semibold">Summary</h2>
        {!cols.length ? <p data-summary-empty className="text-sm text-text-muted">No issued invoices{s.trustShows ? " or trust money" : ""} for this client yet.</p> : (
          <Table label="Money summary" head={["", ...cols.map((f) => f.currency)]}>
            {rows.map((r) => <tr key={r.label} data-summary-row={r.label}><th scope="row" className="border-b border-border px-3 py-2 text-left align-top font-medium">{r.label}</th>{cols.map((f) => <td key={f.currency} className="whitespace-nowrap tabular-nums">{r.of(f)}</td>)}</tr>)}
          </Table>
        )}
      </section>
      {s.trustShows ? (
        <section aria-labelledby="trust" className="flex flex-col gap-3" data-trust-section>
          <h2 id="trust" className="text-lg font-semibold">Trust</h2>
          {/* FO-7s3a part 3: New trust request and Record trust deposit, while the firm takes new trust money (answer Yes) */}
          <TrustMoneyIn personId={param === "personId" ? id : null} companyId={param === "companyId" ? id : null} name={s.party.name ?? "Client"} />
          {held.length ? <ul className="flex flex-col gap-1 text-sm" data-trust-held>{held.map((h) => <li key={h}>{h}</li>)}</ul> : null}
          {short.map((f) => (
            <Notice key={f.currency} tone="danger" title={SHORTFALL_LABEL}>
              <span data-trust-short><span className="font-semibold tabular-nums text-text-danger">{money(f.trustMinor ?? 0, f.currency)}</span>. {shortfallWords(f.trustMinor ?? 0, f.currency, money)} Unconfirmed: no counsel.</span>
            </Notice>
          ))}
          {shortCases.length ? (
            <Notice tone="danger" title={SHORTFALL_LABEL}>
              <ul data-trust-short-cases className="flex flex-col gap-1">{shortCases.map((c) => (
                <li key={`${c.caseId}-${c.currency}`}>{c.caseId ? c.caseLabel ?? "A case" : "Before a case"}: <span className="font-semibold tabular-nums text-text-danger">{money(c.trustMinor ?? 0, c.currency)}</span> <span className="text-xs text-text-danger">({SHORTFALL_LABEL})</span>. {shortfallWords(c.trustMinor ?? 0, c.currency, money)} Unconfirmed: no counsel.</li>
              ))}</ul>
            </Notice>
          ) : null}
          <TrustRequests party={{ kind: param === "personId" ? "person" : "company", id }} name={s.party.name ?? "the client"} />
          {!cols.length ? <p data-ledger-empty className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-text-muted">No trust entries for this client yet.</p> : null}
          {cols.map((f) => (
            <div key={f.currency} className="flex flex-col gap-3">
              <h3 className="text-base font-semibold">Trust ledger — {f.currency}</h3>
              {/* FO-7tm: money before a case can move to one of the client's cases (never more than held before a case or in all) */}
              {param === "personId" && me.keys.includes(MOVE_KEY) && movable(f) > 0 ? <MoveToCase personId={id} currency={f.currency} availableMinor={movable(f)} /> : null}
              {/* FO-7s3b part 1c: the second way out of trust (P-603), from what this client holds on a case or before one */}
              {me.keys.includes(REFUND_KEY) && (f.trustMinor ?? 0) > 0 ? <RefundToClient party={param === "personId" ? { personId: id } : { companyId: id }} name={s.party.name ?? "Client"} currency={f.currency} today={s.today}
                places={s.cases.filter((c) => c.currency === f.currency).map((c) => ({ caseId: c.caseId, caseLabel: c.caseLabel, heldMinor: c.trustMinor ?? 0 }))} /> : null}
              <Ledger param={param} id={id} currency={f.currency} cases={cases} />
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}

export function PartyMoneyPage() {
  return <PlatformFrame area={MONEY_AREA} crumbs={[{ label: "Client" }]}><Body /></PlatformFrame>;
}
