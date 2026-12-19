// PF-5s part 2 (concept pf-5s-saas r2 S6 Plan and billing; BR-8, BR-9, BR-10, BR-14; §7b B1, M5, M6, m9): the firm's
// plan from our record (PF-5 part 2's GET /api/platform/billing), never from a return link: plan, status in the
// requirement's words, the trial line counting days, the dates, the seats, the business address, our invoices, and the
// role's one primary button to Stripe's own pages (Owner: Manage plan and billing, the Customer Portal; Admin: the card
// Checkout). A button that opens Stripe first asks for the business address when it is missing (B1). Coming back with
// ?card=saved shows "Checking for changes from Stripe…" until the record says a card is on file (BR-9). The address
// PF-5 part 2 sends Stripe's returns to is /settings/billing. Wording Sample; tax readings Unconfirmed: no counsel.
import * as React from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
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
import { addressLines, addressOf, Billing, cardLabel, confirmed, notBilledOnStripe, datesLine, day, HandOff, invoiceUrl, Invoices, KEY, money, seatsLine, STATUS, stripeUrl, taxWords, trialLine, TRIAL_RETURN, TrialHandOff, trialToStartLine, WORDS } from "./billing-contract";
import { HOLD_KEY } from "../trial-banner";   // PF-5s-p3
import { NewTabLink } from "@/components/new-tab-link";
import { PageScaffold } from "@/components/frame";
import { AlertTriangle, Check, Clock, CreditCard, Receipt } from "lucide-react";

const SLOW_MS = 60_000;   // Sample (concept BR-6/BR-9)
const refusal = (e: unknown, fallback: string) => e instanceof StaffApiError ? e.message : fallback;
// UI-7 (UI-SHELL-POLISH concept §2.3, §8; design/mockups/billing-*): each part of the page is a card (P-1059 level 2:
// white, 1 px border, 12 px corners, 24 px inside, 16 on a phone) with an 18 px / 600 heading.
const CARD = "rounded-xl border border-border bg-surface-raised p-4 md:p-6";
const CARD_TITLE = "font-heading text-lg font-semibold [overflow-wrap:anywhere]";
// The words under the plan (§2.3, §6 same tab, §13 G15): what the one button to the payment provider does, and that the
// person comes back. The Owner changes the card through Manage plan and billing; an Admin's button is the card's own.
const HINT = {
  owner: "To change the card or pay, use Manage plan and billing. It opens our payment provider's secure page in this tab. You come back here when you finish.",
  admin: "It opens our payment provider's secure page in this tab. You come back here when you finish.",
} as const;
// Status is never colour alone (EXPERIENCE §1): the chip carries an icon and the word.
const STATUS_ICON: Record<string, typeof Check | undefined> = { ok: Check, info: Clock, warn: AlertTriangle, danger: AlertTriangle };
/** The first invoice's date, said only where it is known to come (a trial with a card on file, or a plan that renews and
 *  is not set to cancel); otherwise no date, never a guess (FILM-1-READY line 22). */
const firstInvoice = (b: Billing): string | null => {
  if (b.cancelAtPeriodEnd || b.cardOnFile !== true) return null;
  const at = b.status === "TRIAL" ? b.trialEndsAt : b.status === "ACTIVE" ? b.currentPeriodEnd : null;
  return at && new Date(at).getTime() > Date.now() ? at : null;
};

/** The page header (ADOPT-05 PageScaffold): the title, its one line of purpose and the page's one filled button. */
function Header({ actions }: { actions?: React.ReactNode }) {
  return (
    <div className="mb-4 md:mb-6">
      <PageScaffold title="Plan and billing" intro={<p>Your plan, seats, business address and invoices. Prices are in Canadian dollars, plus tax.</p>} actions={actions ?? undefined} />
    </div>
  );
}

/** The invoices read. The page starts it on open (Body), beside the plan read, so the list draws as soon as before. */
function useInvoices(on = true) {
  const token = useStaffToken();
  return useQuery({ queryKey: ["pf", "billing", "invoices", token], enabled: !!token && on, retry: false, queryFn: async () => Invoices.parse(await staffApi("/platform/billing/invoices")) });
}

function InvoiceList({ first }: { first: string | null }) {
  const q = useInvoices();
  return (
    <section aria-labelledby="pf5s-invoices" className={CARD} data-invoices-card>
      <h2 id="pf5s-invoices" className={`${CARD_TITLE} mb-4`}>Invoices</h2>
      {q.isError ? <Notice tone="warn" title="Invoices not loaded"><span data-invoices-error>{refusal(q.error, "We could not load your invoices. Reload the page in a minute.")}</span></Notice>
        : !q.data ? <p role="status" className="text-sm text-text-muted">Loading invoices…</p>
        : q.data.invoices.length === 0 ? (
          // UI-7 (§8 "an empty state for invoices"): what is empty, and when the first one comes where that is known.
          <div className="flex flex-col items-center px-4 py-6 text-center text-sm text-text-muted" data-invoices-empty>
            <span className="mb-3 grid size-10 place-items-center rounded-full bg-primary/10 text-text-link" aria-hidden><Receipt className="size-5" /></span>
            <p className="text-base font-semibold text-text">No invoices yet.</p>
            <p className="mt-1 max-w-[420px]" data-invoices-first>{first ? `Your first invoice appears here on ${day(first)}.` : "Your invoices appear here once your firm is billed."}</p>
          </div>
        )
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

function Summary({ invoices }: { invoices: boolean }) {
  const me = usePlatformStaff(), token = useStaffToken(), qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  // Kept for the page's life: the marker leaves the address once the record moves, the confirmation stays on screen.
  const [returning] = React.useState(() => params.get("card") === "saved");
  // TRIAL-START (R1.19, QA-1545): back from the trial's Checkout. Only the record says the trial started (the webhook's
  // move), never the return link: the page reads it every 3 s until it does, or says it is slow, as for the card.
  const [trialBack] = React.useState(() => params.get("trial") === "started");
  const [since] = React.useState(() => Date.now());
  const [slow, setSlow] = React.useState(false);
  // BR-9 (review M1): the first record read after the return is the baseline; Stripe's change is confirmed only by the
  // record (a card that pays, or a move away from it), never by the return link.
  const first = React.useRef<Billing | null>(null);
  const q = useQuery({ queryKey: ["pf", "billing", token], enabled: !!token, retry: false,
    queryFn: async () => { const r = Billing.parse(await staffApi("/platform/billing")); if (returning && !first.current) first.current = r; return r; },
    refetchInterval: (query) => trialBack && query.state.data?.trialToStart !== false && Date.now() - since < SLOW_MS ? 3_000 : returning && !notBilledOnStripe(query.state.data) && !(query.state.data && first.current && confirmed(first.current, query.state.data)) && Date.now() - since < SLOW_MS ? 3_000 : false });
  const b = q.data, done = returning && !!b && !!first.current && confirmed(first.current, b);
  const noSub = returning && notBilledOnStripe(b);   // break M1: no Stripe subscription, nothing to wait for
  // Breaker m1: "started" only for a firm that is in its trial now (a held or paid firm on this address is told nothing).
  const trialDone = trialBack && b?.trialToStart === false, trialSaid = trialDone && b?.firmStatus === "TRIAL";
  React.useEffect(() => { if (!returning && !trialBack) return; const t = window.setTimeout(() => setSlow(true), SLOW_MS); return () => window.clearTimeout(t); }, [returning, trialBack]);
  // The marker leaves the address once the record moved, or once waiting is slow (breaker m2: a refresh is then the plain
  // page, with the card again; the door answers "waiting for Stripe" while Stripe's confirmation is on its way).
  React.useEffect(() => { if ((trialDone || (trialBack && slow)) && params.has("trial")) setParams((p) => { p.delete("trial"); return p; }, { replace: true }); }, [trialDone, trialBack, slow, params, setParams]);
  // The record moved: the return marker leaves the address, so a reload never shows "Checking…" again.
  React.useEffect(() => { if ((done || noSub) && params.has("card")) setParams((p) => { p.delete("card"); return p; }, { replace: true }); }, [done, noSub, params, setParams]);

  const canStripe = q.data?.cardPayments !== false;   // BILLING-NO-CUSTOMER: no button to Stripe where card payments are not set up
  // The person's keys stay the person's: the Owner edits the tax numbers whether or not card payments are set up (CI
  // pr-suites part 11, check_sa4_taxnum_browser); only the buttons to Stripe wait on card payments.
  const isCard = me.keys.includes(KEY.card), isPortal = me.keys.includes(KEY.portal);
  const canCard = canStripe && isCard, canPortal = canStripe && isPortal;
  const [panel, setPanel] = React.useState<null | { then: "card" | "portal" | null }>(null);
  const [leaving, setLeaving] = React.useState<"card" | "portal" | "trial" | null>(null);
  const [standIn, setStandIn] = React.useState<string | null>(null);   // TRIAL-START: the stand-in's session, on a server with no Stripe key
  const navigate = useNavigate();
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

  if (q.isError && !b) return <><Header /><Notice tone="danger" title="Plan not loaded"><span data-billing-refused>{refusal(q.error, "We could not load your plan. Reload the page in a minute.")}</span></Notice>{invoices ? <div className="mt-4 md:mt-6"><InvoiceList first={null} /></div> : null}</>;
  if (!b) return <><Header /><p role="status" className="text-sm text-text-muted" data-loading>Loading your plan…</p></>;
  const now = Date.now(), address = addressOf(b), status = STATUS[b.status], trial = b.trialToStart ? null : trialLine(b, now, canCard),   /* TRIAL-START: no days running yet, the card above says what to do */ dates = datesLine(b, now);   // one clock for both lines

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
  // TRIAL-START: one hand-off per click; the door reuses an open Checkout, so a second press never makes a second one.
  const toTrial = async () => {
    if (leaving) return;
    setStripeError(null);
    setLeaving("trial");
    try {
      const r = TrialHandOff.parse(await staffApi("/platform/billing/start-trial", { method: "POST" }));
      if (r.standIn && r.sessionId) { setStandIn(r.sessionId); setLeaving(null); return; }
      const url = stripeUrl(r.url);
      if (!url) throw new Error("not a Stripe page");
      window.location.assign(url);   // same tab; Stripe comes back to /sign-up/trial-started or /sign-up/trial
    } catch (x) {
      setStripeError(x instanceof StaffApiError && x.problem?.code === "TRIAL_NOT_SET_UP" ? x.message : x instanceof StaffApiError && x.status !== 503 ? x.message : WORDS.stripeDown);
      setLeaving(null);
    }
  };
  const finishStandIn = async () => {
    if (!standIn || leaving) return;
    setLeaving("trial");
    try {
      await staffApi("/platform/billing/stand-in/trial-checkout/complete", { method: "POST", json: { sessionId: standIn } });
      navigate(TRIAL_RETURN.started);   // the same return address Stripe uses
    } catch (x) { setStripeError(x instanceof StaffApiError ? x.message : WORDS.stripeDown); setLeaving(null); }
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
  const portalButton = canPortal ? <Button onClick={start("portal")} busy={leaving === "portal"} disabled={!!leaving} data-stripe="portal"><CreditCard className="size-4" aria-hidden />Manage plan and billing</Button> : null;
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

  // UI-7 (UI-SHELL-POLISH concept §2.3, §7, §13 G15; P-1078): the page's one filled button sits in the page header. The
  // Owner's is Manage plan and billing; an Admin's is the card button. The Owner's card button is outlined, beside Change
  // plan, only while there is a card to add or something to pay (a trial with no card, an overdue or held plan): with a
  // card on file and nothing owed, Manage plan and billing changes the card (G15), and the card row says "On file".
  const nothingOwed = b.cardOnFile === true && (b.status === "TRIAL" || b.status === "ACTIVE") && b.firmStatus !== "PAYMENT_HOLD";
  const ownerCard = canPortal && cardButton && !nothingOwed ? cardButton : null;
  const primary = portalButton ?? cardButton;
  // Review r1 N-1: the Owner is told to use Manage plan and billing only where no card button of its own is shown.
  const hint = portalButton && !ownerCard ? HINT.owner : HINT.admin;
  const seatsPct = b.seatsLimit ? Math.min(100, Math.round((b.seatsUsed / b.seatsLimit) * 100)) : null;
  const cardOnFile = b.cardOnFile === true ? "On file" : b.cardOnFile === false ? "Not on file" : null;   // null: not known (Stripe unreachable), no claim
  const StatusIcon = STATUS_ICON[status.tone];

  return (
    <TooltipProvider delayDuration={250}>
      <Header actions={primary} />
      {noSub ? <Notice tone="info" className="mb-4"><span data-card-no-subscription>{WORDS.cardNoSubscription}</span></Notice>
        : returning ? (done ? <Notice tone="ok" title="Card saved" className="mb-4">Stripe confirmed your card.</Notice>
        : <Notice tone={slow ? "warn" : "info"} className="mb-4"><span data-billing-checking>{slow ? WORDS.slow : WORDS.checking}</span></Notice>) : null}
      {trialBack && !(trialDone && !trialSaid) ? (trialSaid ? <Notice tone="ok" className="mb-4"><span data-trial-started>{WORDS.trialStarted}</span></Notice>
        : <Notice tone={slow ? "warn" : "info"} className="mb-4"><span data-trial-checking>{slow ? WORDS.slow : WORDS.checking}</span></Notice>) : null}
      {b.trialToStart && (!trialBack || slow) ? <section aria-labelledby="pf5s-trial" className={`${CARD} mb-4 md:mb-6`} data-trial-start>
        <h2 id="pf5s-trial" className={CARD_TITLE}>{WORDS.trialTitle}</h2>
        <p className="mt-1 text-sm text-text-muted">{trialToStartLine(b)} <strong className="font-medium text-text">{WORDS.trialNoCard}</strong></p>
        {b.trialDaysLeft === 0 ? <p className="mt-2 text-sm text-text-muted" data-trial-passed>{WORDS.trialPassed}</p>   /* breaker m3: no button bound to be refused */
          : isCard ? (standIn ? <div className="mt-3 flex flex-col gap-2" data-trial-stand-in>
            <p className="text-sm text-text-muted">{WORDS.trialStandIn}</p>
            <div><Button onClick={() => void finishStandIn()} busy={leaving === "trial"} disabled={!!leaving} data-trial-stand-in-finish>{WORDS.trialStandInButton}</Button></div>
          </div>
          : <div className="mt-3"><Button onClick={() => void toTrial()} busy={leaving === "trial"} disabled={!!leaving} data-trial-start-button>{WORDS.trialButton}</Button></div>)
          : <p className="mt-2 text-sm text-text-muted" data-trial-owner>{WORDS.trialOwner}</p>}
      </section> : null}
      {!b.billingAvailable ? <Notice tone="warn" title="Card details may be out of date" className="mb-4">We could not reach our payment provider. Reload the page in a few minutes.</Notice> : null}
      {stripeError ? <div ref={errorBox} tabIndex={-1} className="mb-4 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"><Notice tone="danger"><span data-stripe-error>{stripeError}</span></Notice></div> : null}
      <div className="flex flex-col gap-4 md:gap-6" data-billing-cards>
      <section aria-labelledby="pf5s-plan" className={CARD} data-billing-summary>
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="pf5s-plan" className={CARD_TITLE}>{b.plan.name} plan</h2>
              <Tooltip><TooltipTrigger asChild><span tabIndex={0} className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"><Pill tone={status.tone} className="h-6 rounded-full px-2 font-semibold">{StatusIcon ? <StatusIcon className="size-3.5" aria-hidden /> : null}<span data-billing-status={b.status}>{status.label}</span></Pill></span></TooltipTrigger><TooltipContent data-status-tip>{status.tip}</TooltipContent></Tooltip>
            </div>
            {trial ? <p className="mt-1 text-sm text-text-muted" data-trial-line>{trial.text}{trial.next ? <> <strong className="font-medium text-text">{trial.next}</strong></> : null}</p> : null}
          </div>
          {changeOpen || ownerCard ? <div className="flex shrink-0 flex-wrap items-center gap-2" data-plan-actions>{changeOpen}{ownerCard}</div> : null}
        </div>
        {b.hold ? <p className="mt-3 text-sm text-text-danger" data-billing-hold>On hold since {day(b.hold.since)} ({b.hold.reason === "payment needed" ? "payment needed" : "business address needed"}). Your firm's data is kept until {day(b.hold.deletionDate)}.</p> : null}
        <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-[10rem_1fr] sm:gap-y-3">
          {dates ? <><dt className="text-text-muted">Dates</dt><dd className="mb-2 sm:mb-0" data-billing-dates>{dates}</dd></> : null}
          <dt className="text-text-muted">Seats</dt>
          <dd className="mb-2 sm:mb-0"><Tooltip><TooltipTrigger asChild><span tabIndex={0} className="rounded-lg underline decoration-dotted underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring" data-billing-seats>{seatsLine(b)}</span></TooltipTrigger><TooltipContent>Active and suspended staff plus open invitations</TooltipContent></Tooltip>
            {seatsPct !== null ? <div className="mt-2 h-2 max-w-[280px] overflow-hidden rounded-full bg-border" aria-hidden data-seats-meter><div className="h-full rounded-full bg-primary" style={{ width: `${seatsPct}%` }} /></div> : null}</dd>
          {cardOnFile ? <><dt className="text-text-muted">Payment card</dt><dd data-billing-card={b.cardOnFile ? "on-file" : "not-on-file"}>{cardOnFile}</dd></> : null}
        </dl>
        {booked ? <p className="mt-4 rounded-lg bg-warn/15 px-3 py-2 text-sm" data-change-booked>{booked} <Button ref={withdrawButton} size="sm" variant="outline" className="ml-1" onClick={() => setWithdrawing("ask")} disabled={!!withdrawing} data-change-withdraw>Withdraw</Button></p> : null}
        {changeNote ? <div ref={noteBox} tabIndex={-1} className="mt-4 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"><Notice tone={changeNote.tone}><span data-change-note>{changeNote.text}</span></Notice></div> : null}
        {b.cardPayments === false ? <p className="mt-4 text-sm text-text-muted" data-card-payments-off>{b.cardPaymentsNote ?? WORDS.cardPaymentsOff}</p> : null}
        {changeOpen && off ? <p ref={offLine} tabIndex={-1} className="mt-4 rounded-lg text-xs text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-ring" data-change-off>{off}</p> : null}
        {portalButton || cardButton ? <p className="mt-4 text-xs text-text-muted" data-stripe-hint>{hint}</p> : null}{/* review I-2: no Stripe button, no Stripe hint */}
        {isCard && !isPortal ? <p className="mt-1 text-xs text-text-muted" data-admin-only>{WORDS.adminOnly}</p> : null}
      </section>

      {b.hold || b.cancelAtPeriodEnd ? <DownloadYourData deletionDate={b.hold?.deletionDate ?? null} /> : null}{/* PF-11s C4 (SA-2-38) */}
      <section aria-labelledby="pf5s-address-h" className={CARD} data-address-card>
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <h2 id="pf5s-address-h" className={CARD_TITLE}>Business address</h2>
            <p className="mt-1 text-sm text-text-muted">Printed on every invoice.</p>
          </div>
          <Button ref={editButton} variant="outline" className="shrink-0 self-start" onClick={(e) => { opener.current = e.currentTarget; setPanel({ then: null }); }} data-address-edit>{address ? "Edit address" : "Add address"}</Button>
        </div>
        {address ? <p className="mt-4 text-sm [overflow-wrap:anywhere]" data-address-shown>{addressLines(address).map((l, i) => <React.Fragment key={i}>{i ? <br /> : null}{l}</React.Fragment>)}<br />Canada</p>
          : <p className="mt-4 text-sm text-text-muted" data-address-missing>Not added yet. {WORDS.addressNeeded}</p>}
        {savedNote ? <Notice tone={savedNote.tone} className="mt-3"><span data-address-saved>{savedNote.text}</span></Notice> : null}
      </section>
      {/* SA4-TAXNUM: its own file draws the section; this card gives it the page's card look (UI-7). */}
      {/* Review r1 I-1: the section draws nothing where tax numbers are not asked (a firm outside Canada): then no empty card. */}
      {b.taxNumbers?.asked ? <div className={`${CARD} [&>section]:mt-0 [&_#sa4-tax-h]:font-heading [&_#sa4-tax-h]:text-lg`} data-tax-card><TaxNumbersSection t={b.taxNumbers} canEdit={isPortal} onSaved={reread} /></div> : null}
      {invoices ? <InvoiceList first={firstInvoice(b)} /> : null}
      </div>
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
  const invoices = me.keys.includes(KEY.invoices);
  useInvoices(invoices);   // started with the plan read, not after it
  return me.keys.includes(KEY.view) ? <Summary invoices={invoices} /> : (
    <>
      <Header />
      <p className="mb-4 text-sm text-text-muted" data-billing-no-view>{WORDS.noView}</p>
      {invoices ? <InvoiceList first={null} /> : null}
    </>
  );
}

export function BillingPage() {
  // UI-7: the trail is unchanged here ("Settings › Plan and billing"); §13 G8's parents-only trail ("Settings") is the
  // frame's (UI-1b), since PlatformFrame adds the page's own crumb (nav-config pageCrumb) to every page.
  return (
    <PlatformFrame crumbs={[{ label: "Plan and billing" }]}>
      <Body />
    </PlatformFrame>
  );
}
