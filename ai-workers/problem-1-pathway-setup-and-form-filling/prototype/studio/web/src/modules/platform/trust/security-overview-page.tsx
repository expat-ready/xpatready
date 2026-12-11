// PL-5 (R1.80): the public security overview, /trust/security. One page a buyer can print or save as PDF from the browser
// (no PDF package): the public Trust cards from claims.ts, the SOC 2 line, the security contact and the subprocessors.
// Like /trust it needs no sign-in and calls no route. security.txt's Policy points here.
import * as React from "react";
import { Link } from "react-router-dom";
import { Frame, useWhere } from "@/components/frame";
import { Button } from "@/components/ui/controls";
import { AS_OF, CLAIMS } from "./claims";
import { SUBPROCESSORS_AS_OF } from "../../../../../api/src/platform/trust/subprocessors.ts";
import { Banner, CardShell, Lines, SecurityCard, SubprocessorsCard } from "./parts";

function Place() { useWhere([{ label: "Trust", to: "/trust" }, { label: "Security overview" }], null); return null; }

export function SecurityOverviewPage() {
  React.useEffect(() => { document.title = "Security overview · ExpatReady"; window.scrollTo(0, 0); }, []);
  return (
    <Frame area="outside" title="Security overview">
      <Place />
      {/* In print the app's sticky header would sit over the content of every page after the first (breaker M3). */}
      <style>{"@media print { [data-app-name] { position: static !important; } }"}</style>
      <article aria-labelledby="sec-h" className="mx-auto mt-6 max-w-4xl" data-security-overview>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 id="sec-h" className="text-2xl font-semibold">Security overview</h1>
            <p className="mt-1 text-sm text-text-muted" data-security-dates>How ExpatReady protects an immigration firm's data, on one page. Proof statuses as of {AS_OF}; subprocessors and SOC 2 as of {SUBPROCESSORS_AS_OF}.</p>
          </div>
          <Button className="print:hidden" onClick={() => window.print()} data-security-print>Print or save as PDF</Button>
        </div>
        <div className="mt-3"><Banner /></div>
        <SecurityCard overviewLink={false} title="Certification and security contact" />
        <div className="mt-4 grid gap-4 md:grid-cols-2 print:grid-cols-2">
          {CLAIMS.filter((c) => c.public).map((c) => (
            <CardShell key={c.id} card={c} sentence={c.publicSentence} id={`sec-${c.id}`}>
              <Lines card={c} pub />
              <p className="mt-2 text-xs text-text-muted" data-trust-counsel>{c.counsel}</p>
            </CardShell>
          ))}
        </div>
        <SubprocessorsCard headingId="sec-subprocessors" />
        <p className="mt-6 text-sm text-text-muted print:hidden"><Link className="text-text-link underline" to="/trust">Back to Trust</Link></p>
      </article>
    </Frame>
  );
}
