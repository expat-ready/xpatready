// FO-7s5 (R1.111; concept screens/fo-7s-money/concept-payments.md (j) "Send statement"; AG-6-28 rules 3, 8-10, §12-13; AG-6-41;
// FO-7r part 1-2's routes): "Send statement…" on a client's Money view, a right panel. Period Everything (the default) or from–to;
// To is the client (the Bill to), read-only, no Cc; the wording "Your statement" is fixed until the template library holds it.
// The panel previews the statement the client gets: one block per account and currency (Invoices and payments; Trust only
// while trust shows, AG-6-59 r5-6), each with the API's opening, lines, running balance and closing, never added across
// currencies; "Download PDF" is FO-7r's preview PDF of the same period. Sent by a person only: there is no schedule, repeat
// or monthly control (AG-6-28 §13). Send disables on the first click; the API's refusals show in its words beside the field.
import * as React from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Button, Field, Input, Notice, Panel, Table } from "@/components/ui/controls";
import { problemOf } from "@/modules/front-office/sales/contract";
import { endSession, setStaffToken, staffApi, StaffApiError, staffToken, useStaffToken } from "@/modules/platform/session";
import { day, money } from "../invoices/contract";
import { accountTitle, lineWords, linesOf, PAGE, periodProblem, periodQuery, SEND_KEY, Sent, sendBody, sentWords, StatementPage, WORDING, type Period } from "./contract";

const at = (iso: string) => day(iso.slice(0, 10));

/** The PDF needs the bearer token, so it is fetched and saved, not linked (as the invoice PDF). */
async function downloadPdf(base: string, q: Record<string, string>) {
  const token = staffToken(), qs = new URLSearchParams(q).toString();
  const res = await fetch(`/api${base}/statement.pdf${qs ? `?${qs}` : ""}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  if (!res.ok) {
    const t = await res.text(); let d: unknown = t; try { d = JSON.parse(t); } catch { /* text */ }
    if (res.status === 401 && staffToken() === token) { if (token) endSession("NOT_SIGNED_IN"); else setStaffToken(null); }
    throw new StaffApiError(res.status, problemOf(d, res.status));
  }
  const href = URL.createObjectURL(await res.blob()), a = document.createElement("a");
  a.href = href; a.download = "statement.pdf"; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}

function Preview({ base, period }: { base: string; period: Period }) {
  const token = useStaffToken(), q = periodQuery(period);
  const s = useInfiniteQuery({
    queryKey: ["fo", "money", "statement", token, base, q], enabled: !!token, retry: false, initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => StatementPage.parse(await staffApi(`${base}/statement?${new URLSearchParams({ ...q, pageSize: String(PAGE), ...(pageParam ? { after: pageParam } : {}) })}`)),
    getNextPageParam: (last) => last.next,
  });
  const failed = s.isError ? <Notice tone="danger" title="Could not load the statement"><span data-statement-error>{s.error instanceof StaffApiError ? s.error.message : "Please try again."}</span></Notice> : null;
  if (!s.data) return failed ?? <p className="text-sm text-text-muted" role="status">Loading the statement…</p>;
  const first = s.data.pages[0], items = s.data.pages.flatMap((p) => p.items);
  if (!first.accounts.length) return <p data-statement-empty className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-text-muted">No entries for this client in this period.</p>;
  return (
    <div className="flex flex-col gap-5" data-statement-preview data-trust-shows={first.trustShows || undefined}>
      <p className="text-xs text-text-muted">The PDF prints these accounts, then today's summary{first.trustShows ? " and the money held in trust per case" : ""}.</p>
      {first.accounts.map((a) => {
        const rows = linesOf(items, a);
        return (
          <section key={`${a.account}-${a.currency}`} aria-label={accountTitle(a)} className="flex flex-col gap-2" data-statement-account={a.account} data-currency={a.currency}>
            <h4 className="text-sm font-semibold">{accountTitle(a)}</h4>
            <p className="text-xs text-text-muted" data-opening>Opening balance: <span className="tabular-nums">{money(a.openingMinor, a.currency)}</span></p>
            {rows.length ? (
              <Table dense label={`${accountTitle(a)} lines`} head={["Date", "Entry", "Amount", "Balance"]} headClass={["hidden sm:table-cell"]}>
                {rows.map((l, i) => (
                  <tr key={`${l.at}-${i}`} data-statement-line={l.kind}>
                    {/* QA-813: below 640 px the date sits under the entry, so Balance stays in view; words wrap at spaces. */}
                    <td className="hidden whitespace-nowrap sm:table-cell">{at(l.at)}</td>
                    <td>{lineWords(l.kind)}{l.reference ? <> <span className="[overflow-wrap:anywhere]" data-statement-reference>{l.reference}</span></> : null}<span className="block text-xs text-text-muted sm:hidden" data-statement-line-date>{at(l.at)}</span></td>
                    <td className="whitespace-nowrap tabular-nums" data-figure>{money(l.amountMinor, l.currency)}</td>
                    <td className="whitespace-nowrap tabular-nums">{money(l.balanceAfterMinor, l.currency)}</td>
                  </tr>
                ))}
              </Table>
            ) : a.lines ? null : <p className="text-xs text-text-muted">No entries in this period.</p>}
            {rows.length < a.lines ? <p className="text-xs text-text-muted">{a.lines - rows.length} more {a.lines - rows.length === 1 ? "line" : "lines"} in this account below “Show more”.</p> : null}
            <p className="text-xs font-medium" data-closing>Closing balance: <span className="tabular-nums">{money(a.closingMinor, a.currency)}</span></p>
          </section>
        );
      })}
      {failed}
      {s.hasNextPage ? <div><Button variant="outline" size="sm" busy={s.isFetchingNextPage} onClick={() => void s.fetchNextPage()} data-statement-more>Show more</Button></div> : null}
    </div>
  );
}

type Props = { kind: string; id: string; name: string | null; keys: readonly string[] };

/** The button and its panel; absent without agent/invoice:issue (an action without its key is absent, never disabled). */
export function SendStatement({ kind, id, name, keys }: Props) {
  const [open, setOpen] = React.useState(false), opener = React.useRef<HTMLButtonElement>(null);
  if (!keys.includes(SEND_KEY) || (kind !== "person" && kind !== "company")) return null;
  return (
    <div>
      <Button ref={opener} variant="outline" onClick={() => setOpen(true)} data-send-statement>Send statement…</Button>
      {open ? <StatementPanel open={open} onOpenChange={setOpen} base={`/front-office/money/parties/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`} name={name ?? "this client"} returnFocus={() => opener.current} /> : null}
    </div>
  );
}

function StatementPanel({ open, onOpenChange, base, name, returnFocus }: { open: boolean; onOpenChange: (o: boolean) => void; base: string; name: string; returnFocus: () => HTMLElement | null }) {
  const [mode, setMode] = React.useState<Period["mode"]>("EVERYTHING"), [from, setFrom] = React.useState(""), [to, setTo] = React.useState("");
  const [busy, setBusy] = React.useState(false), [done, setDone] = React.useState<Sent | null>(null), [refusal, setRefusal] = React.useState<{ field: string | null; words: string } | null>(null);
  const [pdfBusy, setPdfBusy] = React.useState(false), [pdfError, setPdfError] = React.useState<string | null>(null);
  const sending = React.useRef(false), result = React.useRef<HTMLDivElement>(null);
  // fresh review N1: focus moves to the result once it is drawn (an effect after the render, never a frame guessed ahead)
  React.useEffect(() => { if (done) result.current?.focus(); }, [done]);
  const period: Period = mode === "EVERYTHING" ? { mode } : { mode, from, to };
  const local = periodProblem(period), shown = (local && (from || to) ? local : null) ?? (refusal?.field === "from" && mode === "DATES" ? { field: "from", words: refusal.words } : null);
  // review I1: the API's `to` names both the recipient (no or a bad email address) and the end date (over 5,000 lines), so a
  // `to` refusal is never put on the To date field; it shows in the banner whatever the period.
  const send = async () => {
    if (sending.current || local) return;
    sending.current = true; setBusy(true); setRefusal(null);
    try {
      const r = Sent.parse(await staffApi(`${base}/statement/send`, { method: "POST", json: sendBody(period) }));
      setDone(r);
    } catch (x) {
      const e = x instanceof StaffApiError ? x : null, field = e ? (["to", "from", "period"].find((f) => e.field(f)) ?? null) : null;
      setRefusal({ field, words: (field && e?.field(field)) || e?.message || "Please try again." });
    } finally { sending.current = false; setBusy(false); }
  };
  const pdf = async () => { setPdfBusy(true); setPdfError(null); try { await downloadPdf(base, periodQuery(period)); } catch (x) { setPdfError(x instanceof StaffApiError ? x.message : "Could not download the PDF. Please try again."); } finally { setPdfBusy(false); } };
  const words = done ? sentWords(done, name) : null;
  return (
    <Panel open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }} title="Send statement" description="Sent now by you, to the client below." returnFocus={returnFocus}
      footer={<><Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>Close</Button>
        {done && done.email !== "NOT_SENT" ? null : <Button onClick={() => void send()} busy={busy} disabled={busy || !!local} data-statement-send>Send statement</Button>}</>}>
      <div className="flex flex-col gap-5" data-statement-panel>
        {words ? <div ref={result} tabIndex={-1} className="outline-none" data-statement-sent={done!.email}><Notice tone={words.tone} title={words.title}>{words.words}</Notice></div> : null}
        <fieldset className="flex flex-col gap-2" disabled={busy || (!!done && done.email !== "NOT_SENT")}>
          <legend className="mb-1 text-xs font-medium text-text">Period</legend>
          <label className="flex items-center gap-2 text-sm"><input type="radio" name="statement-period" checked={mode === "EVERYTHING"} onChange={() => setMode("EVERYTHING")} data-period="EVERYTHING" />Everything</label>
          <label className="flex items-center gap-2 text-sm"><input type="radio" name="statement-period" checked={mode === "DATES"} onChange={() => setMode("DATES")} data-period="DATES" />Dates</label>
          {mode === "DATES" ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="From date" error={shown?.field === "from" ? shown.words : null}><Input type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setRefusal(null); }} data-period-from /></Field>
              <Field label="To date" error={shown?.field === "to" ? shown.words : null}><Input type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setRefusal(null); }} data-period-to /></Field>
            </div>
          ) : null}
        </fieldset>
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div className="min-w-0"><dt className="text-xs font-medium text-text-muted">Send to</dt><dd className="[overflow-wrap:anywhere]" data-statement-to>{name}</dd><dd className="text-xs text-text-muted">Their email address on file; no copies.</dd></div>
          <div className="min-w-0"><dt className="text-xs font-medium text-text-muted">Wording</dt><dd data-statement-wording>{WORDING}</dd><dd className="text-xs text-text-muted">Fixed for now (Sample wording).</dd></div>
        </dl>
        {refusal && !(refusal.field === "from" && mode === "DATES") ? <Notice tone="danger" title="Nothing was sent"><span className="[overflow-wrap:anywhere]" data-statement-refusal>{refusal.words}</span></Notice> : null}
        <section aria-labelledby="statement-preview-h" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="statement-preview-h" className="text-base font-semibold">Statement accounts</h3>
            <Button variant="outline" size="sm" busy={pdfBusy} disabled={pdfBusy || !!local} onClick={() => void pdf()} data-statement-pdf>Download PDF</Button>
          </div>
          {pdfError ? <Notice tone="danger" title="Could not download the PDF"><span data-statement-pdf-error>{pdfError}</span></Notice> : null}
          {local ? <p className="text-sm text-text-muted">Choose the dates to see the statement.</p> : <Preview base={base} period={period} />}
        </section>
      </div>
    </Panel>
  );
}
