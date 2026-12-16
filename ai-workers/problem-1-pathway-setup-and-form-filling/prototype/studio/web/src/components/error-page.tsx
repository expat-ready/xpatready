// IR-12 BR-7 (concept screens/IR-12 §3; board 4): TabBoundary's body, on every route. Plain words, Reload (filled), a way
// home, and a reference line (time and address) to quote to support; never a stack or a message from the code. Sending the
// error to our logs is Not built (no client error endpoint).
import * as React from "react";
import { APP_NAME } from "@/components/frame";
import { Button, buttonVariants } from "@/components/ui/controls";
import { homePageHref, referenceOf } from "@/modules/front-door/root";

/** Rendered by TabBoundary outside the failed page's own context, so it reads the target from plain props and uses <a>. */
export function ErrorPage({ at, home }: { at: string; home: string | null }) {
  const [when] = React.useState(() => new Date().toISOString().slice(0, 19).replace("T", " "));
  React.useEffect(() => { document.title = "This page could not be shown · ExpatReady"; return () => { document.title = APP_NAME; }; }, []);   // break m3
  return (
    <main className="mx-auto my-12 max-w-[36rem] rounded-xl border border-border bg-surface-raised p-6 text-center" data-ws-failed data-error-page>
      <h1 className="text-lg font-semibold">This page could not be shown</h1>
      <p className="mt-2 text-sm text-text-muted">Something went wrong on this page only; your other open items are as you left them.</p>
      <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
        <Button size="lg" onClick={() => window.location.reload()} data-error-reload>Reload</Button>
        <a href={home ?? homePageHref()} className={buttonVariants({ variant: "outline", size: "lg" })} data-error-home>{home ? "Go to your home" : "Go to the home page"}</a>
      </div>
      <p className="mt-4 text-xs text-text-muted" data-error-reference>Reference: {when} UTC · {referenceOf(at)} (quote this to support)</p>
    </main>
  );
}
