// FO-7s3b part 2 (R1.58; concept screens/fo-7s-money/concept-trust.md "To move", board design/trust.html; AG-6-73 r3, r5,
// r6; P-603, P-634 (2)): Money → To move, /money/to-move, for a holder of agent/payment:record. The open lines between the
// firm's trust and operating bank accounts, grouped per currency with the API's total in each direction; tick lines (or
// "All in CAD"), type the bank transfer date, "I moved these" records one batch per currency and direction. The page records
// a bank transfer already made: it moves no money and is not a way out of trust (P-603: those stay Pay from trust and Refund
// to client). A refusal is the database's (409 MOVE_REFUSED), shown in its words; a line from a cheque not yet cleared asks
// "… Move anyway?" first (409 UNCLEARED). Each batch recorded here offers "Undo this batch…" (reason required) until the
// page is left: there is no read of past batches yet (concept.md gap G9). While trust does not show, the read answers 404
// and the page says only "not available", no trust word (BR-1). Every figure is the server's.
import * as React from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button, Field, Input, Notice, Panel } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { Loading } from "@/modules/front-office/sales/loading";
import { PlatformFrame, usePlatformStaff } from "@/modules/platform/frame";
import { staffApi, StaffApiError, useStaffToken } from "@/modules/platform/session";
import { MONEY_AREA, MoneyMenuSmall } from "../area";
import { day, money } from "../invoices/contract";
import { partyPath } from "../trust/contract";
import { batchesOf, directionWord, EMPTY_WORDS, lineWords, Recorded, TO_MOVE_API, TO_MOVE_KEY, ToMoveList, type Direction, type MoveLine } from "./contract";

/** The server's own day for this check (FO-7t part 3 compares with the UTC day; the firm's-day change is the Lead's
 *  UTC-day write-paths row): the date field never offers a day the server would call the future. */
const todayOfServer = () => new Date().toISOString().slice(0, 10);
type Batch = ReturnType<typeof batchesOf>[number];
type Done = Recorded & { lines: number; undone?: true };
type About = { number: string | null; name: string | null } | null;

/** The invoice number and client of each line, from the invoice read (agent/invoice:show); null when it can't be read. */
function useAbout(lines: MoveLine[]) {
  const token = useStaffToken(), ids = [...new Set(lines.map((l) => l.invoiceId).filter((v): v is string => !!v))];
  const qs = useQueries({ queries: ids.map((id) => ({ queryKey: ["fo", "money", "to-move", "invoice", token, id], enabled: !!token, retry: false, staleTime: 60_000,
    queryFn: async (): Promise<About> => {
      const d = (await staffApi(`/front-office/money/invoices/${encodeURIComponent(id)}/detail`)) as { invoice?: { number?: string | null }; billTo?: { name?: string | null } | null } | null;
      return { number: d?.invoice?.number ?? null, name: d?.billTo?.name ?? null };
    } })) });
  return new Map(ids.map((id, i) => [id, qs[i]?.data ?? null]));
}

function UndoBatch({ batch, onUndone }: { batch: Done; onUndone: () => void }) {
  const qc = useQueryClient(), toast = useToast(), opener = React.useRef<HTMLButtonElement>(null), field = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState(false), [reason, setReason] = React.useState(""), [back, setBack] = React.useState(""), [busy, setBusy] = React.useState(false);
  const [errors, setErrors] = React.useState<{ reason?: string | null; back?: string | null }>({}), [problem, setProblem] = React.useState<string | null>(null);
  const today = todayOfServer(), id = `undo-${batch.batchId}`;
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
      if (x instanceof StaffApiError && x.status < 500) {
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

function Lines({ lines, about, ticked, toggle }: { lines: MoveLine[]; about: Map<string, About>; ticked: Set<string>; toggle: (id: string, on: boolean) => void }) {
  return (
    <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-surface-raised">
      {lines.map((l) => {
        const a = l.invoiceId ? about.get(l.invoiceId) ?? null : null, to = partyPath(l), box = `move-${l.sourceEntryId}`;
        return (
          <li key={l.sourceEntryId} className="flex items-start gap-3 px-4 py-3" data-move-line={l.sourceEntryId}>
            <input id={box} type="checkbox" className="mt-1 size-4 shrink-0" checked={ticked.has(l.sourceEntryId)} onChange={(e) => toggle(l.sourceEntryId, e.target.checked)} />
            <div className="flex min-w-0 flex-col gap-1 text-sm">
              <label htmlFor={box} className="font-medium [overflow-wrap:anywhere]">
                {lineWords(l, money)}{a?.number || a?.name ? <> — {[a.number, a.name].filter(Boolean).join(", ")}</> : null}
              </label>
              <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-text-muted">
                <span>Since {day(l.sourceDate.slice(0, 10))}</span>
                {l.invoiceId ? <Link to={`/money/invoices/${l.invoiceId}`} className="inline-flex min-h-6 items-center text-text-link underline underline-offset-2">{a?.number ? `Open ${a.number}` : "Open the invoice"}</Link> : null}
                {to ? <Link to={to} className="inline-flex min-h-6 items-center text-text-link underline underline-offset-2">{a?.name ? `${a.name}'s money` : "The client's money"}</Link> : null}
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
  const q = useQuery({ queryKey: ["fo", "money", "to-move", token], enabled: !!token && allowed, retry: false, queryFn: async () => ToMoveList.parse(await staffApi(TO_MOVE_API)) });
  const about = useAbout(q.data?.lines ?? []);
  const [ticked, setTicked] = React.useState<Set<string>>(new Set()), [date, setDate] = React.useState(todayOfServer());
  const [dateError, setDateError] = React.useState<string | null>(null), [tickError, setTickError] = React.useState<string | null>(null);
  const [problem, setProblem] = React.useState<string | null>(null), [ask, setAsk] = React.useState<{ words: string; queue: Batch[] } | null>(null);
  const [done, setDone] = React.useState<Done[]>([]), [busy, setBusy] = React.useState(false), sending = React.useRef(false);
  const problemBox = React.useRef<HTMLDivElement>(null), askBox = React.useRef<HTMLDivElement>(null), resultBox = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { if (problem) problemBox.current?.focus(); }, [problem]);
  React.useEffect(() => { if (ask) askBox.current?.focus(); }, [ask]);

  const header = <header className="flex flex-col gap-2"><MoneyMenuSmall keys={me.keys} /><h1 className="text-2xl font-semibold">{q.data ? "To move" : "Money"}</h1></header>;
  if (!allowed) return <div className="flex flex-col gap-4">{header}<Notice tone="info" title="Not available"><span data-tomove-refused>You don't have access to this page.</span></Notice></div>;
  if (q.isError) {
    const e = q.error instanceof StaffApiError ? q.error : null;
    return <div className="flex flex-col gap-4">{header}{e?.status === 404
      ? <Notice tone="info" title="Not available"><span data-tomove-off>This page is not available for your firm.</span></Notice>
      : <Notice tone="danger" title="Could not load this page"><span data-tomove-error>{e?.message ?? "Please reload the page."}</span></Notice>}</div>;
  }
  if (!q.data) return <div className="flex flex-col gap-4">{header}<Loading label="Loading the list" rows={3} /></div>;

  const lines = q.data.lines, present = new Set(lines.map((l) => l.sourceEntryId)), mine = [...ticked].filter((t) => present.has(t));
  const currencies = [...new Set(lines.map((l) => l.currency))];
  const toggle = (id: string, on: boolean) => { setTicked((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; }); setTickError(null); setAsk(null); };
  const allIn = (cur: string, on: boolean) => { setTicked((s) => { const n = new Set(s); for (const l of lines) if (l.currency === cur) { if (on) n.add(l.sourceEntryId); else n.delete(l.sourceEntryId); } return n; }); setTickError(null); setAsk(null); };

  /** Sends the batches in turn; the first one acknowledged when the person answered "Move anyway". */
  const send = async (queue: Batch[], acknowledged = false) => {
    if (sending.current) return;
    sending.current = true; setBusy(true); setProblem(null); setAsk(null);
    const recorded: Done[] = [];
    try {
      for (let i = 0; i < queue.length; i++) {
        const b = queue[i];
        try {
          const r = Recorded.parse(await staffApi(`${TO_MOVE_API}/batches`, { method: "POST", json: { currency: b.currency, direction: b.direction, transferDate: date, lines: b.lines, ...(acknowledged && i === 0 ? { unclearedAcknowledged: true } : {}) } }));
          recorded.push({ ...r, lines: b.lines.length });
          setTicked((s) => { const n = new Set(s); for (const l of b.lines) n.delete(l.sourceEntryId); return n; });
        } catch (x) {
          const what = `${money(b.lines.reduce((s, l) => s + l.amountMinor, 0), b.currency)}, ${directionWord(b.direction).toLowerCase()}`;
          if (x instanceof StaffApiError && x.problem.code === "UNCLEARED") { setAsk({ words: x.message, queue: queue.slice(i) }); break; }
          if (x instanceof StaffApiError && x.status < 500) {
            if (x.status === 422 && x.field("transferDate")) setDateError(x.field("transferDate"));
            setProblem(`Not recorded: ${what}. ${x.message}`);
          } else setProblem(`We could not confirm whether ${what} was recorded. Read the list below before you try again.`);
          break;
        }
      }
    } finally {
      sending.current = false; setBusy(false);
      if (recorded.length) { setDone((d) => [...recorded, ...d]); requestAnimationFrame(() => resultBox.current?.focus()); }
      await qc.invalidateQueries({ queryKey: ["fo", "money"] });
    }
  };
  const submit = () => {
    const chosen = lines.filter((l) => ticked.has(l.sourceEntryId));
    const dErr = !date ? "Enter the date the bank transfer was made." : date > todayOfServer() ? "A move is recorded once the bank transfer is made: the date can't be in the future." : null;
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
      {problem ? <div ref={problemBox} tabIndex={-1} className="outline-none"><Notice tone="danger" title="Not recorded"><span data-tomove-problem>{problem}</span></Notice></div> : null}
      {ask ? (
        <div ref={askBox} tabIndex={-1} className="outline-none" data-tomove-ask>
          <Notice tone="warn" title="A cheque has not cleared yet">
            <span className="flex flex-col gap-3"><span>{ask.words}</span>
              <span className="flex flex-wrap gap-2">
                <Button type="button" busy={busy} onClick={() => void send(ask.queue, true)} data-tomove-confirm>Move anyway</Button>
                <Button type="button" variant="ghost" onClick={() => setAsk(null)} data-tomove-back>Change the ticks</Button>
              </span>
            </span>
          </Notice>
        </div>
      ) : null}
      {!lines.length ? <p data-tomove-empty className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-text-muted">{EMPTY_WORDS}</p> : (
        <form className="flex flex-col gap-6" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }} data-tomove-form>
          {currencies.map((cur) => {
            const curLines = lines.filter((l) => l.currency === cur), all = curLines.every((l) => ticked.has(l.sourceEntryId));
            return (
              <section key={cur} aria-labelledby={`tomove-${cur}`} className="flex flex-col gap-3" data-tomove-currency={cur}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id={`tomove-${cur}`} className="text-lg font-semibold">{cur}</h2>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={all} onChange={(e) => allIn(cur, e.target.checked)} data-tomove-all={cur} />All in {cur}</label>
                </div>
                <p className="text-sm" data-tomove-totals>{totalsOf(cur).map((t, i) => <React.Fragment key={t.direction}>{i ? " · " : null}<span data-tomove-total={t.direction}>{directionWord(t.direction)}: <strong className="tabular-nums">{money(t.openMinor, t.currency)}</strong></span></React.Fragment>)}</p>
                {(["TRUST_TO_OPERATING", "OPERATING_TO_TRUST"] as Direction[]).map((d) => {
                  const these = curLines.filter((l) => l.direction === d);
                  return these.length ? <div key={d} className="flex flex-col gap-2"><h3 className="text-sm font-medium text-text-muted">{directionWord(d)}</h3><Lines lines={these} about={about} ticked={ticked} toggle={toggle} /></div> : null;
                })}
              </section>
            );
          })}
          {tickError ? <p className="text-sm text-text-danger" role="alert" data-tomove-tick-error>{tickError}</p> : null}
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Bank transfer date" error={dateError} className="max-w-xs">
              <Input type="date" value={date} max={todayOfServer()} onChange={(e) => { setDate(e.target.value); setDateError(null); setAsk(null); }} data-tomove-date />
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
