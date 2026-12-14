// FO-7m (R1.58; concept screens/fo-7s-money/concept-trust.md (h); AG-6-74; P-567 (3), P-634 (1)): Money → Monthly check.
// One tab per currency. Two inputs, the bank's trust balance and the statement date; In transit under "Advanced" (default 0).
// The parts in AG-6-74's order with each figure's source in words (the server's, at that date), expected and the difference;
// the note field shows only when the difference is not zero, and Save waits for it. Nothing else is blocked (AG-6 Rule 7).
// Below: the clients below zero now (FO-7v's read; their negative balance is already inside Case balances) and the history
// of saved checks, newest statement date first, with its CSV. While trust does not show every read is 404 and the page says
// only "not available", no trust word (BR-1).
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button, Field, Input, Notice, Table, Textarea } from "@/components/ui/controls";
import { FoldOut } from "@/components/fold-out";
import { problemOf } from "@/modules/front-office/sales/contract";
import { Loading } from "@/modules/front-office/sales/loading";
import { PlatformFrame, usePlatformStaff } from "@/modules/platform/frame";
import { endSession, setStaffToken, staffApi, StaffApiError, staffToken, useStaffToken } from "@/modules/platform/session";
import { MONEY_AREA, MoneyMenuSmall } from "../area";
import { day, money } from "../invoices/contract";
import { partyPath, SHORTFALL_LABEL } from "../trust/contract";
import { useShortfall } from "../trust/state";
import { API, Check, CURRENCIES, dayBefore, figures, History, lastMonthEnd, MONTHLY_CHECK_KEY, NOTE_NEEDED, PART_ROWS, Parts, signedCentsOf, type Currency } from "./contract";
import { NoAccess } from "@/components/ui/no-access";
import { FeatureOff } from "@/components/ui/feature-off";

/** The CSV needs the bearer token, so it is fetched and saved, not linked (as Money → Exports). */
async function downloadCsv(currency: Currency) {
  const token = staffToken();
  const res = await fetch(`/api${API}/history.csv?currency=${currency}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
  if (!res.ok) {
    const t = await res.text(); let d: unknown = t; try { d = JSON.parse(t); } catch { /* text */ }
    if (res.status === 401 && staffToken() === token) { if (token) endSession("NOT_SIGNED_IN"); else setStaffToken(null); }
    throw new StaffApiError(res.status, problemOf(d, res.status));
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "monthly-trust-checks.csv";
  const href = URL.createObjectURL(await res.blob()), a = document.createElement("a");
  a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}

/** `today` is the firm's, in its zone, as the server gives it (LR-138, Lead 15 round 3), never the browser's. */
function CheckForm({ currency, today, onSaved }: { currency: Currency; today: string; onSaved: (c: Check) => void }) {
  const token = useStaffToken(), latest = dayBefore(today);
  const [date, setDate] = React.useState(() => lastMonthEnd(today)), [bank, setBank] = React.useState(""), [transit, setTransit] = React.useState("0.00"), [note, setNote] = React.useState("");
  const [tried, setTried] = React.useState(false), [problem, setProblem] = React.useState<string | null>(null), [noteError, setNoteError] = React.useState<string | null>(null);
  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= latest;
  const parts = useQuery({ queryKey: ["fo", "money", "monthly-check", "parts", token, currency, date], enabled: !!token && dateOk, retry: false,
    queryFn: async () => Parts.parse(await staffApi(`${API}/parts?${new URLSearchParams({ currency, statementDate: date })}`)) });
  const bankP = signedCentsOf(bank), transitP = signedCentsOf(transit, false);
  const bankMinor = "cents" in bankP ? bankP.cents : null, transitMinor = "cents" in transitP ? transitP.cents : null;
  const f = parts.data && bankMinor !== null && transitMinor !== null ? figures(parts.data, bankMinor, transitMinor) : null;
  // A note only while the figures shown differ (round 3, break m-a): after a refusal the parts reload, so a real difference
  // shows the field again; a figure corrected to zero closes it, and an earlier typed note is never sent.
  const needsNote = !!f && f.differenceMinor !== 0;
  const save = useMutation({
    mutationFn: async () => Check.parse(await staffApi(API, { method: "POST", json: { currency, statementDate: date, bankBalanceMinor: bankMinor, inTransitMinor: transitMinor, ...(needsNote && note.trim() ? { note: note.trim() } : {}) } })),
    onSuccess: (c) => { setProblem(null); setNoteError(null); setTried(false); setBank(""); setNote(""); onSaved(c); },
    onError: (e) => {
      const err = e instanceof StaffApiError ? e : null;
      // The figures may have changed since they were shown (a move or deposit recorded meanwhile; break M2): reload them, and
      // say why in the notice too, so a refusal is never silent.
      if (err?.problem.code === "NOTE_NEEDED") { setNoteError(err.field("note")); void parts.refetch(); }
      setProblem(err?.message ?? "Could not save the check. Please try again.");
    },
  });
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault(); setTried(true); setProblem(null);
    if (bankMinor === null || transitMinor === null || !dateOk || !parts.data) return;
    if (needsNote && !note.trim()) { setNoteError(NOTE_NEEDED); return; }
    save.mutate();
  };
  const dateWords = dateOk ? day(date) : "the statement date";
  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate data-monthly-form={currency}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`Bank's trust balance (${currency})`} hint="As the bank statement shows it, for example 1,250.00. Below zero: start with a minus sign." error={tried && "error" in bankP ? bankP.error : null}>
          <Input inputMode="decimal" autoComplete="off" value={bank} onChange={(e) => setBank(e.target.value)} data-monthly-bank />
        </Field>
        <Field label="Statement date" hint="The last day the bank statement covers." error={!dateOk ? "Choose a day before today: the check counts a day that has ended." : null}>
          <Input type="date" value={date} max={latest} onChange={(e) => setDate(e.target.value)} data-monthly-date />
        </Field>
      </div>
      <FoldOut className="rounded-lg border border-border px-3 py-2" data-monthly-advanced summaryClassName="text-sm font-medium" summary="Advanced">
        <Field label={`In transit (${currency})`} hint="Money paid into trust that has not reached the bank yet. Usually 0.00." error={tried && "error" in transitP ? transitP.error : null} className="mt-3 max-w-xs">
          <Input inputMode="decimal" autoComplete="off" value={transit} onChange={(e) => setTransit(e.target.value)} data-monthly-transit />
        </Field>
      </FoldOut>
      {!dateOk ? null : parts.isError ? <Notice tone="danger" title="Could not load the figures"><span data-monthly-parts-error>{parts.error instanceof StaffApiError ? parts.error.message : "Please reload the page."}</span></Notice>
        : !parts.data ? <Loading label="Loading the figures" rows={4} /> : (
          <Table label={`What the bank should show on ${dateWords}`} head={["Part", "Amount", "Where it comes from"]} headClass={[undefined, undefined, "hidden md:table-cell"]}>
            {PART_ROWS.map((r) => (
              <tr key={r.key} data-monthly-part={r.key}>
                <td className="font-medium">{r.sign === "−" ? "− " : ""}{r.label}</td>
                <td className="whitespace-nowrap tabular-nums" data-monthly-figure>{money(parts.data[r.key], currency)}</td>
                <td className="hidden text-sm text-text-muted md:table-cell">{r.source(dateWords)}</td>
              </tr>
            ))}
            <tr data-monthly-part="inTransitMinor">
              <td className="font-medium">− In transit</td>
              <td className="whitespace-nowrap tabular-nums">{transitMinor === null ? "—" : money(transitMinor, currency)}</td>
              <td className="hidden text-sm text-text-muted md:table-cell">Typed by you</td>
            </tr>
            <tr className="border-t-2 border-border">
              <td className="font-semibold">Expected bank balance</td>
              <td className="whitespace-nowrap font-semibold tabular-nums" data-monthly-expected>{f ? money(f.expectedMinor, currency) : "—"}</td>
              <td className="hidden text-sm text-text-muted md:table-cell">Case balances + waiting − fees − in transit</td>
            </tr>
            <tr>
              <td className="font-semibold">Difference</td>
              <td className={`whitespace-nowrap font-semibold tabular-nums ${needsNote ? "text-text-danger" : ""}`} data-monthly-difference>{f ? money(f.differenceMinor, currency) : "Type the bank's figure"}</td>
              <td className="hidden text-sm text-text-muted md:table-cell">The bank's figure − expected</td>
            </tr>
          </Table>
        )}
      {needsNote ? (
        <Field label="Note about the difference" hint="For example: Bank fee not yet recorded. Saving never blocks anything else." error={noteError}>
          <Textarea rows={2} maxLength={500} value={note} onChange={(e) => { setNote(e.target.value); setNoteError(null); }} data-monthly-note />
        </Field>
      ) : null}
      {problem ? <Notice tone="danger" title="Not saved"><span data-monthly-problem>{problem}</span></Notice> : null}
      <div><Button type="submit" busy={save.isPending} disabled={!parts.data} data-monthly-save>Save</Button></div>
    </form>
  );
}

function HistoryTable({ currency }: { currency: Currency }) {
  const token = useStaffToken(), [problem, setProblem] = React.useState<string | null>(null);
  const q = useQuery({ queryKey: ["fo", "money", "monthly-check", "history", token, currency], enabled: !!token, retry: false,
    queryFn: async () => History.parse(await staffApi(`${API}/history?${new URLSearchParams({ currency, pageSize: "50" })}`)) });
  return (
    <section aria-labelledby={`history-${currency}`} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`history-${currency}`} className="text-lg font-semibold">Saved checks ({currency})</h2>
        {q.data?.items.length ? <Button variant="outline" size="sm" type="button" onClick={() => { setProblem(null); downloadCsv(currency).catch((e) => setProblem(e instanceof StaffApiError ? e.message : "Could not download the file.")); }} data-monthly-csv>Download CSV</Button> : null}
      </div>
      {problem ? <p className="text-sm text-text-danger">{problem}</p> : null}
      {q.isError ? <p className="text-sm text-text-danger">{q.error instanceof StaffApiError ? q.error.message : "Could not load the saved checks."}</p>
        : !q.data ? <Loading label="Loading saved checks" rows={2} />
          : !q.data.items.length ? <p data-monthly-history-empty className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-text-muted">No check saved in {currency} yet.</p> : (
            <Table label={`Saved checks (${currency})`} head={["Statement date", "Bank", "Expected", "Difference", "Note", "Saved by"]} headClass={[undefined, undefined, "hidden sm:table-cell", undefined, "hidden md:table-cell", "hidden lg:table-cell"]}>
              {q.data.items.map((c) => (
                <tr key={c.id} data-monthly-history-row={c.statementDate}>
                  <td><span className="whitespace-nowrap">{day(c.statementDate)}</span>
                    {/* QA-872: what the hidden columns hold, under the date below their widths (Note below 768 px, Saved by below 1024 px). */}
                    <span className="block max-w-56 text-xs text-text-muted [overflow-wrap:anywhere] md:hidden" data-monthly-note-narrow>Note: {c.note ?? "—"}</span>
                    <span className="block text-xs text-text-muted [overflow-wrap:anywhere] lg:hidden" data-monthly-saved-by-narrow>Saved by {c.savedByName ?? "a staff member"}, {new Date(c.savedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span></td>
                  <td className="whitespace-nowrap tabular-nums">{money(c.bankBalanceMinor, c.currency)}</td>
                  <td className="hidden whitespace-nowrap tabular-nums sm:table-cell">{money(c.expectedMinor, c.currency)}</td>
                  <td className={`whitespace-nowrap tabular-nums ${c.differenceMinor ? "font-semibold text-text-danger" : ""}`} data-monthly-history-difference>{money(c.differenceMinor, c.currency)}</td>
                  <td className="hidden text-sm [overflow-wrap:anywhere] md:table-cell">{c.note ?? "—"}</td>
                  <td className="hidden text-sm text-text-muted lg:table-cell" data-monthly-saved-by>{c.savedByName ?? "A staff member"}<span className="block whitespace-nowrap">{new Date(c.savedAt).toLocaleDateString("en-CA", { day: "numeric", month: "short", year: "numeric" })}</span></td>
                </tr>
              ))}
            </Table>
          )}
    </section>
  );
}

function Shortfalls() {
  const q = useShortfall(), rows = q.data?.items ?? [];
  if (!rows.length) return null;
  return (
    <section aria-labelledby="monthly-shortfalls" className="flex flex-col gap-2" data-monthly-shortfalls>
      <h2 id="monthly-shortfalls" className="text-lg font-semibold">Clients below zero now</h2>
      <p className="text-sm text-text-muted">Their negative balance is already inside Case balances, so the expected bank figure stays true.</p>
      <ul className="flex flex-col gap-1">{rows.map((r) => {
        const to = partyPath(r), name = r.name ?? "Client";
        return <li key={`${r.personId ?? r.companyId}-${r.currency}`} className="text-sm text-text-danger">{to ? <Link to={to} className="underline underline-offset-2">{name}</Link> : name}: <span className="font-semibold tabular-nums">{money(r.balanceMinor, r.currency)}</span> · {SHORTFALL_LABEL}</li>;
      })}</ul>
    </section>
  );
}

function Body() {
  const me = usePlatformStaff(), allowed = me.keys.includes(MONTHLY_CHECK_KEY), qc = useQueryClient(), token = useStaffToken();
  const [cur, setCur] = React.useState<Currency>("CAD"), [saved, setSaved] = React.useState<Check | null>(null);
  // The probe: the history read answers 404 while trust does not show (AG-6-59 r4-6).
  // One probe for the page, not per currency: switching tabs never drops the page back to "Loading" (focus stays on the tab).
  const probe = useQuery({ queryKey: ["fo", "money", "monthly-check", "probe", token], enabled: !!token && allowed, retry: false,
    queryFn: async () => History.parse(await staffApi(`${API}/history?pageSize=1`)) });
  const header = <header className="flex flex-col gap-2"><MoneyMenuSmall keys={me.keys} /><h1 className="text-2xl font-semibold">{probe.data ? "Monthly check" : "Money"}</h1></header>;
  if (!allowed) return <div className="flex flex-col gap-4">{header}<NoAccess need={MONTHLY_CHECK_KEY} data-monthly-refused /></div>;
  if (probe.isError) {
    const e = probe.error instanceof StaffApiError ? probe.error : null;
    return <div className="flex flex-col gap-4">{header}{e?.status === 404
      ? <FeatureOff data-monthly-off />
      : <Notice tone="danger" title="Could not load this page"><span>{e?.message ?? "Please reload the page."}</span></Notice>}</div>;
  }
  if (!probe.data) return <div className="flex flex-col gap-4">{header}<Loading label="Loading" rows={3} /></div>;
  const onSaved = (c: Check) => { setSaved(c); void qc.invalidateQueries({ queryKey: ["fo", "money", "monthly-check", "history"] }); };
  return (
    <div className="flex flex-col gap-8" data-monthly-check>
      {header}
      <p className="-mt-6 text-sm text-text-muted">Once a month, type the bank's trust balance. ExpatReady shows what it should be, part by part, and saves the result. Each currency is checked on its own.</p>
      <div role="tablist" aria-label="Currency" className="flex gap-1" onKeyDown={(e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        const next = CURRENCIES[(CURRENCIES.indexOf(cur) + (e.key === "ArrowRight" ? 1 : CURRENCIES.length - 1)) % CURRENCIES.length];
        setCur(next); setSaved(null); document.getElementById(`monthly-tab-${next}`)?.focus();
      }}>
        {CURRENCIES.map((c) => (
          <button key={c} id={`monthly-tab-${c}`} type="button" role="tab" aria-selected={cur === c} aria-controls="monthly-panel" tabIndex={cur === c ? 0 : -1} onClick={() => { setCur(c); setSaved(null); }} data-monthly-tab={c}
            className={`min-h-9 rounded-lg px-4 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${cur === c ? "bg-primary/10 font-medium text-text-link" : "text-text hover:bg-text/5"}`}>{c}</button>
        ))}
      </div>
      <div role="tabpanel" id="monthly-panel" aria-labelledby={`monthly-tab-${cur}`} className="flex flex-col gap-8">
        {saved ? <Notice tone="ok" title="Check saved"><span data-monthly-saved>{day(saved.statementDate)}: bank {money(saved.bankBalanceMinor, saved.currency)}, expected {money(saved.expectedMinor, saved.currency)}, difference {money(saved.differenceMinor, saved.currency)}.</span></Notice> : null}
        <CheckForm key={cur} currency={cur} today={probe.data.today} onSaved={onSaved} />
        <Shortfalls />
        <HistoryTable currency={cur} />
      </div>
    </div>
  );
}

export function MonthlyCheckPage() {
  return <PlatformFrame area={MONEY_AREA} crumbs={[]}><Body /></PlatformFrame>;
}
