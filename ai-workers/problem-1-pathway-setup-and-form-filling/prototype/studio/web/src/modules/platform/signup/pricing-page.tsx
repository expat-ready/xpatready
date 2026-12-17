// PF-5s part 1, S1 Pricing (concept pf-5s-saas r2 §4 S1, BR-1, §5, §7b m1/m2): our page reading Stripe's prices through
// GET /api/public/plans (G1). Active plans only; a Monthly / Yearly switch; "No card needed"; one filled button (the
// middle plan), the others outlined; each opens Sign up with that plan and period carried. Prices unavailable → the plans
// show without a price, never an invented one. Monthly prices: the founder's (P-1044); yearly prices Sample.
// PL-3 (G12): each card's "What's included" is read from the plan table (seats, trial and its platform_plan_limit rows,
// never typed); a trust strip links to the public Trust page; five questions; claims only from pricing-claims.ts. Plan
// names show without "(Sample)": the page's Sample data ribbon and its lead line label them (IR-2a).
// PL-12 (CR-356): one offer line under the plans, "Bring your clients: CSV import of clients and open matters." (OFFER).
// PRICING-APPLY (P-1044, founder 17 Dec, Option B): four bands (Solo, up to 4, up to 10, above 10 users), each with its
// prepared-application allowance and overage price from the plan table (pricing-included.ts). The monthly prices are the
// founder's, so the lead line no longer calls prices Sample; the yearly prices are not decided and carry "Sample" on
// each card (hidden while recording, P-1019, like the page's other Sample words).
import * as React from "react";
import { PublicFooter } from "@/components/public-footer";   // IR-13
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Frame, useWhere } from "@/components/frame";
import { buttonVariants, Notice } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { call, money, Plans, type Period, type Problem } from "./api";
import { COUNSEL, FAQ, OFFER, STRIP, TRUST_PATH } from "./pricing-claims";
import { included, limitsSample, plainPlanName } from "./pricing-included";
import { HelpTip } from "@/modules/platform/help/help-tip";   // PL-9: the "?" beside this step
import { useRecording } from "@/lib/demo-chrome";   // IR-1: no Sample word while recording (P-1019)

function Place() { useWhere([{ label: "Pricing" }], null); return null; }

export function PricingPage() {
  const [period, setPeriod] = React.useState<Period>("MONTHLY");
  const recording = useRecording();
  const yearlySample = period === "YEARLY" && !recording;   // PRICING-APPLY: yearly prices are not decided (P-1044)
  const q = useQuery({ queryKey: ["public", "plans"], retry: false, gcTime: 0, refetchOnWindowFocus: false, queryFn: async () => Plans.parse(await call("plans")) });
  React.useEffect(() => { document.title = "Pricing · ExpatReady"; }, []);
  const plans = q.data?.plans ?? [];
  const middle = Math.floor((plans.length - 1) / 2);
  return (
    <Frame area="outside" title="Pricing">
      <Place />
      <section aria-labelledby="pricing-h" className="mx-auto mt-6 max-w-5xl" data-pricing>
        <div className="flex items-center gap-1"><h1 id="pricing-h" className="text-2xl font-semibold">Plans for immigration firms</h1><HelpTip id="pricing" /></div>
        <p className="mt-1 text-sm text-text-muted">No card needed.{plans.length && plans.every((p) => p.trialDays > 0) ? " Every plan starts with a free trial." : ""}{yearlySample ? " Yearly prices are Sample: not decided yet." : ""}</p>
        <fieldset className="mt-4 inline-flex rounded-lg border border-border p-1" data-period>
          <legend className="sr-only">Billing period</legend>
          {(["MONTHLY", "YEARLY"] as const).map((p) => (
            <label key={p} className={cn("flex min-h-9 cursor-pointer items-center rounded-lg px-4 text-sm has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50", period === p ? "bg-primary text-primary-foreground" : "text-text")}>
              <input type="radio" name="period" value={p} checked={period === p} onChange={() => setPeriod(p)} className="sr-only" />{p === "MONTHLY" ? "Monthly" : "Yearly"}
            </label>
          ))}
        </fieldset>
        {q.isPending ? <p role="status" className="mt-6 text-sm text-text-muted">Loading the plans…</p>
          : q.isError ? <Notice tone="danger" title="Plans could not be loaded" className="mt-6">{(q.error as unknown as Problem).detail ?? "Please try again later."}</Notice>
            : <>
              {!q.data.pricesAvailable || plans.every((p) => !p.monthly && !p.yearly) ? <Notice tone="warn" title="Prices unavailable" className="mt-6"><span data-prices-unavailable>We could not read the prices just now. You can still start a free trial; the price shows on your plan before any payment.</span></Notice> : null}
              <ul className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {plans.map((p, i) => {
                  const price = money(period === "YEARLY" ? p.yearly : p.monthly);
                  return (
                    <li key={p.code} className="flex flex-col rounded-xl border border-border bg-surface-raised p-5 shadow-sm" data-plan={p.code}>
                      <h2 className="text-base font-semibold">{plainPlanName(p.name)}</h2>
                      {price ? <p className="mt-2"><span className="text-2xl font-semibold" data-price>{price}</span> <span className="text-sm text-text-muted">per {period === "YEARLY" ? "year" : "month"}, CAD</span>{yearlySample ? <span className="ml-1 text-xs text-text-muted" data-price-sample> (Sample)</span> : null}</p>
                        : <p className="mt-2 text-sm text-text-muted" data-price-missing>Price not shown</p>}
                      {price ? <p className="text-xs text-text-muted">{q.data.taxNote}</p> : null}
                      <h3 className="mt-3 text-sm font-semibold">What's included</h3>
                      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm" data-included={p.code}>
                        {included(p).map((it) => <li key={it.key} data-included-item={it.key}>{it.words}</li>)}
                      </ul>
                      {/* QA-742: 0 days = no trial (SA-3-46): no trial line and no "free trial" on the button */}
                      {p.trialDays > 0 ? <p className="mt-2 text-sm text-text-muted" data-trial>{p.trialDays}-day free trial · no card needed</p> : null}
                      <Link to={`/sign-up?plan=${encodeURIComponent(p.code)}&period=${period}`} className={cn(buttonVariants({ variant: i === middle ? "default" : "outline", size: "lg" }), "mt-5")} data-start={p.code}>{p.trialDays > 0 ? "Start free trial" : "Sign up"}</Link>
                    </li>
                  );
                })}
              </ul>
              {/* Review r1 I2: the limits P-1044 did not set are Sample (hidden while recording, P-1019) */}
              {limitsSample(recording) ? <p className="mt-3 text-xs text-text-muted" data-limits-sample>{limitsSample(recording)}</p> : null}
              <div className="mt-6 space-y-6" data-pricing-proof>
              {/* PL-12 (CR-356): the offer line, from the claims file (no setup time: Sample until the founder states one) */}
              {OFFER.map((o) => <p key={o.id} className="text-sm" data-offer={o.id}><span className="font-semibold">{o.title}:</span> {o.text}</p>)}
              <section aria-labelledby="pricing-trust-h" className="rounded-xl border border-border bg-surface p-4" data-trust-strip>
                <h2 id="pricing-trust-h" className="sr-only">How we protect your firm's data</h2>
                <ul className="grid gap-4 text-sm md:grid-cols-3">
                  {STRIP.map((c) => (
                    <li key={c.id} data-trust-item={c.id}>
                      <Link className="font-semibold text-text-link underline" to={TRUST_PATH} data-trust-link={c.id}>{c.title}</Link>
                      <p className="mt-1 text-text-muted">{c.text}</p>
                    </li>
                  ))}
                </ul>
              </section>
              <section aria-labelledby="pricing-faq-h" data-faq>
                <h2 id="pricing-faq-h" className="text-base font-semibold">Questions</h2>
                <dl className="mt-2 grid gap-4 text-sm md:grid-cols-2">
                  {FAQ.map((f) => (
                    <div key={f.id} data-faq-item={f.id}>
                      <dt className="font-semibold">{f.title}</dt>
                      <dd className="mt-1 text-text-muted">{f.text}{f.legal ? <span className="block text-xs" data-counsel> {COUNSEL}</span> : null}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              </div>
            </>}
        <p className="mt-6 text-sm">Already have an account? <Link className="text-text-link underline" to="/account">Sign in</Link></p>
        <p className="mt-2 text-sm"><Link className="text-text-link underline" to="/trust" data-pricing-trust>How we protect your data</Link></p>
      </section>
      <PublicFooter />
    </Frame>
  );
}
