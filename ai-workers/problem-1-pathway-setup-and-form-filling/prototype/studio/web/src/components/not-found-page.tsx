// IR-12 BR-6 (concept screens/IR-12 §3; board 2-3): one not-found page for every unknown address. It shows the address asked,
// one sentence, and one way on: signed out → the home page (filled) and Sign in; signed in → "Go to your home" (BR-1's
// target). Inside an area (Content, Cases, Clients) the same body with the area's own way back (`back`).
import * as React from "react";
import { Link, useLocation } from "react-router-dom";
import { APP_NAME, Frame, useWhere } from "@/components/frame";
import { PublicFooter } from "@/components/public-footer";
import { buttonVariants } from "@/components/ui/controls";
import { homePageHref } from "@/modules/front-door/root";
import { useRootTarget } from "@/modules/front-door/target";

export function NotFoundBody({ back }: { back?: { to: string; label: string } }) {
  const loc = useLocation();
  const mine = useRootTarget();
  React.useEffect(() => { document.title = "Page not found · ExpatReady"; return () => { document.title = APP_NAME; }; }, []);   // review I2: leaving gives the tab back its name
  const fill = buttonVariants({ variant: "default", size: "lg" }), out = buttonVariants({ variant: "outline", size: "lg" });
  return (
    <section aria-labelledby="nf-h" className="mx-auto my-12 max-w-xl px-6 text-center" data-not-found>
      <h1 id="nf-h" className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-2"><code className="break-all rounded bg-surface px-1.5 py-0.5 text-sm" data-not-found-address>{loc.pathname}</code></p>
      <p className="mt-2 text-sm text-text-muted">It may have moved, or the link may be old.</p>
      <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
        {back ? <Link to={back.to} className={fill} data-not-found-back>{back.label}</Link>
          : mine ? <Link to={mine} className={fill} data-not-found-home>Go to your home</Link>
            : <><Link to={homePageHref()} className={fill} data-not-found-home>Go to the home page</Link><Link to="/home" className={out} data-not-found-sign-in>Sign in</Link></>}
      </div>
    </section>
  );
}

// BK-3: the line names the place without repeating the notice's "Page not found" (as Content's own "No such page").
function Place() { useWhere([{ label: "No such page" }], null); return null; }

/** BR-6: the top route table's last route: an address no area knows, in the public frame with the site footer. */
export function NotFoundPage() {
  return <Frame area="outside" title="ExpatReady" home={homePageHref()}><Place /><NotFoundBody /><PublicFooter /></Frame>;
}
