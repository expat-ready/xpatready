// AS-2cs (concept §"The person's documents"; R1.107): the client copies made of this person's assessments, newest first,
// each opened from its stored file. The front office has no general documents tab for a lead or prospect yet; this list
// is that place for assessment copies. A copy of an erased assessment is kept by the eraser for now (challenge m4) and
// listed as such.
import * as React from "react";
import { ExternalLink } from "lucide-react";
import { Button, Notice } from "@/components/ui/controls";
import { base, day } from "../contract";
import { fileOf, type ShareItem } from "./contract";

export function ShareDocuments({ personId, items, who }: { personId: string; items: ShareItem[]; who: (actor: string) => string }) {
  const [err, setErr] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const open = async (it: ShareItem) => {
    if (busy) return;
    // The window opens on the click (a pop-up opened after an await is blocked), then shows the file.
    const w = window.open("", "_blank"); // new-tab: file beside the app: the stored client copy opens beside the person's record
    setBusy(it.id); setErr(null);
    try {
      const f = await fileOf(`${base(personId)}/shares/${encodeURIComponent(it.id)}/file`);
      if ("problem" in f) { w?.close(); setErr(f.problem); return; }
      if (w) w.location.href = f.url; else window.location.assign(f.url);
      setTimeout(() => URL.revokeObjectURL(f.url), 60_000);
    } catch { w?.close(); setErr("Could not open the copy. Please try again."); } finally { setBusy(null); }
  };
  return (
    <section aria-labelledby={`as2cs-docs-${personId}`} data-share-documents className="flex flex-col gap-1.5 text-sm">
      <h3 id={`as2cs-docs-${personId}`} className="text-xs font-medium">Documents: client copies ({items.length})</h3>
      {err ? <Notice tone="danger" title={err} /> : null}
      {items.length ? <ul className="flex flex-col gap-1">
        {items.map((it) => (
          <li key={it.id} data-share-document={it.id} className="flex flex-wrap items-center gap-x-2 text-xs [overflow-wrap:anywhere]">
            <span className="font-medium">{it.program ?? "Erased assessment (copy kept)"}</span>
            <span className="text-text-muted">shared on {day(it.shared_at)} by {who(it.shared_by)} · {it.pdf ? "PDF" : "Word"}</span>
            <Button variant="link" size="sm" busy={busy === it.id} onClick={() => void open(it)} data-share-document-open
              aria-label={`Open the client copy of ${it.program ?? "an erased assessment"} shared on ${day(it.shared_at)} (opens in a new tab)`}>Open<ExternalLink aria-hidden data-new-tab-hint /></Button>
          </li>
        ))}
      </ul> : <p className="text-xs text-text-muted">No client copy yet.</p>}
    </section>
  );
}
