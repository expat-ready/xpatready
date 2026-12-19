// PF-26s (R1.34; concept-addendum.md §2, §3, §4, §8; AG-2-93; SA-11-36, SA-11-40; journey j_34): "More › Export personal
// data" at the end of a lead's, prospect's or client's header, and the line under the header that says where this user's latest
// export of the person is. The server decides who is offered it (`exports/allowed`); the screen never guesses from keys.
// The page wraps its header and what follows in <PersonExportScope>, puts <ExportMoreMenu/> in the header row and
// <ExportLine/> under it. PF-26s part 2: the client record (`runtime/clients.tsx`, /clients/:id; a past client is the
// same page) carries it too, for the client's person (`fo_person_id`; a company client has none, so no menu).
import * as React from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Button } from "@/components/ui/controls";
import { MenuRoot } from "@/components/ui/menu-root";
import { arrivedLabel } from "../sales/time";
import { useFirmZone } from "@/lib/firm-zone";
import { downloadExport, useLatest, useOffer } from "./api";
import { ExportDialog, type DialogMode } from "./export-dialog";
import type { Line, Offer } from "./rules";

type Scope = {
  personId: string; name: string; number: string; possibleMatch: string | null;
  offer: Offer; refusal: { title: string | null; detail: string | null } | null; line: Line;
  open: (mode: DialogMode) => void; moreRef: React.RefObject<HTMLButtonElement | null>; markExpired: (id: string) => void;
};
const Ctx = React.createContext<Scope | null>(null);
const ITEM = "flex min-h-9 cursor-pointer items-center rounded-lg px-2 text-sm outline-none data-[highlighted]:bg-text/5";

export function PersonExportScope({ personId, name, number, possibleMatch = null, children }: { personId: string | null; name: string; number: string; possibleMatch?: string | null; children: React.ReactNode }) {
  const { offer, problem } = useOffer(personId);
  const [expired, setExpired] = React.useState<ReadonlySet<string>>(new Set());
  const { line } = useLatest(personId, offer !== "hidden", expired);
  const [mode, setMode] = React.useState<DialogMode | null>(null);
  const moreRef = React.useRef<HTMLButtonElement | null>(null);
  if (!personId) return <>{children}</>;   // a prospect with no person: no menu (§2)
  const scope: Scope = {
    personId, name, number, possibleMatch, offer, line, moreRef, open: setMode,
    refusal: problem ? { title: problem.title, detail: problem.detail } : null,
    markExpired: (id) => setExpired((s) => new Set([...s, id])),
  };
  return (
    <Ctx.Provider value={scope}>
      {children}
      {offer !== "hidden" ? <ExportDialog mode={mode} onMode={setMode} scope={scope} /> : null}
    </Ctx.Provider>
  );
}

/** "More" (§2): shown only when the server offers the action, 200 or 503 NOT_AVAILABLE_YET (§3). */
export function ExportMoreMenu() {
  const s = React.useContext(Ctx);
  if (!s || s.offer === "hidden") return null;
  return (
    <MenuRoot modal={false}>
      <DropdownMenu.Trigger asChild>
        <Button ref={s.moreRef} size="sm" variant="outline" className="ml-auto" aria-label={`More actions: ${s.name}, ${s.number}`} data-record-more>More</Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={4} className="z-50 min-w-56 rounded-lg border border-border bg-surface-raised p-1 shadow-lg">
          <DropdownMenu.Item className={ITEM} data-export-item onSelect={() => s.open(s.offer === "unavailable" ? "unavailable" : "ask")}>Export personal data</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </MenuRoot>
  );
}

/** The line under the header (§4, §8.4): announced as it changes (role="status"). */
export function ExportLine() {
  const zone = useFirmZone();   // QA-613: times in the firm's zone, never the browser's
  const s = React.useContext(Ctx);
  const [busy, setBusy] = React.useState(false), [error, setError] = React.useState<string | null>(null);
  const kind = s?.line?.kind ?? null;
  React.useEffect(() => { setError(null); }, [kind]);   // a new state clears an old download error (review r1 nit 3)
  if (!s || s.offer === "hidden") return null;
  const line = s.line, again: DialogMode = s.offer === "unavailable" ? "unavailable" : "ask";
  const download = async (id: string) => {
    setBusy(true); setError(null);
    const o = await downloadExport(s.personId, id);
    setBusy(false);
    if (o.to === "expired") s.markExpired(id);
    else if (o.to === "error") setError(o.text);
  };
  return (
    <div role="status" data-export-line={line?.kind ?? "none"} className={line || error ? "flex flex-wrap items-center gap-2 text-sm" : "sr-only"}>
      {line?.kind === "preparing" ? <span className="text-text-muted">Preparing export…</span> : null}
      {line?.kind === "ready" ? <Button variant="link" size="sm" busy={busy} onClick={() => void download(line.id)} data-export-download>{line.expiresAt ? `Download (expires ${arrivedLabel(line.expiresAt, zone)})` : "Download"}</Button> : null}
      {line?.kind === "failed" ? <><span className="text-text-danger">Export failed</span><Button variant="link" size="sm" onClick={() => s.open(again)}>Try again</Button></> : null}
      {line?.kind === "expired" ? <><span className="text-text-muted">This download has expired</span><Button variant="link" size="sm" onClick={() => s.open(again)}>Request again</Button></> : null}
      {error ? <span role="alert" className="text-text-danger">{error}</span> : null}
    </div>
  );
}
