// IR-12 (concept screens/IR-12 §4, §5; board design/layout.html 1): the landing page at `/` for a signed-out visitor.
// Static (BR-3): no /api/ call, so it opens when the API is down. Every product sentence comes from claims.ts (BR-2).
// One filled button in view (BIC-11): the hero's Start free trial; the header's is outlined. BR-8's demo link is not here:
// Lead 52 (7 Dec) ships IR-12 without it; it is added with one constant when IR-1's switch lands.
import * as React from "react";
import { Link } from "react-router-dom";
import { APP_NAME, Frame, useWhere } from "@/components/frame";
import { PublicFooter } from "@/components/public-footer";   // IR-13
import { buttonVariants } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { CARDS, DATA, HERO, START } from "./claims";

function Place() { useWhere([], null); return null; }

export function FrontDoorPage() {
  React.useEffect(() => { document.title = "ExpatReady · Practice software for Canadian immigration firms"; return () => { document.title = APP_NAME; }; }, []);   // review I2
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
        <p id="door-notes" className="mx-auto max-w-5xl px-4 pt-3 text-xs text-text-muted">1 {CARDS.find((c) => c.note)?.note}</p>
      </div>
      <PublicFooter />
    </Frame>
  );
}
