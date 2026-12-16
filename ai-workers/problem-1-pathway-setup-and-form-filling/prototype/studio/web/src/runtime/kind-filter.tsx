// CORP-FILTERS (R1.80, P-1040): the "All / Individuals / Corporate" filter of the Clients and the Cases list. The choice
// is kept in the address (?kind=individual or ?kind=corporate; none: All), so a filtered list can be linked and Back and
// a reload keep it. The server filters (api/src/case-kind.ts) and says whether the firm's plan allows corporate cases
// (`corporate_offered`): on a plan without them no filter is shown, and an address that asks for one shows every row.
// A choice replaces the address's entry (as the search does): Back from a case returns to the filtered list.
import * as React from "react";
import type { SetURLSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/controls";

export type ListKind = "individual" | "corporate";
const CHOICES: { key: ListKind | null; label: string }[] = [{ key: null, label: "All" }, { key: "individual", label: "Individuals" }, { key: "corporate", label: "Corporate" }];

/** The kind the address asks for (any other value: none). */
export const kindOf = (sp: URLSearchParams): ListKind | null => { const k = sp.get("kind"); return k === "individual" || k === "corporate" ? k : null; };
/** The kind's word in a count line or an empty list ("2 corporate cases shown"). */
export const kindWord = (kind: ListKind | null) => (kind ? `${kind} ` : "");

/** The address's kind, how to change it, and whether the filter is shown. `offered`: the list's own answer (undefined
 *  until it is read). A plan without corporate cases drops the address's kind, so the list and the address agree. */
export function useListKind(sp: URLSearchParams, setSp: SetURLSearchParams, offered: boolean | undefined) {
  const asked = kindOf(sp);
  // Breaker M1: the last answer stands while the next choice loads, so the filter stays on the page (and keeps the
  // keyboard's focus) between two choices.
  const [known, setKnown] = React.useState(offered);
  if (offered !== undefined && offered !== known) setKnown(offered);
  const now = offered ?? known;
  const set = React.useCallback((k: ListKind | null) => setSp((p) => { const n = new URLSearchParams(p); if (k) n.set("kind", k); else n.delete("kind"); return n; }, { replace: true }), [setSp]);
  const dropped = now === false && sp.has("kind");
  React.useEffect(() => { if (dropped) set(null); }, [dropped, set]);
  return { kind: now === false ? null : asked, set, shown: now === true };
}

export function KindFilter({ kind, set, label }: { kind: ListKind | null; set: (k: ListKind | null) => void; /** The group's name, shown before its choices ("Client type"). */ label: string }) {
  const id = React.useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-wrap items-center gap-1" data-kind-filter>
      <span id={id} className="mr-1 text-sm text-text-muted">{label}</span>
      {CHOICES.map((c) => <Button key={c.label} size="sm" variant={kind === c.key ? "secondary" : "ghost"} aria-pressed={kind === c.key} onClick={() => set(c.key)} data-kind-filter-choice={c.key ?? "all"}>{c.label}</Button>)}
    </div>
  );
}
