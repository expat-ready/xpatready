// IR-8: the parts both Trust pages draw from claims.ts (the banner, a card's head, its lines); PL-5: the subprocessors and
// security overview cards, from the API's one typed list.
import * as React from "react";
import { Pill } from "@/components/ui/controls";
import { Link } from "react-router-dom";
import { SECURITY, SUBPROCESSORS, SUBPROCESSORS_AS_OF } from "../../../../../api/src/platform/trust/subprocessors.ts";
import { BANNER, cardStatus, type ClaimCard, type ClaimStatus } from "./claims";

export const StatusPill = ({ status }: { status: ClaimStatus }) => (
  <Pill tone={status === "Proven" ? "ok" : "warn"} title={status === "Proven" ? "Proven: every line rests on a capability that works today" : "In progress: being finished before our first customer"}>
    <span data-trust-status={status}>{status}</span>
  </Pill>
);

export const Banner = () => (
  <div className="mb-4 rounded-lg border border-border border-l-4 border-l-primary bg-surface-raised px-4 py-3 text-sm" data-trust-banner>
    <b>{BANNER.lead}</b> Items marked <StatusPill status="In progress" /> are being finished before our first customer. {BANNER.counsel}
  </div>
);

export function CardShell({ card, sentence, children, id }: { card: ClaimCard; sentence: string; children: React.ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col rounded-xl border border-border bg-surface-raised p-4 shadow-sm [overflow-wrap:anywhere]" data-trust-card={card.id}>
      <h2 id={id} className="flex flex-wrap items-center gap-2 text-lg font-semibold">{card.title} <StatusPill status={cardStatus(card)} /></h2>
      <p className="mt-1 text-sm" data-trust-sentence>{sentence}</p>
      {children}
    </section>
  );
}

export const Lines = ({ card, pub }: { card: ClaimCard; pub?: boolean }) => (
  <ul className="mt-2 flex flex-col gap-1 text-sm">
    {card.lines.map((l) => (
      <li key={l.text} className="flex gap-2" data-trust-line={l.rows.join(" ")} data-trust-line-status={l.status}>
        <span aria-hidden className={l.status === "Proven" ? "text-text-ok" : "text-text-warn"}>{l.status === "Proven" ? "✓" : "…"}</span>
        <span>{pub ? l.publicText ?? l.text : l.text}<span className="sr-only"> ({l.status})</span></span>
      </li>
    ))}
  </ul>
);

// PL-5 (R1.80): the outside companies that can hold a firm's data, from the one typed list (api/src/platform/trust/subprocessors.ts).
export function SubprocessorsCard({ headingId = "pub-subprocessors" }: { headingId?: string }) {
  return (
    <section aria-labelledby={headingId} className="mt-4 min-w-0 rounded-xl border border-border bg-surface-raised p-4 shadow-sm [overflow-wrap:anywhere]" data-trust-subprocessors>
      <h2 id={headingId} className="text-lg font-semibold">Subprocessors</h2>
      <p className="mt-1 text-sm">The outside companies that can hold a firm's data, what each does and where the data is kept. As of {SUBPROCESSORS_AS_OF}.</p>
      <ul className="mt-3 flex flex-col divide-y divide-border text-sm">
        {SUBPROCESSORS.map((p) => (
          <li key={p.id} className="grid gap-1 py-2 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_minmax(0,14rem)] sm:gap-3" data-subprocessor={p.id}>
            <b>{p.name}</b>
            <span>{p.purpose}<span className="block text-xs text-text-muted">{p.when}</span></span>
            <span data-subprocessor-location><span className="block text-xs text-text-muted">Data location</span>{p.location}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-text-muted" data-trust-counsel>{SECURITY.counsel}</p>
    </section>
  );
}

// PL-5 (R1.80): the security overview card: the SOC 2 line with its date, how to report a security issue, the overview page.
export function SecurityCard({ overviewLink = true, title = "Security overview" }: { overviewLink?: boolean; title?: string }) {
  return (
    <section aria-labelledby="pub-security" className="mt-4 min-w-0 rounded-xl border border-border bg-surface-raised p-4 shadow-sm [overflow-wrap:anywhere]" data-trust-security>
      <h2 id="pub-security" className="text-lg font-semibold">{title}</h2>
      <ul className="mt-2 flex flex-col gap-1 text-sm">
        <li data-trust-soc2><b>{SECURITY.soc2.line}</b> As of {SECURITY.soc2.asOf}. We make no certification claim.</li>
        <li>Report a security issue: the contact in our <a className="text-text-link underline" href="/.well-known/security.txt" data-trust-security-txt>security.txt</a><span className="hidden print:inline" data-trust-security-txt-print> ({window.location.origin}/.well-known/security.txt)</span>.</li>
        {overviewLink ? <li><Link className="text-text-link underline" to={SECURITY.policyPath} data-trust-overview-link>Read the security overview</Link> (prints to PDF from your browser).</li> : null}
      </ul>
      <p className="mt-2 text-xs text-text-muted" data-trust-counsel>{SECURITY.counsel}</p>
    </section>
  );
}
