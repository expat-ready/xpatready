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
import { PROOF_KEYS as KEYS, proofWord } from "./proof-words";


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
            {KEYS.map((k) => (
              <div key={k} className="flex min-w-0 flex-col-reverse justify-end rounded-lg border border-border px-3 py-2" data-proof={k}>
                <dt className="text-sm text-text-muted">{proofWord(k, q.data[k])}</dt>
                <dd className="flex flex-wrap items-center gap-2"><span className="text-2xl font-semibold" data-proof-value>{q.data[k].toLocaleString("en-CA")}</span>
                  {k === "editions" && q.data.sample_editions ? <Pill tone="warn" className="max-w-full whitespace-normal" title="Their releases do not carry each form's official source yet"><span data-proof-sample>Sample: {q.data.sample_editions.toLocaleString("en-CA")} without an official source</span></Pill> : null}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs text-text-muted" data-proof-basis>
            Counted each time this page opens, never typed by hand: programs and form editions from the published configuration releases; fee lines from the fee table, for the published combinations only, each with its canada.ca page, IRCC's words and the date read. A form edition marked Sample is shown for illustration until its release carries the form's official source; fee amounts stay Sample until the immigration expert confirms them. <Link className="text-text-link underline" to="/coverage" data-proof-coverage-link>See what is covered</Link>.
          </p>
        </>
      )}
    </section>
  );
}
