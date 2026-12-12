// PL-14 (R1.80; CR-831, production-look research G14): the Trust page's "By the numbers" strip. Its numbers are generated,
// never typed: they come from IR-14's one open read of the published releases (GET /api/public/coverage, the same query
// the Coverage page uses), so a newly published program raises them with no code change. P-170: the fee count is of fee
// lines with an official citation (canada.ca address, page, IRCC's words, date read). The same numbers print as markdown
// for the pitch with tools/proof-numbers.ts. This file holds no digit in its words (tests/check_pl14_proof_numbers_browser.ts scans it).
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Pill } from "@/components/ui/controls";
import { coverageQuery } from "../../front-door/coverage-page";
import { PROOF_KEYS as KEYS, proofWord, type ProofKey } from "./proof-words";


/** P-170: the figures whose values can be Sample, and the read's count of the Sample ones (fee lines count only cited lines). */
const SAMPLE_OF: Partial<Record<ProofKey, "sample_programs" | "sample_editions">> = { programs: "sample_programs", editions: "sample_editions" };

export function ProofNumbers() {
  const q = useQuery(coverageQuery);
  return (
    <section aria-labelledby="proof-h" className="mb-4 min-w-0 rounded-xl border border-border bg-surface-raised p-4 shadow-sm [overflow-wrap:anywhere]" data-proof-numbers>
      <h2 id="proof-h" className="text-lg font-semibold">By the numbers</h2>
      {q.isPending ? (
        <div role="status" aria-label="Loading the numbers" className="mt-3 grid gap-3 sm:grid-cols-3" data-proof-loading>{KEYS.map((k) => <Skeleton key={k} className="h-16 rounded-lg" />)}</div>
      ) : q.isError ? (
        <p className="mt-2 text-sm text-text-muted" data-proof-error>The numbers could not be loaded just now. <Link className="text-text-link underline" to="/coverage">See what is covered</Link>.</p>
      ) : (
        <>
          <dl className="mt-3 grid gap-3 sm:grid-cols-3">
            {KEYS.map((k) => { const sk = SAMPLE_OF[k]; return (
              <div key={k} className="flex min-w-0 flex-col-reverse justify-end rounded-lg border border-border px-3 py-2" data-proof={k}>
                <dt className="text-sm text-text-muted">{proofWord(k, q.data[k])}</dt>
                <dd className="flex flex-wrap items-center gap-2"><span className="text-2xl font-semibold" data-proof-value>{q.data[k].toLocaleString("en-CA")}</span>
                  {sk && q.data[sk] ? <Pill tone="warn" className="max-w-full whitespace-normal"><span data-proof-sample>Sample: {q.data[sk].toLocaleString("en-CA")} without an official source</span></Pill> : null}</dd>
              </div>
            ); })}
          </dl>
          <p className="mt-2 text-xs text-text-muted" data-proof-basis>
            Counted each time this page opens, never typed by hand: programs and form editions from the published configuration releases; fee lines from the fee table, for the published combinations only, each with its canada.ca page, IRCC's words and the date read. A program or form edition marked Sample is shown for illustration until its release carries an official source; fee amounts stay Sample until the immigration expert confirms them. <Link className="text-text-link underline" to="/coverage" data-proof-coverage-link>See what is covered</Link>.
          </p>
        </>
      )}
    </section>
  );
}
