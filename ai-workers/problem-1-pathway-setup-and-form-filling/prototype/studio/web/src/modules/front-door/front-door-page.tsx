// IR-12 (concept screens/IR-12 §4, §5; board design/layout.html 1): the landing page at `/` for a signed-out visitor.
// Static (BR-3): no /api/ call, so it opens when the API is down. Every product sentence comes from claims.ts (BR-2).
// One filled button in view (BIC-11): the hero's Start free trial; the header's is outlined.
import * as React from "react";
import { Link } from "react-router-dom";
import { Frame, useWhere } from "@/components/frame";
import { buttonVariants } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { CARDS, DATA, HERO, START } from "./claims";
import { DEMO_DOOR } from "./root";

function Place() { useWhere([], null); return null; }

/** BR-8: the demo link shows only where the demo chrome shows (IR-1's switch); until IR-1 lands it reads the same local
 *  check the pill uses today. */
export function demoChromeShown(): boolean {
  return typeof window !== "undefined" && /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);
}

export function FrontDoorPage() {
  React.useEffect(() => { document.title = "ExpatReady · Practice software for Canadian immigration firms"; }, []);
  const out = cn(buttonVariants({ variant: "outline", size: "lg" }));
  const fill = cn(buttonVariants({ variant: "default", size: "lg" }));
  return (
    <Frame area="outside" title="ExpatReady" controls={<nav aria-label="Front door" className="flex items-center gap-3 text-sm">
      <Link to="/pricing" className="text-text-link hover:underline" data-door-pricing>Pricing</Link>
      <Link to="/home" className="text-text-link hover:underline" data-door-sign-in>Sign in</Link>
      <Link to="/sign-up" className={cn(buttonVariants({ variant: "outline", size: "sm" }))} data-door-trial="header">Start free trial</Link>
    </nav>}>
      <Place />
      <div data-front-door>
        <section aria-labelledby="door-h" className="mx-auto max-w-3xl px-4 pb-10 pt-12 text-center">
          <h1 id="door-h" className="text-2xl font-semibold">{HERO.title}</h1>
          <p className="mt-3 text-base text-text-muted">{HERO.words}</p>
          <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/sign-up" className={fill} data-door-trial="hero">Start free trial</Link>
            <Link to="/pricing" className={out}>See pricing</Link>
          </div>
          <p className="mt-2 text-xs text-text-muted">{START.words}</p>
        </section>
        <ul className="mx-auto grid max-w-5xl gap-4 px-4 pb-8 md:grid-cols-2" aria-label="What ExpatReady does">
          {CARDS.map((c) => <li key={c.id} className="rounded-xl border border-border bg-surface-raised p-5" data-door-card={c.id}>
            <h2 className="text-base font-semibold">{c.title}</h2>
            <p className="mt-1.5 text-sm text-text-muted">{c.words}{c.note ? <sup><a href="#door-notes" aria-label="Note 1">1</a></sup> : null}</p>
          </li>)}
        </ul>
        <section aria-labelledby="door-data" className="mx-auto mb-8 flex max-w-5xl flex-col gap-1 rounded-xl bg-surface px-5 py-4 sm:flex-row sm:items-center sm:gap-4" data-door-data>
          <h2 id="door-data" className="text-sm font-semibold">{DATA.title}</h2>
          <p className="text-xs text-text-muted">{DATA.words} {DATA.note}</p>
        </section>
        <section aria-labelledby="door-try" className="border-t border-border px-4 py-8 text-center">
          <h2 id="door-try" className="text-xl font-semibold">{START.title}</h2>
          <Link to="/sign-up" className={cn(out, "mt-4")} data-door-trial="band">Start free trial</Link>
        </section>
        {demoChromeShown() ? <p className="pb-3 text-center text-xs text-text-muted"><Link to={DEMO_DOOR} className="text-text-link underline" data-door-demo>Demo: choose a simulated person</Link></p> : null}
        <p id="door-notes" className="border-t border-border px-4 py-3 text-xs text-text-muted">1 {CARDS.find((c) => c.note)?.note}</p>
      </div>
    </Frame>
  );
}
