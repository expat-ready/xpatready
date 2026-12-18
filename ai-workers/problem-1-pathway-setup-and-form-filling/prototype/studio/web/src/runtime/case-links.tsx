// RQ-07 part 2 (BACKLOG RQ-07-P2, R1.3; AG-7-53 r2, r4, r5, r6; AG-7-1 r9(b); P-492 (2)): the case page's linked cases.
//   * CaseLinksLine, in the case header: "Linked: C-… (re-application of)" for each ACTIVE link, from either end (part 1's
//     list route, GET /runtime/cases/:id/links, answers both ways). A case the person may open is a link to it; one they
//     may not is its number as plain text (the server sends no id for it, rule 6). Ended links stay on record under
//     "Earlier links" with their end date (rule 4: never deleted). A holder of agent/case:edit ends a link here (part 1's
//     end route), after a confirm in place; others see no control.
//   * useNewCaseFromThisCase (the header's More actions entry, UI-6): for a holder of agent/case:create and agent/case:edit, it opens RQ-03's New case panel on the
//     client's page with this case's client chosen and the link kind preset (presetKind); the server opens the case and
//     writes the link in one transaction (open-for-client.ts, linkFrom).
// Staff routes (PF-4's bearer session and keys), as the Decision and closing panel: without a staff session nothing shows.
// The server decides every permission; the keys here only hide controls it would refuse.
import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/controls";
import { FoldOut } from "@/components/fold-out";
import { useToast } from "@/lib/api";
import { staffApi, useMe, useStaffToken } from "@/modules/platform/session";
import { CaseLinksView } from "../../../contracts/runtime";
import { useCaseDecisions } from "./case-decision";
import { presetKind, type LinkFromKind } from "./case-links-rule";

const EDIT = "agent/case:edit", CREATE = "agent/case:create";
type Line = CaseLinksView["links"][number];
export type { LinkFromKind };
/** The kind in words, read from this case: `from` is "this case is a <kind> of the other", `to` the other way round. */
const FROM_WORDS: Record<Line["kind"], string> = { REAPPLICATION_OF: "re-application of", RELATED: "related", WORKER_PERMIT: "worker permit for", STREAM_CHANGED: "stream changed from" };
const TO_WORDS: Record<Line["kind"], string> = { REAPPLICATION_OF: "re-applied as", RELATED: "related", WORKER_PERMIT: "its worker permit case", STREAM_CHANGED: "stream changed to" };
export const LINK_FROM_WORDS: Record<LinkFromKind, string> = { REAPPLICATION_OF: "Re-application of", RELATED: "Related" };
const wordsOf = (l: Line) => (l.direction === "from" ? FROM_WORDS : TO_WORDS)[l.kind];
/** "9 May 2029" (P-407), never ISO. */
const dayOf = (at: string) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function useCaseLinks(caseId: string) {
  const token = useStaffToken();
  return useQuery({ queryKey: ["pf", "case-links", caseId, token], enabled: !!token, retry: false,
    queryFn: async () => CaseLinksView.parse(await staffApi(`/runtime/cases/${encodeURIComponent(caseId)}/links`)) });
}

function Other({ l }: { l: Line }) {
  return l.other.canOpen && l.other.id
    ? <Link to={`/cases/${l.other.id}`} className="inline-flex min-h-6 items-center font-medium tabular-nums text-text-link hover:underline" data-case-link-other={l.other.caseNumber}>{l.other.caseNumber}</Link>
    : <span className="font-medium tabular-nums text-text" data-case-link-number-only={l.other.caseNumber}>{l.other.caseNumber}</span>;
}

/** The case header's line of links: ACTIVE ones as "Linked: …", ended ones folded under "Earlier links". */
export function CaseLinksLine({ caseId }: { caseId: string }) {
  const q = useCaseLinks(caseId);
  const me = useMe();
  const canEnd = !!me.data?.keys.includes(EDIT);
  const qc = useQueryClient();
  const toast = useToast();
  const [asking, setAsking] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [refusal, setRefusal] = React.useState<string | null>(null);
  const confirmRef = React.useRef<HTMLButtonElement>(null);
  const boxRef = React.useRef<HTMLDivElement>(null);
  /** Review r1 N-3: after Keep it the focus goes back to that link's End link; after End it, to the links' box. */
  const backTo = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (asking) { confirmRef.current?.focus(); return; }
    const to = backTo.current; backTo.current = null;
    if (to === "box") boxRef.current?.focus();
    else if (to) boxRef.current?.querySelector<HTMLButtonElement>(`[data-case-link-end="${to}"]`)?.focus();
  }, [asking, q.data]);
  // Review r1 N-2: a failed read says so, never looks like "no links".
  if (q.isError) return <p className="mt-1 text-sm text-text-muted" data-case-links-error>Linked cases could not be loaded. <Button size="sm" variant="secondary" busy={q.isFetching} onClick={() => void q.refetch()}>Try again</Button></p>;
  if (!q.data) return null;   // no staff session, or still loading: the header stays as it was
  const active = q.data.links.filter((l) => l.status === "ACTIVE"), ended = q.data.links.filter((l) => l.status === "ENDED");
  if (!active.length && !ended.length) return null;
  async function end(l: Line) {
    setBusy(true); setRefusal(null);
    try {
      await staffApi(`/runtime/cases/${encodeURIComponent(caseId)}/links/${encodeURIComponent(l.id)}/end`, { method: "POST" });
      backTo.current = "box"; setAsking(null);
      toast.push({ tone: "ok", text: `The link to ${l.other.caseNumber} has ended. It stays under Earlier links.` });
      void qc.invalidateQueries({ queryKey: ["pf", "case-links"] });
    } catch (e) { setRefusal(e instanceof Error && e.message ? e.message : "The link could not be ended. Try again."); }
    setBusy(false);
  }
  return (
    <div ref={boxRef} tabIndex={-1} aria-label="Linked cases" role="group" className="mt-1 space-y-1 text-sm outline-none" data-case-links>
      {active.map((l) => (
        <p key={l.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-text-muted" data-case-link={l.other.caseNumber} data-case-link-kind={l.kind}>
          <span>Linked: <Other l={l} /> ({wordsOf(l)})</span>
          {canEnd && asking !== l.id ? <Button size="sm" variant="secondary" onClick={() => { setAsking(l.id); setRefusal(null); }} aria-label={`End link to ${l.other.caseNumber}`} data-case-link-end={l.id}>End link</Button> : null}
          {canEnd && asking === l.id ? <span className="flex flex-wrap items-center gap-2" data-case-link-confirm>
            <span className="text-text">End this link? It stays on record.</span>
            <Button ref={confirmRef} size="sm" busy={busy} onClick={() => void end(l)} data-case-link-end-yes>End it</Button>
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => { backTo.current = l.id; setAsking(null); setRefusal(null); }} data-case-link-end-no>Keep it</Button>
          </span> : null}
        </p>
      ))}
      {refusal ? <p role="alert" className="text-text-danger" data-case-link-refusal>{refusal}</p> : null}
      {ended.length ? <FoldOut summary={`Earlier links (${ended.length})`} summaryClassName="inline-flex min-h-6 items-center text-text-muted" data-case-links-earlier>
        <ul className="mt-1 space-y-0.5 pl-5 text-text-muted">{ended.map((l) => (
          <li key={l.id} data-case-link-ended={l.other.caseNumber}><Other l={l} /> ({wordsOf(l)}) · ended {l.endedAt ? dayOf(l.endedAt) : "on a date not recorded"}</li>))}</ul>
      </FoldOut> : null}
    </div>
  );
}

/** "New case from this case": to the client's page, its New case panel open with this case's client and a preset kind.
 *  UI-6 (UI-SHELL-POLISH §2.3): an entry of the case header's "More actions" menu, so the hook answers whether it is
 *  offered (null: not offered) and how to go; `busy` while the preset kind is still being read. */
export function useNewCaseFromThisCase(caseId: string, clientId: string | null): { go: () => void; busy: boolean } | null {
  const me = useMe();
  const nav = useNavigate();
  const decisions = useCaseDecisions(caseId);
  const keys = me.data?.keys ?? [];
  if (!clientId || !keys.includes(CREATE) || !keys.includes(EDIT)) return null;
  const go = () => {
    const p = new URLSearchParams({ newCaseFrom: caseId, kind: presetKind(decisions.data) });   // break F1: no number in the address
    nav(`/clients/${encodeURIComponent(clientId)}?${p.toString()}`);
  };
  return { go, busy: decisions.isLoading };
}
