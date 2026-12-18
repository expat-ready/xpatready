// R1.91-2 (concept PF-5s concept-change-plan r2, approved by the Lead 3 Dec): the Change plan side panel on Plan and
// billing. The Owner picks a period (it starts on the firm's own, Q3) and an active plan (SA-2-22); the panel asks PF-16's
// preview and shows what happens and what it costs before Confirm is offered (BR-3); Confirm sends the preview's own date,
// kind and amount (BR-4), and a stale answer previews again. A lower plan's conflicts are listed and block (BR-5). Money
// failures say nothing changed (BR-8). Wording Sample; tax and refund readings Unconfirmed: no counsel.
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Notice, Panel } from "@/components/ui/controls";
import { ErrorSummary, PanelGroup } from "@/components/ui/form-panel";   // UI-8b: the panel pattern of Open a case
import { staffApi, StaffApiError, useStaffToken } from "../session";
import { money } from "./billing-contract";
import { Changed, CHANGE_WORDS, choice, confirmLabel, plainName, Plans, Preview, priceWords, whatHappens, yearly, type Period } from "./plan-change-contract";

/** Break m3: a radio group takes one Tab stop and moves with the arrow keys (WAI-ARIA radio group), skipping disabled choices. */
function arrows(e: React.KeyboardEvent<HTMLElement>) {
  if (!["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(e.key)) return;
  const all = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=radio]:not([disabled])"));
  const at = all.indexOf(document.activeElement as HTMLButtonElement), step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
  const next = all[(at + step + all.length) % all.length];
  if (!next) return;
  e.preventDefault(); next.focus(); next.click();
}

const refusal = (e: unknown, fallback: string) => (e instanceof StaffApiError ? e.message : fallback);

export function PlanChangePanel({ open, onOpenChange, current, period: startPeriod, onDone, onCard, returnFocus }: {
  open: boolean; onOpenChange: (o: boolean) => void;
  current: { code: string; name: string }; period: Period | null;
  /** The change was made (or booked): the page re-reads our record and shows `words`. */
  onDone: (words: string) => void;
  /** BR-8: a declined card goes to the existing card hand-off. */
  onCard: () => void;
  returnFocus: () => HTMLElement | null }) {
  const token = useStaffToken();
  const [period, setPeriod] = React.useState<Period>(startPeriod ?? "month");
  const [plan, setPlan] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<{ text: string; card: boolean } | null>(null);
  const [stale, setStale] = React.useState(false);
  const [refused, setRefused] = React.useState(0);
  React.useEffect(() => { if (open) { setPeriod(startPeriod ?? "month"); setPlan(null); setError(null); setStale(false); } }, [open]);   // eslint-disable-line react-hooks/exhaustive-deps -- reset on each opening only

  const plans = useQuery({ queryKey: ["pf", "plans", "public", token], enabled: open, retry: false, queryFn: async () => {
    // The public pricing read refuses a staff token (403), so it is asked as the pricing page asks it: no token.
    const r = await fetch("/api/public/plans", { headers: { accept: "application/json" } });
    if (!r.ok) throw new Error(`plans ${r.status}`);
    return Plans.parse(await r.json());
  } });
  const preview = useQuery({ queryKey: ["pf", "billing", "change-preview", token, plan, period], enabled: open && !!plan, retry: false, gcTime: 0, staleTime: 0,
    queryFn: async () => Preview.parse(await staffApi("/platform/billing/change-plan/preview", { method: "POST", json: { plan, period } })) });
  const p = preview.data && preview.data.plan.code === plan && preview.data.period === period ? preview.data : null;
  const blocked = !!p && p.conflicts.length > 0;

  const pick = (code: string) => { setPlan(code); setError(null); setStale(false); };
  const switchPeriod = (to: Period) => { setPeriod(to); setPlan(null); setError(null); setStale(false); };
  const confirm = async () => {
    if (!p || busy || blocked) return;   // one press (BR-8)
    setBusy(true); setError(null); setStale(false);
    try {
      const r = Changed.parse(await staffApi("/platform/billing/change-plan", { method: "POST", json: { plan: p.plan.code, period: p.period, prorationDate: p.prorationDate, kind: p.kind, amountDueNowCents: p.amountDueNowCents } }));
      const name = plainName(p.plan.name), when = r.effectiveAt ?? p.effectiveAt;
      onDone(r.kind === "renewal" ? `Booked: ${name}, ${p.period === "month" ? "monthly" : "yearly"} from ${when ? new Date(when).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "the next renewal"}.`
        : `You're on ${name}, ${p.period === "month" ? "monthly" : "yearly"}.${r.chargedCents > 0 ? ` ${money(r.chargedCents, p.currency)} charged.` : ""}`);
    } catch (e) {
      const code = e instanceof StaffApiError ? e.problem.code : undefined;
      if (code === "PREVIEW_STALE") { setStale(true); void preview.refetch(); }   // BR-4: never charge a number not shown
      else { setError({ text: refusal(e, "We could not change your plan. Nothing was changed. Try again in a few minutes."), card: code === "PAYMENT_FAILED" }); setRefused((n) => n + 1); }
    } finally { setBusy(false); }
  };

  const list = plans.data?.plans ?? [];
  const cp = list.find((x) => x.code === current.code), cpPrice = startPeriod === "year" ? cp?.yearly : cp?.monthly;
  const fromYearly = cpPrice && startPeriod ? yearly(cpPrice.amountCents, startPeriod) : null;
  return (
    <Panel open={open} onOpenChange={onOpenChange} confirmClose={() => !busy} title="Change plan" description={CHANGE_WORDS.hint} returnFocus={returnFocus}
      footer={<><Button variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
        <Button onClick={confirm} busy={busy} disabled={!p || blocked || busy || preview.isFetching} data-change-confirm>{p ? confirmLabel(p) : "Confirm change"}</Button></>}>
      {/* UI-8b (§11.1, G21): a refused change says so at the top under "There is a problem", and focus moves there. */}
      {error ? <div className="mb-4"><ErrorSummary problems={[]} shown={refused}>
        <span className="text-text-danger" data-change-error>{error.text}</span>{error.card ? <div className="mt-2"><Button size="sm" variant="outline" onClick={onCard} data-change-card>Update card or pay</Button></div> : null}
      </ErrorSummary></div> : null}
      {/* UI-8b (§11.1): Period and Plan are bordered groups, each with one line of purpose. */}
      <PanelGroup name="period" legend="Period" purpose="How often you pay." className="mb-4">
        <div role="radiogroup" aria-label="Billing period" onKeyDown={arrows} className="inline-flex overflow-hidden rounded-lg border border-border">
          {(["month", "year"] as const).map((x) => (
            <button key={x} type="button" role="radio" aria-checked={period === x} tabIndex={period === x ? 0 : -1} disabled={busy} onClick={() => switchPeriod(x)} data-period={x}
              className={`px-4 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring ${period === x ? "bg-primary text-primary-foreground" : "bg-surface hover:bg-text/5"}`}>{x === "month" ? "Monthly" : "Yearly"}</button>
          ))}
        </div>
      </PanelGroup>

      <PanelGroup name="plan" legend="Plan" purpose="The plan to move to. Your current plan is marked." className="mb-4">
        {plans.isError ? <Notice tone="warn"><span data-plans-error>{CHANGE_WORDS.plansError}</span></Notice>
          : !plans.data ? <div role="status" aria-label="Loading plans" className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-text/5" />)}</div>
          : <>
            {!plans.data.pricesAvailable ? <Notice tone="warn" className="mb-2"><span data-prices-down>{CHANGE_WORDS.pricesDown}</span></Notice> : null}
            {list.length <= 1 ? <p className="text-sm text-text-muted" data-no-plans>{CHANGE_WORDS.noPlans}</p> : null}
            <div role="radiogroup" aria-label="Plan" onKeyDown={arrows} className="space-y-2">
              {list.map((x) => { const c = choice(x, period, { code: current.code, period: startPeriod }, plans.data.pricesAvailable), on = plan === x.code;
                const first = list.find((y) => choice(y, period, { code: current.code, period: startPeriod }, plans.data.pricesAvailable).pick)?.code; return (
                <button key={x.code} type="button" role="radio" aria-checked={on} aria-disabled={!c.pick} disabled={!c.pick || busy} tabIndex={on || (!plan && x.code === first) ? 0 : -1} onClick={() => pick(x.code)} data-plan={x.code}
                  className={`flex w-full items-start justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring ${on ? "border-2 border-primary" : "border-border"} ${c.pick ? "hover:bg-text/5" : "cursor-not-allowed bg-text/5 text-text-muted"}`}>
                  <span className="min-w-0 [overflow-wrap:anywhere]"><span className="font-medium">{x.name}</span>{c.note ? <span className="ml-2 text-xs" data-plan-note>{c.note}</span> : null}
                    <span className="block text-xs text-text-muted">{x.seatsLimit === null ? "Unlimited seats" : `${x.seatsLimit} ${x.seatsLimit === 1 ? "seat" : "seats"}`}</span></span>
                  <span className="shrink-0 text-right">{priceWords(c.price ?? (period === "month" ? x.monthly : x.yearly)) ? <>{priceWords(c.price ?? (period === "month" ? x.monthly : x.yearly))}<span className="block text-xs text-text-muted">+ tax</span></> : null}</span>
                </button>); })}
            </div>
          </>}
      </PanelGroup>

      <section aria-labelledby="pc-what" aria-live="polite" className="rounded-lg bg-text/5 p-3 text-sm" data-what-happens>
        <h3 id="pc-what" className="mb-1 font-semibold">What happens</h3>
        {!plan ? <p className="text-text-muted">{CHANGE_WORDS.pick}</p>
          : preview.isError ? <p className="text-text-danger" data-preview-error>{refusal(preview.error, "We couldn't work out the price. Try again.")}</p>
          : !p || preview.isFetching ? <p role="status" className="text-text-muted">{CHANGE_WORDS.working}</p>
          : <>
            {stale ? <Notice tone="warn" className="mb-2"><span data-stale>{CHANGE_WORDS.stale}</span></Notice> : null}
            {whatHappens(p, current, startPeriod, fromYearly, { from: cp?.seatsLimit ?? null, to: list.find((x) => x.code === p.plan.code)?.seatsLimit ?? null }).map((t, i) => <p key={i} className={i ? "mt-1" : ""} data-what-line>{t}</p>)}
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-text-muted">Due now</dt><dd data-due-now>{money(p.amountDueNowCents, p.currency)}</dd>
              <dt className="text-text-muted">Then</dt><dd data-then>{money(p.nextPriceCents, p.currency)} / {p.period}</dd>
            </dl>
            <p className="mt-2 text-xs text-text-muted">{p.taxNote}</p>
            {blocked ? <div className="mt-3 rounded-lg bg-danger/12 p-2 text-text-danger" data-conflicts>
              <p>{CHANGE_WORDS.conflicts}</p>
              <ul className="ml-5 list-disc">{p.conflicts.map((c) => <li key={c.metric} data-conflict={c.metric}>{c.words}</li>)}</ul>
              {p.conflicts.some((c) => c.metric === "seats") ? <a href="/settings/team" className="text-text-link underline">Open Team</a> : null}
            </div> : null}
          </>}
      </section>
    </Panel>
  );
}
