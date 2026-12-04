// FO-7s3b part 2 (R1.58; concept screens/fo-7s-money/concept-trust.md "To move", board design/trust.html; AG-6-73 r3, r5,
// r6; P-603, P-634 (2)): Money → To move, /money/to-move, for a holder of agent/payment:record. The open lines between the
// firm's trust and operating bank accounts, grouped per currency with the API's total in each direction; tick lines (or
// "All in CAD"), type the bank transfer date, "I moved these" records one batch per currency and direction. The page records
// a bank transfer already made: it moves no money and is not a way out of trust (P-603: those stay Pay from trust and Refund
// to client). A refusal is the database's (409 MOVE_REFUSED), shown in its words; a line from a cheque not yet cleared asks
// "… Move anyway?" first (409 UNCLEARED, headed from its words: a cheque, or a reversal's shortfall). Each line links its
// invoice and the client's money; the list read gives ids only, so no number or name is shown (one request per view,
// STANDARDS [M]; the names wait for a list-read addition, a question on the PR). Each batch recorded here offers "Undo this batch…" (reason required) until the
// page is left: there is no read of past batches yet (concept.md gap G9). While trust does not show, the read answers 404
// and the page says only "not available", no trust word (BR-1). Every figure is the server's.
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button, Field, Input, Notice, Panel } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { Loading } from "@/modules/front-office/sales/loading";
import { PlatformFrame, usePlatformStaff } from "@/modules/platform/frame";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";
import { MONEY_AREA, MoneyMenuSmall } from "../area";
import { day, money } from "../invoices/contract";
import { partyPath, TRUST_KEY } from "../trust/contract";
import { askHeading, batchesOf, directionWord, EMPTY_WORDS, lineKey, lineWords, Recorded, TO_MOVE_API, TO_MOVE_KEY, ToMoveList, type Direction, type MoveLine } from "./contract";

/** FO-7t part 3 refuses a day after its own (UTC) today, so the latest day offered is that one (the firm's-day change is the
 *  Lead's UTC-day write-paths row); the default is the person's own day when it is not later (review I1, as record-payment's
 *  break M2: west of UTC in the evening, the UTC day is already tomorrow). */
const latestDay = () => new Date().toISOString().slice(0, 10);   // utc-day: the server's latest accepted day is the UTC date (as record-payment.tsx)
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const defaultDay = () => (ymd(new Date()) < latestDay() ? ymd(new Date()) : latestDay());
type Batch = ReturnType<typeof batchesOf>[number];
type Done = Recorded & { lines: number; undone?: true };

function UndoBatch({ batch, onUndone }: { batch: Done; onUndone: () => void }) {
  const qc = useQueryClient(), toast = useToast(), opener = React.useRef<HTMLButtonElement>(null), field = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState(false), [reason, setReason] = React.useState(""), [back, setBack] = React.useState(""), [busy, setBusy] = React.useState(false);
  const [errors, setErrors] = React.useState<{ reason?: string | null; back?: string | null }>({}), [problem, setProblem] = React.useState<string | null>(null);
  const today = latestDay(), id = `undo-${batch.batchId}`;
  const start = () => { setReason(""); setBack(""); setErrors({}); setProblem(null); setOpen(true); };
  const undo = async () => {
    const next = { reason: reason.trim() ? null : "Say why this batch is undone.", back: back && back > today ? "The date the bank sent the money back can't be in the future." : null };
    if (next.reason || next.back) { setErrors(next); setProblem(null); requestAnimationFrame(() => document.querySelector<HTMLElement>(`#${id} [aria-invalid="true"]`)?.focus()); return; }
    setBusy(true); setErrors({}); setProblem(null);
    try {
      await staffApi(`${TO_MOVE_API}/batches/${encodeURIComponent(batch.batchId)}/undo`, { method: "POST", json: { reason: reason.trim(), ...(back ? { transferDate: back } : {}) } });
      setOpen(false); onUndone();
      toast.push({ tone: "ok", text: `Batch undone: ${money(batch.totalMinor, batch.currency)} is back on the To move list.` });
    } catch (x) {
      if (x instanceof StaffApiError && x.status === 409 && /already undone/i.test(x.message)) {   // undone in another tab (break m1)
        setOpen(false); onUndone(); toast.push({ tone: "info", text: x.message });
      } else if (x instanceof StaffApiError && x.status < 500) {
        if (x.status === 422) setErrors({ reason: x.field("reason"), back: x.field("transferDate") });
        setProblem(x.message);
      } else setProblem("We could not confirm whether this batch was undone. Read the list again before you try again.");
    } finally { setBusy(false); await qc.invalidateQueries({ queryKey: ["fo", "money"] }); }
  };
  return (
    <>
      <Button ref={opener} variant="outline" size="sm" onClick={start} data-tomove-undo>Undo this batch…</Button>
      <Panel open={open} onOpenChange={setOpen} returnFocus={() => opener.current} title="Undo this batch"
        description={<span>{money(batch.totalMinor, batch.currency)}, {directionWord(batch.direction).toLowerCase()}, bank transfer {day(batch.transferDate)}. Its lines go back on the list.</span>}
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Close</Button><Button type="submit" form={id} busy={busy} data-undo-save>Undo this batch</Button></>}>
        <form id={id} className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); void undo(); }}>
          {problem ? <Notice tone="danger" title="Not undone"><span data-undo-problem>{problem}</span></Notice> : null}
          <Field label="Reason" error={errors.reason}>
            <Input ref={field} value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="For example: the bank sent the transfer back" data-undo-reason />
          </Field>
          <Field label="Date the bank sent the money back (if it did)" error={errors.back}>
            <Input type="date" value={back} max={today} onChange={(e) => setBack(e.target.value)} data-undo-date />
          </Field>
        </form>
      </Panel>
    </>
  );
}

/** `canRead`: the person holds agent/invoice:show, the key of the invoice and the client's Money page (break m4). */
function Lines({ lines, ticked, toggle, canRead }: { lines: MoveLine[]; ticked: Set<string>; toggle: (key: string, on: boolean) => void; canRead: boolean }) {
  return (
    <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-surface-raised">
      {lines.map((l) => {
        const k = lineKey(l), to = partyPath(l), box = `move-${l.sourceEntryId}-${l.direction}`;
        return (
          <li key={k} className="flex items-start gap-3 px-4 py-3" data-move-line={l.sourceEntryId} data-move-direction={l.direction}>
            <input id={box} type="checkbox" className="mt-1 size-4 shrink-0" checked={ticked.has(k)} onChange={(e) => toggle(k, e.target.checked)} />
            <div className="flex min-w-0 flex-col gap-1 text-sm">
              <label htmlFor={box} className="font-medium [overflow-wrap:anywhere]">
                {lineWords(l, money)}
              </label>
              <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-text-muted">
                <span>Since {day(ymd(new Date(l.sourceDate)))}</span>
                {canRead && l.invoiceId ? <Link to={`/money/invoices/${l.invoiceId}`} className="inline-flex min-h-6 items-center text-text-link underline underline-offset-2">Open the invoice</Link> : null}
                {canRead && to ? <Link to={to} className="inline-flex min-h-6 items-center text-text-link underline underline-offset-2">The client's money</Link> : null}
              </span>
              {l.over25Days ? <span className="text-text-danger" data-move-late>Waiting more than 25 days: move it soon.</span> : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Body() {
  const me = usePlatformStaff(), allowed = me.keys.includes(TO_MOVE_KEY), token = useStaffToken(), qc = useQueryClient();
  // read again when the person comes back to the tab (the app's default is off): a stale list is what breaks M1, M2 were about
  const q = useQuery({ queryKey: ["fo", "money", "to-move", token], enabled: !!token && allowed, retry: false, refetchOnWindowFocus: true, queryFn: async () => ToMoveList.parse(await staffApi(TO_MOVE_API)) });
  const [ticked, setTicked] = React.useState<Set<string>>(new Set()), [date, setDate] = React.useState(defaultDay);
  const [dateError, setDateError] = React.useState<string | null>(null), [tickError, setTickError] = React.useState<string | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null), [ask, setAsk] = React.useState<{ words: string; queue: Batch[] } | null>(null);
  const [done, setDone] = React.useState<Done[]>([]), [busy, setBusy] = React.useState(false), sending = React.useRef(false);
  const problemBox = React.useRef<HTMLDivElement>(null), askBox = React.useRef<HTMLDivElement>(null), resultBox = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { if (problem) problemBox.current?.focus(); }, [problem]);
  React.useEffect(() => { if (ask) askBox.current?.focus(); }, [ask]);
  // break M1: a tick lives only while its line is listed; a line that left (moved elsewhere) and came back is not ticked.
  // Adjusted while rendering when a new list arrives (React's "storing information from previous renders"), not in an effect.
  const [seen, setSeen] = React.useState(q.data);
  if (q.data !== seen) {
    setSeen(q.data);
    if (q.data) { const listed = new Set(q.data.lines.map(lineKey)); if (![...ticked].every((k) => listed.has(k))) setTicked(new Set([...ticked].filter((k) => listed.has(k)))); }
  }

  const header = <header className="flex flex-col gap-2"><MoneyMenuSmall keys={me.keys} /><h1 className="text-2xl font-semibold">{q.data ? "To move" : "Money"}</h1></header>;
  if (!allowed) return <div className="flex flex-col gap-4">{header}<Notice tone="info" title="Not available"><span data-tomove-refused>You don't have access to this page.</span></Notice></div>;
  if (q.isError && !q.data) {
    const e = q.error instanceof StaffApiError ? q.error : null;
    return <div className="flex flex-col gap-4">{header}{e?.status === 404
      ? <Notice tone="info" title="Not available"><span data-tomove-off>This page is not available for your firm.</span></Notice>
      : <Notice tone="danger" title="Could not load this page"><span data-tomove-error>{e?.message ?? "Please reload the page."}</span></Notice>}</div>;
  }
  if (!q.data) return <div className="flex flex-col gap-4">{header}<Loading label="Loading the list" rows={3} /></div>;

  const lines = q.data.lines, present = new Set(lines.map(lineKey)), mine = [...ticked].filter((t) => present.has(t));
  const currencies = [...new Set(lines.map((l) => l.currency))];
  const toggle = (k: string, on: boolean) => { setTicked((s) => { const n = new Set(s); if (on) n.add(k); else n.delete(k); return n; }); setTickError(null); setAsk(null); };
  const allIn = (cur: string, on: boolean) => { setTicked((s) => { const n = new Set(s); for (const l of lines) if (l.currency === cur) { if (on) n.add(lineKey(l)); else n.delete(lineKey(l)); } return n; }); setTickError(null); setAsk(null); };

  /** Sends the batches in turn; the first one acknowledged when the person answered "Move anyway". */
  const send = async (queue: Batch[], acknowledged = false) => {
    if (sending.current) return;
    sending.current = true; setBusy(true); setProblem(null); setAsk(null);
    const recorded: Done[] = [];
    let stopped = false;   // a refusal or a question: focus goes there, not to "Recorded" (break m6)
    try {
      for (let i = 0; i < queue.length; i++) {
        const b = queue[i];
        try {
          const r = Recorded.parse(await staffApi(`${TO_MOVE_API}/batches`, { method: "POST", json: { currency: b.currency, direction: b.direction, transferDate: date, lines: b.lines.map(({ sourceEntryId, amountMinor }) => ({ sourceEntryId, amountMinor })), ...(acknowledged && i === 0 ? { unclearedAcknowledged: true } : {}) } }));
          recorded.push({ ...r, lines: b.lines.length });
          setTicked((s) => { const n = new Set(s); for (const l of b.lines) n.delete(l.key); return n; });
        } catch (x) {
          const what = `${money(b.lines.reduce((s, l) => s + l.amountMinor, 0), b.currency)}, ${directionWord(b.direction).toLowerCase()}`;
          if (x instanceof StaffApiError && x.problem.code === "UNCLEARED") {
            // break M2: the server asks before the database's cap, so a line moved in another session gets the money question;
            // read the list first and ask only when every line of this batch is still listed at the amount ticked.
            const fresh = await q.refetch().then((r) => r.data, () => undefined);
            const now = new Map((fresh?.lines ?? []).map((l) => [lineKey(l), l.openMinor]));
            if (fresh && b.lines.some((l) => now.get(l.key) !== l.amountMinor)) {
              const changed = b.lines.filter((l) => now.get(l.key) !== l.amountMinor).map((l) => l.key);
              setTicked((t) => new Set([...t].filter((k) => !changed.includes(k))));   // the changed lines are unticked, so "tick again" is true (round-2 N3)
              stopped = true; setProblem(`Not recorded: ${what}. Some of these lines changed in another session (moved, or part moved). Read the list below and tick again. Nothing was saved.`); break;
            }
            stopped = true; setAsk({ words: x.message, queue: queue.slice(i) }); break;
          }
          stopped = true;
          if (x instanceof StaffApiError && x.status < 500) {
            if (x.status === 422 && x.field("transferDate")) setDateError(x.field("transferDate"));
            setProblem(`Not recorded: ${what}. ${x.message}`);
          } else setProblem(`We could not confirm whether ${what} was recorded. Read the list below before you try again.`);
          break;
        }
      }
    } finally {
      sending.current = false; setBusy(false);
      if (recorded.length) { setDone((d) => [...recorded, ...d]); if (!stopped) requestAnimationFrame(() => resultBox.current?.focus()); }
      await qc.invalidateQueries({ queryKey: ["fo", "money"] });
    }
  };
  /** "Move anyway": only the lines still listed and still ticked (review N1: the list may have changed while it asked). */
  const confirm = (queue: Batch[]) => {
    const left = queue.map((b) => ({ ...b, lines: b.lines.filter((l) => present.has(l.key) && ticked.has(l.key)) }));
    if (!left[0]?.lines.length) { setAsk(null); setProblem("The lines asked about are no longer on the list or no longer ticked. Nothing was saved."); return; }
    void send(left.filter((b) => b.lines.length), true);
  };
  const submit = () => {
    const chosen = lines.filter((l) => ticked.has(lineKey(l)));
    const dErr = !date ? "Enter the date the bank transfer was made." : date > latestDay() ? "A move is recorded once the bank transfer is made: the date can't be in the future." : null;
    const tErr = chosen.length ? null : "Tick at least one line you moved.";
    setDateError(dErr); setTickError(tErr); setProblem(null); setAsk(null);
    if (dErr || tErr) { requestAnimationFrame(() => document.querySelector<HTMLElement>(dErr ? "[data-tomove-date]" : "[data-move-line] input")?.focus()); return; }
    void send(batchesOf(chosen));
  };
  const totalsOf = (cur: string) => q.data!.totals.filter((t) => t.currency === cur);

  return (
    <div className="flex flex-col gap-6" data-tomove>
      {header}
      <p className="-mt-4 max-w-3xl text-sm text-text-muted">Record money you have already moved between your trust and operating bank accounts. Nothing here moves money: make the bank transfer first, then tick what you moved. Each currency is recorded on its own. Unconfirmed: no counsel.</p>
      <div ref={resultBox} tabIndex={-1} className="flex flex-col gap-2 outline-none" role="status" data-tomove-result>
        {done.map((b) => (
          <div key={b.batchId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-raised px-4 py-3 text-sm" data-tomove-recorded={b.currency}>
            <span className="[overflow-wrap:anywhere]">{b.undone ? "Undone" : "Recorded"}: {money(b.totalMinor, b.currency)}, {directionWord(b.direction).toLowerCase()}, bank transfer {day(b.transferDate)} ({b.lines} line{b.lines === 1 ? "" : "s"}).</span>
            {b.undone ? null : <UndoBatch batch={b} onUndone={() => setDone((d) => d.map((x) => (x.batchId === b.batchId ? { ...x, undone: true } : x)))} />}
          </div>
        ))}
      </div>
      {q.isError ? <Notice tone="warn" title="Could not read the list again"><span data-tomove-stale>The list below may be out of date. Reload the page before you tick more lines.</span></Notice> : null}
      {problem ? <div ref={problemBox} tabIndex={-1} className="outline-none"><Notice tone="danger" title="Not recorded"><span data-tomove-problem>{problem}</span></Notice></div> : null}
      {ask ? (
        <div ref={askBox} tabIndex={-1} className="outline-none" data-tomove-ask>
          <Notice tone="warn" title={askHeading(ask.words)}>
            <span className="flex flex-col gap-3"><span>{ask.words}</span>
              <span className="flex flex-wrap gap-2">
                <Button type="button" busy={busy} onClick={() => void confirm(ask.queue)} data-tomove-confirm>Move anyway</Button>
                <Button type="button" variant="ghost" onClick={() => setAsk(null)} data-tomove-back>Change the ticks</Button>
              </span>
            </span>
          </Notice>
        </div>
      ) : null}
      {!lines.length ? <p data-tomove-empty className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-text-muted">{EMPTY_WORDS}</p> : (
        <form className="flex flex-col gap-6" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }} data-tomove-form>
          {currencies.map((cur) => {
            const curLines = lines.filter((l) => l.currency === cur), all = curLines.every((l) => ticked.has(lineKey(l)));
            return (
              <section key={cur} aria-labelledby={`tomove-${cur}`} className="flex flex-col gap-3" data-tomove-currency={cur}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id={`tomove-${cur}`} className="text-lg font-semibold">{cur}</h2>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={all} onChange={(e) => allIn(cur, e.target.checked)} data-tomove-all={cur} />All in {cur}</label>
                </div>
                <p className="text-sm" data-tomove-totals>{totalsOf(cur).map((t, i) => <React.Fragment key={t.direction}>{i ? " · " : null}<span data-tomove-total={t.direction}>{directionWord(t.direction)}: <strong className="tabular-nums">{money(t.openMinor, t.currency)}</strong></span></React.Fragment>)}</p>
                {(["TRUST_TO_OPERATING", "OPERATING_TO_TRUST"] as Direction[]).map((d) => {
                  const these = curLines.filter((l) => l.direction === d);
                  return these.length ? <div key={d} className="flex flex-col gap-2"><h3 className="text-sm font-medium text-text-muted">{directionWord(d)}</h3><Lines lines={these} ticked={ticked} toggle={toggle} canRead={me.keys.includes(TRUST_KEY)} /></div> : null;
                })}
              </section>
            );
          })}
          {tickError ? <p className="text-sm text-text-danger" role="alert" data-tomove-tick-error>{tickError}</p> : null}
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Bank transfer date" error={dateError} className="max-w-xs">
              <Input type="date" value={date} max={latestDay()} onChange={(e) => { setDate(e.target.value); setDateError(null); setAsk(null); }} data-tomove-date />
            </Field>
            <Button type="submit" busy={busy} disabled={!!ask} data-tomove-save>I moved these</Button>
            <span className="pb-2 text-sm text-text-muted">{mine.length} line{mine.length === 1 ? "" : "s"} ticked</span>
          </div>
        </form>
      )}
    </div>
  );
}

export function ToMovePage() {
  return <PlatformFrame area={MONEY_AREA} crumbs={[]}><Body /></PlatformFrame>;
}
