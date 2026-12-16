// IR-8 (BR-8; concept product/screens/IR-8/concept.md §4 board B): the public /trust page. No sign-in; it reads only
// claims.ts (and PL-5's subprocessors list); its one read is PL-14's "By the numbers" strip, the open coverage read of the
// published releases (GET /api/public/coverage, IR-14), and no other route (PL-8: live status is on /status). "As of" is the claims file's own date.
import * as React from "react";
import { Link } from "react-router-dom";
import { Frame, useWhere } from "@/components/frame";
import { AS_OF, CLAIMS } from "./claims";
import { Banner, CardShell, Lines, SecurityCard, SubprocessorsCard } from "./parts";
import { WORDS } from "./contract";
import { ProofNumbers } from "./proof-numbers";

function Place() { useWhere([{ label: "Trust" }], null); return null; }

export function PublicTrustPage() {
  React.useEffect(() => { document.title = "Trust · ExpatReady"; }, []);
  return (
    // QA-1130: the logo is a link to the public front door, as on every other outside page with a home.
    <Frame area="outside" title="Trust" home="/">
      <Place />
      <section aria-labelledby="trust-h" className="mx-auto mt-6 max-w-5xl" data-public-trust>
        <h1 id="trust-h" className="text-2xl font-semibold">{WORDS.title}</h1>
        <p className="mb-3 mt-1 text-sm text-text-muted">{WORDS.publicSubtitle}</p>
        <Banner />
        <ProofNumbers />
        <div className="grid gap-4 md:grid-cols-2">
          {CLAIMS.filter((c) => c.public).map((c) => (
            <CardShell key={c.id} card={c} sentence={c.publicSentence} id={`pub-${c.id}`}>
              <Lines card={c} pub />
              {c.id === "walls" ? <p className="mt-2 text-xs text-text-muted">A signed-in firm can run the live check on its own Trust page.</p> : null}
              <p className="mt-2 text-xs text-text-muted" data-trust-counsel>{c.counsel}</p>
            </CardShell>
          ))}
        </div>
        <SecurityCard />
        <SubprocessorsCard />
        <p className="mt-6 text-sm text-text-muted" data-trust-asof>Plan names and prices: <Link className="text-text-link underline" to="/pricing">Pricing</Link>. Whether each part of ExpatReady is working now: <Link className="text-text-link underline" to="/status" data-trust-status-link>Status</Link>. As of {AS_OF}.</p>
      </section>
    </Frame>
  );
}
