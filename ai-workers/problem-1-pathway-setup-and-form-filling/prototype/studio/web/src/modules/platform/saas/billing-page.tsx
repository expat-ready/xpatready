// PF-5s part 2 (concept pf-5s-saas r2 S6 Plan and billing; BR-8, BR-9, BR-10, BR-14; §7b B1, M5, M6, m9): the firm's
// plan from our record (PF-5 part 2's GET /api/platform/billing), never from a return link: plan, status in the
// requirement's words, the trial line counting days, the dates, the seats, the business address, our invoices, and the
// role's one primary button to Stripe's own pages (Owner: Manage plan and billing, the Customer Portal; Admin: the card
// Checkout). A button that opens Stripe first asks for the business address when it is missing (B1). Coming back with
// ?card=saved shows "Checking for changes from Stripe…" until the record says a card is on file (BR-9). The address
// PF-5 part 2 sends Stripe's returns to is /settings/billing. Wording Sample; tax readings Unconfirmed: no counsel.
import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Notice, Pill, Table } from "@/components/ui/controls";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { PlatformFrame, usePlatformStaff } from "../frame";
import { staffApi, StaffApiError, useStaffToken } from "../session";
import { AddressPanel } from "./address-panel";
import { TaxNumbersSection } from "./tax-numbers-section";
import { PlanChangePanel } from "./plan-change-panel";
import { DownloadYourData } from "./export/download-panel";
import { bookedLine, CHANGE_KEY, ChangeState, offReason, plainName, Withdrawn } from "./plan-change-contract";
import { addressLines, addressOf, Billing, cardLabel, confirmed, notBilledOnStripe, datesLine, day, HandOff, invoiceUrl, Invoices, KEY, money, seatsLine, STATUS, stripeUrl, taxWords, trialLine, WORDS } from "./billing-contract";
import { HOLD_KEY } from "../trial-banner";   // PF-5s-p3
import { NewTabLink } from "@/components/new-tab-link";

const SLOW_MS = 60_000;   // Sample (concept BR-6/BR-9)
const refusal = (e: unknown, fallback: string) => e instanceof StaffApiError ? e.message : fallback;

function InvoiceList() {
  const token = useStaffToken();
  const q = useQuery({ queryKey: ["pf", "billing", "invoices", token], enabled: !!token, retry: false, queryFn: async () => Invoices.parse(await staffApi("/platform/billing/invoices")) });
  return (
    <section aria-labelledby="pf5s-invoices" className="mt-6">
      <h2 id="pf5s-invoices" className="mb-2 text-base font-semibold">Invoices</h2>
      {q.isError ? <Notice tone="warn" title="Invoices not loaded"><span data-invoices-error>{refusal(q.error, "We could not load your invoices. Reload the page in a minute.")}</span></Notice>
        : !q.data ? <p role="status" className="text-sm text-text-muted">Loading invoices…</p>
        : q.data.invoices.length === 0 ? <p className="text-sm text-text-muted" data-invoices-empty>No invoices yet.</p>
        : (
          <Table head={["Invoice", "Date", "Amount", "Tax", "Status", ""]} label="Invoices">
            {q.data.invoices.map((i) => { const href = invoiceUrl(i.hostedUrl); return (
              <tr key={i.id} data-invoice={i.id}>
                <td className="[overflow-wrap:anywhere]">{i.number ?? (i.status === "draft" ? "Draft" : "No number")}</td><td><time dateTime={i.createdAt}>{day(i.createdAt)}</time></td><td>{money(i.amountDueCents, i.currency)}</td>
                <td data-invoice-tax className="min-w-[9rem] [overflow-wrap:break-word]">{taxWords(i)}</td>
                <td className="capitalize">{i.status ?? ""}</td>
                <td>{href ? <NewTabLink href={href} reason="outside site: the payment provider's hosted invoice (or its stand-in file)">View<span className="sr-only"> invoice {i.number ?? ""} {stripeUrl(href) ? "on Stripe" : ""}</span></NewTabLink> : null}
                  {href && !stripeUrl(href) ? <> · <a href={`${href}&download=1`} download className="text-text-link underline">Download<span className="sr-only"> invoice {i.number ?? ""}</span></a></> : null}</td>
              </tr>); })}
          </Table>
        )}
    </section>
  );
}

function Summary() {
  const me = usePlatformStaff(), token = useStaffToken(), qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  // Kept for the page's life: the marker leaves the address once the record moves, the confirmation stays on screen.
  const [returning] = React.useState(() => params.get("card") === "saved");
  const [since] = React.useState(() => Date.now());
  const [slow, setSlow] = React.useState(false);
  // BR-9 (review M1): the first record read after the return is the baseline; Stripe's change is confirmed only by the
  // record (a card that pays, or a move away from it), never by the return link.
  const first = React.useRef<Billing | null>(null);
  const q = useQuery({ queryKey: ["pf", "billing", token], enabled: !!token, retry: false,
    queryFn: async () => { const r = Billing.parse(await staffApi("/platform/billing")); if (returning && !first.current) first.current = r; return r; },
    refetchInterval: (query) => returning && !notBilledOnStripe(query.state.data) && !(query.state.data && first.current && confirmed(first.current, query.state.data)) && Date.now() - since < SLOW_MS ? 3_000 : false });
  const b = q.data, done = returning && !!b && !!first.current && confirmed(first.current, b);
  const noSub = returning && notBilledOnStripe(b);   // break M1: no Stripe subscription, nothing to wait for
  React.useEffect(() => { if (!returning) return; const t = window.setTimeout(() => setSlow(true), SLOW_MS); return () => window.clearTimeout(t); }, [returning]);
  // The record moved: the return marker leaves the address, so a reload never shows "Checking…" again.
  React.useEffect(() => { if ((done || noSub) && params.has("card")) setParams((p) => { p.delete("card"); return p; }, { replace: true }); }, [done, noSub, params, setParams]);

  const canStripe = q.data?.cardPayments !== false;   // BILLING-NO-CUSTOMER: no button to Stripe where card payments are not set up
  // The person's keys stay the person's: the Owner edits the tax numbers whether or not card payments are set up (CI
  // pr-suites part 11, check_sa4_taxnum_browser); only the buttons to Stripe wait on card payments.
  const isCard = me.keys.includes(KEY.card), isPortal = me.keys.includes(KEY.portal);
  const canCard = canStripe && isCard, canPortal = canStripe && isPortal;
  const [panel, setPanel] = React.useState<null | { then: "card" | "portal" | null }>(null);
  const [leaving, setLeaving] = React.useState<"card" | "portal" | null>(null);
  const [stripeError, setStripeError] = React.useState<string | null>(null);
  const [savedNote, setSavedNote] = React.useState<{ tone: "ok" | "warn"; text: string } | null>(null);
  /** R2-m3: "due" after a save Stripe did not get (the next button to Stripe asks again); "done" once asked again. */
  const [retry, setRetry] = React.useState<null | "due" | "done">(null);
  const opener = React.useRef<HTMLElement | null>(null), editButton = React.useRef<HTMLButtonElement>(null), errorBox = React.useRef<HTMLDivElement>(null);
  // Break M4: a refused hand-off moves focus to its words (the button was disabled under the focus while it waited).
  React.useEffect(() => { if (stripeError) errorBox.current?.focus(); }, [stripeError]);
  // R1.91-2 (concept change-plan r2): the Owner's Change plan (BR-1), the period and the booked move (BR-6, challenge M4).
  const canChange = me.keys.includes(CHANGE_KEY);
  // QA-1308 (film path): the period and the booked move (BR-6) are read on open only where a billing provider is set up
  // (the record's planChangeReady, breaker I-1), else when the Owner first presses Change plan; a refusal is said only after
  // a press, in the note under the plan, never on open. Once read, it stays for this visit (review N1: gcTime 0, so a later
  // visit never shows an old answer without reading it again).
  const [asked, setAsked] = React.useState(false);
  // Review I1: a press that finds the change blocked (a booked move, a cancel) turns Change plan off under the focus; focus
  // then goes to the result: Withdraw when a move is booked, else the reason line.
  const [toResult, setToResult] = React.useState(0), focused = React.useRef(0);   // presses that found it blocked; the last one focused
  const offLine = React.useRef<HTMLParagraphElement>(null);
  const st = useQuery({ queryKey: ["pf", "billing", "change-state", token], enabled: !!token && canChange && (asked || q.data?.planChangeReady === true), retry: false, gcTime: 0, queryFn: async () => ChangeState.parse(await staffApi("/platform/billing/change-plan")) });
  const [changing, setChanging] = React.useState(false);
  const [withdrawing, setWithdrawing] = React.useState<"ask" | "busy" | null>(null);
  const [changeNote, setChangeNote] = React.useState<{ tone: "ok" | "danger"; text: string } | null>(null);
  const changeButton = React.useRef<HTMLButtonElement>(null), withdrawButton = React.useRef<HTMLButtonElement>(null), noteBox = React.useRef<HTMLDivElement>(null);
  // Break m2: after a change or a withdrawal focus goes to its result (the button it came from may now be off).
  React.useEffect(() => { if (changeNote) noteBox.current?.focus(); }, [changeNote]);
  React.useEffect(() => {   // review I1: once the blocked result is drawn (it follows the read's answer), focus it, once per press
    const to = withdrawButton.current ?? offLine.current;
    if (toResult > focused.current && to) { focused.current = toResult; to.focus(); }
  }, [toResult, st.data]);
  const reread = () => { void qc.invalidateQueries({ queryKey: ["pf", "billing", token] }); void qc.invalidateQueries({ queryKey: ["pf", "billing", "change-state", token] }); void qc.invalidateQueries({ queryKey: ["pf", "billing", "invoices", token] }); };

  if (q.isError && !b) return <Notice tone="danger" title="Plan not loaded"><span data-billing-refused>{refusal(q.error, "We could not load your plan. Reload the page in a minute.")}</span></Notice>;
  if (!b) return <p role="status" className="text-sm text-text-muted" data-loading>Loading your plan…</p>;
  const now = Date.now(), address = addressOf(b), status = STATUS[b.status], trial = trialLine(b, now, canCard), dates = datesLine(b, now);   // one clock for both lines

  const toStripe = async (which: "card" | "portal") => {
    if (leaving) return;   // one hand-off per click
    setStripeError(null);
    setLeaving(which);
    try {
      const r = HandOff.parse(await staffApi(which === "card" ? "/platform/billing/checkout" : "/platform/billing/portal", { method: "POST" }));
      const url = stripeUrl(r.url);
      if (!url) throw new Error("not a Stripe page");
      window.location.assign(url);   // same tab, with a way back (BR-14)
    } catch (x) {
      setStripeError(x instanceof StaffApiError && x.status !== 503 ? x.message : WORDS.stripeDown);   // break m9: one "try again"
      setLeaving(null);
    }
  };
  const start = (which: "card" | "portal") => (e: React.MouseEvent<HTMLButtonElement>) => {
    opener.current = e.currentTarget;
    // B1: the address before any card or payment; R2-m3: also again when the last save could not reach Stripe, so the
    // Stripe customer has it before Checkout (the panel opens filled in).
    // Follow-up review m2: once only. If the retry warns too, the next press goes on to Stripe (PF-5's webhook still holds
    // a first invoice that has no address), so nobody is kept from Checkout or the Portal (where an Owner cancels).
    if (!address || retry === "due") { setPanel({ then: which }); return; }
    void toStripe(which);
  };
  const goCard = () => { if (!address || retry === "due") { opener.current = changeButton.current; setPanel({ then: "card" }); } else void toStripe("card"); };
  const withdraw = async () => {
    const booked = st.data?.booked;
    setWithdrawing("busy");
    try {
      const w = Withdrawn.parse(await staffApi("/platform/billing/change-plan/withdraw", { method: "POST", json: {} }));
      // Break m5: nothing was booked any more (withdrawn elsewhere): said so, never "Withdrawn".
      setChangeNote(w.withdrawn ? { tone: "ok", text: `Withdrawn. You stay on ${plainName(b.plan.name)}${booked?.effectiveAt ? ` after ${day(booked.effectiveAt)}` : ""}.` } : { tone: "ok", text: "Nothing is booked any more: it was already withdrawn." });
    } catch (e) { setChangeNote({ tone: "danger", text: refusal(e, "We couldn't withdraw the change. Nothing was changed. Try again.") }); }
    setWithdrawing(null); reread();
  };
  const saved = (next: string | null) => {
    const then = panel?.then ?? null;
    setRetry(retry === "due" ? "done" : next && retry === null ? "due" : retry);
    setPanel(null);
    void qc.invalidateQueries({ queryKey: ["pf", "billing", token] }); void qc.invalidateQueries({ queryKey: HOLD_KEY(token) });   // PF-5s-p3: an address saved may end an address hold
    setSavedNote(next ? { tone: "warn", text: next } : { tone: "ok", text: "Business address saved." });
    // Review M2: a warning (Stripe not updated, a held invoice not released) stays on screen; the person goes on by
    // pressing the button again once they have read it, never past it.
    if (then && !next) void toStripe(then);
  };
  // One primary per role (BR-8, BIC-11): the Owner's is the portal; an Admin's is the card.
  const portalButton = canPortal ? <Button onClick={start("portal")} busy={leaving === "portal"} disabled={!!leaving} data-stripe="portal">Manage plan and billing</Button> : null;
  const off = canChange ? offReason(b, st.data ?? null) : null, booked = canChange && st.data ? bookedLine(st.data, b.plan.code) : null;
  // QA-1308: the first press reads the state; a refusal is said in the note, and the button stays on so a later press asks
  // again; a booked move or a cancel shows its line and the panel stays shut. Round 3 (review N-3): where the billing read
  // already says there is no billing provider, the press says so and asks nothing (no request bound to fail).
  const openChange = async () => {
    setChangeNote(null);
    if (b.planChangeReady === false) { setChangeNote({ tone: "danger", text: WORDS.planChangeNotReady }); return; }
    setAsked(true);
    const r = await st.refetch();
    if (r.isError || !r.data) { setChangeNote({ tone: "danger", text: refusal(r.error, "We couldn't read your plan's billing. Nothing was changed. Try again.") }); return; }
    if (!offReason(b, r.data)) setChanging(true); else setToResult((n) => n + 1);
  };
  const checking = asked && st.isFetching && !changing;
  const changeOpen = canChange && b.status !== "ENDED" ? <Button ref={changeButton} variant="outline" onClick={() => void openChange()} busy={checking} disabled={!!off || !!leaving || checking} data-change-plan>Change plan</Button> : null;
  const cardButton = canCard ? <Button variant={canPortal ? "outline" : "default"} onClick={start("card")} busy={leaving === "card"} disabled={!!leaving} data-stripe="card">{cardLabel(b)}</Button> : null;

  return (
    <TooltipProvider delayDuration={250}>
      {noSub ? <Notice tone="info" className="mb-4"><span data-card-no-subscription>{WORDS.cardNoSubscription}</span></Notice>
        : returning ? (done ? <Notice tone="ok" title="Card saved" className="mb-4">Stripe confirmed your card.</Notice>
        : <Notice tone={slow ? "warn" : "info"} className="mb-4"><span data-billing-checking>{slow ? WORDS.slow : WORDS.checking}</span></Notice>) : null}
      {!b.billingAvailable ? <Notice tone="warn" title="Card details may be out of date" className="mb-4">We could not reach our payment provider. Reload the page in a few minutes.</Notice> : null}
      <section aria-labelledby="pf5s-plan" className="rounded-xl border border-border bg-surface-raised p-5 shadow-sm" data-billing-summary>
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="pf5s-plan" className="text-lg font-semibold">{b.plan.name} plan</h2>
          <Tooltip><TooltipTrigger asChild><span tabIndex={0} className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"><Pill tone={status.tone}><span data-billing-status={b.status}>{status.label}</span></Pill></span></TooltipTrigger><TooltipContent data-status-tip>{status.tip}</TooltipContent></Tooltip>
        </div>
        {trial ? <p className="mt-2 text-sm" data-trial-line>{trial.text}{trial.next ? <> <strong className="font-medium">{trial.next}</strong></> : null}</p> : null}
        {b.hold ? <p className="mt-2 text-sm text-text-danger" data-billing-hold>On hold since {day(b.hold.since)} ({b.hold.reason === "payment needed" ? "payment needed" : "business address needed"}). Your firm's data is kept until {day(b.hold.deletionDate)}.</p> : null}
        <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          {dates ? <><dt className="text-text-muted">Dates</dt><dd data-billing-dates>{dates}</dd></> : null}
          <dt className="text-text-muted">Seats</dt><dd><Tooltip><TooltipTrigger asChild><span tabIndex={0} className="rounded-lg underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring" data-billing-seats>{seatsLine(b)}</span></TooltipTrigger><TooltipContent>Active and suspended staff plus open invitations</TooltipContent></Tooltip></dd>
        </dl>
        {booked ? <p className="mt-3 rounded-lg bg-warn/15 px-3 py-2 text-sm" data-change-booked>{booked} <Button ref={withdrawButton} size="sm" variant="outline" className="ml-1" onClick={() => setWithdrawing("ask")} disabled={!!withdrawing} data-change-withdraw>Withdraw</Button></p> : null}
        {changeNote ? <div ref={noteBox} tabIndex={-1} className="mt-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"><Notice tone={changeNote.tone}><span data-change-note>{changeNote.text}</span></Notice></div> : null}
        {b.cardPayments === false ? <p className="mt-3 text-sm text-text-muted" data-card-payments-off>{b.cardPaymentsNote ?? WORDS.cardPaymentsOff}</p> : null}
        {portalButton || cardButton || changeOpen ? (
          <div className="mt-4 flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">{portalButton}{changeOpen}{cardButton}</div>
            {changeOpen && off ? <p ref={offLine} tabIndex={-1} className="rounded-lg text-xs text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-ring" data-change-off>{off}</p> : null}
            {portalButton || cardButton ? <p className="text-xs text-text-muted" data-stripe-hint>{WORDS.hint}</p> : null}{/* review I-2: no Stripe button, no Stripe hint */}
            {isCard && !isPortal ? <p className="text-xs text-text-muted" data-admin-only>{WORDS.adminOnly}</p> : null}
          </div>
        ) : null}
        {stripeError ? <div ref={errorBox} tabIndex={-1} className="mt-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"><Notice tone="danger"><span data-stripe-error>{stripeError}</span></Notice></div> : null}
      </section>

      {b.hold || b.cancelAtPeriodEnd ? <DownloadYourData deletionDate={b.hold?.deletionDate ?? null} /> : null}{/* PF-11s C4 (SA-2-38) */}
      <section aria-labelledby="pf5s-address-h" className="mt-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="pf5s-address-h" className="text-base font-semibold">Business address</h2>
          <Button ref={editButton} variant="outline" size="sm" onClick={(e) => { opener.current = e.currentTarget; setPanel({ then: null }); }} data-address-edit>{address ? "Edit address" : "Add address"}</Button>
        </div>
        {address ? <p className="mt-1 text-sm [overflow-wrap:anywhere]" data-address-shown>{addressLines(address).map((l, i) => <React.Fragment key={i}>{i ? <br /> : null}{l}</React.Fragment>)}<br />Canada</p>
          : <p className="mt-1 text-sm text-text-muted" data-address-missing>Not added yet. {WORDS.addressNeeded}</p>}
        {savedNote ? <Notice tone={savedNote.tone} className="mt-2"><span data-address-saved>{savedNote.text}</span></Notice> : null}
      </section>
      <TaxNumbersSection t={b.taxNumbers} canEdit={isPortal} onSaved={reread} />{/* SA4-TAXNUM */}
      {canChange ? <PlanChangePanel open={changing} onOpenChange={setChanging} current={b.plan} period={st.data?.period ?? null} returnFocus={() => (changeNote ? noteBox.current : changeButton.current)}
        onDone={(words) => { setChanging(false); setChangeNote({ tone: "ok", text: words }); reread(); }} onCard={() => { setChanging(false); goCard(); }} /> : null}
      <Dialog open={!!withdrawing} onOpenChange={(o) => { if (!o && withdrawing !== "busy") setWithdrawing(null); }} title="Withdraw the booked change?" returnFocus={() => withdrawButton.current ?? changeButton.current}
        footer={<><Button variant="outline" onClick={() => setWithdrawing(null)} disabled={withdrawing === "busy"}>Keep it booked</Button><Button onClick={withdraw} busy={withdrawing === "busy"} data-withdraw-confirm>Withdraw</Button></>}>
        <p className="text-sm" data-withdraw-ask>Keep your current plan after {st.data?.booked?.effectiveAt ? day(st.data.booked.effectiveAt) : "the renewal"}?</p>
      </Dialog>
      <AddressPanel open={!!panel} onOpenChange={(o) => { if (!o) setPanel(null); }} current={address} beforeStripe={!!panel?.then} retry={!!panel?.then && retry === "due"} onSaved={saved} returnFocus={() => opener.current ?? editButton.current} />
    </TooltipProvider>
  );
}

function Body() {
  const me = usePlatformStaff();
  return (
    <>
      {me.keys.includes(KEY.view) ? <Summary /> : <p className="text-sm text-text-muted" data-billing-no-view>{WORDS.noView}</p>}
      {me.keys.includes(KEY.invoices) ? <InvoiceList /> : null}
    </>
  );
}

export function BillingPage() {
  return (
    <PlatformFrame crumbs={[{ label: "Plan and billing" }]}>
      <h1 className="mb-1 text-2xl font-semibold">Plan and billing</h1>
      <p className="mb-4 text-sm text-text-muted">Your firm's plan, payment card and invoices. Prices are in Canadian dollars, plus tax.</p>
      <Body />
    </PlatformFrame>
  );
}
