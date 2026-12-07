// IR-8: the parts both Trust pages draw from claims.ts (the banner, a card's head, its lines).
import * as React from "react";
import { Pill } from "@/components/ui/controls";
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
