// PL-16c (CR-363; P-473 (2): "wording is content (AI drafts, a person accepts, Sample until the expert confirms)"): a
// field's client wording on Shared library › Fields › <field>. A drafted wording (Sample, from PL-16) is never shown to
// a client; the author accepts it as it is, or their own, which saves a draft version of the placement, and the next
// release publishes it. Cases read it from the release they are pinned to. API: POST /library/fields/:key/client-words.
import * as React from "react";
import { Check } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, isMaintenanceError, useToast } from "@/lib/api";
import { Button, Field, Input, Notice, Pill } from "@/components/ui/controls";
import { useCanAuthor } from "@/pages/library-item-actions";
import { acceptedDay, clientReads } from "./client-words-copy";

type Placement = { status: string; clientQuestionText?: string | null; clientWordsStatus?: "DRAFTED" | "ACCEPTED" | null; clientWordsBy?: string | null; clientWordsAt?: string | null };
const SLOT: Record<string, string> = { you: "you", them: "you", your: "your", yourself: "yourself" };
/** The wording as the client reads it on their own part ("you"). */
const asRead = (t: string) => { const r = t.replace(/\{(\w+)\}/g, (m, k: string) => SLOT[k.toLowerCase()] ?? m); return r ? r[0].toUpperCase() + r.slice(1) : r; };

export function ClientWordsPanel({ fieldKey, place, retired, nameOfActor, invalidate }: { fieldKey: string; place: Placement | undefined; retired: boolean; nameOfActor: (id: string) => string; invalidate: unknown[][] }) {
  const canAuthor = useCanAuthor();
  // The stored wording refills the box when it changes (React's "adjust state when a prop changes" pattern, no effect).
  const stored = place?.clientQuestionText ?? "";
  const [text, setText] = React.useState(stored);
  const [shown, setShown] = React.useState(stored);
  const [error, setError] = React.useState<string | null>(null);
  if (shown !== stored) { setShown(stored); setText(stored); setError(null); }
  // PL16C1-FIELD-ERROR (QA-1124; EXPERIENCE §2.10 [M] errors on the field): a refused wording says why under the box, the
  // box is marked invalid and described by it, and focus goes there; no toast for it. Typing clears it.
  const box = React.useRef<HTMLInputElement>(null);
  const qc = useQueryClient(), toast = useToast();
  const accept = useMutation<unknown, Error, void>({
    mutationFn: () => api(`/library/fields/${encodeURIComponent(fieldKey)}/client-words`, { method: "POST", json: { text, seen: place?.clientQuestionText ?? null } }),
    onSuccess: () => { setError(null); for (const k of invalidate) void qc.invalidateQueries({ queryKey: k }); toast.push({ tone: "ok", text: "Client wording accepted: saved as a draft version; the next release publishes it" }); },
    onError: (e) => { if (isMaintenanceError(e)) return; setError(e.message); box.current?.focus(); },
  });
  if (!place) return null;
  const state = place.clientWordsStatus ?? null;
  const changed = text.trim() !== (place.clientQuestionText ?? "");
  const reads = clientReads(place.clientQuestionText ?? "", text);
  return (
    <div data-client-words={state ?? "none"} className="space-y-2 border-t border-border pt-3">
      <div className="flex items-center gap-2"><h3 className="text-sm font-semibold">Client wording</h3>
        {state === "ACCEPTED" ? <Pill>Accepted{place.status === "DRAFT" ? ": in the next release" : ""}</Pill> : state === "DRAFTED" ? <Pill>Drafted · Sample: not shown to clients</Pill> : <Pill>None</Pill>}
      </div>
      {state === "ACCEPTED" ? <p className="text-xs text-text-muted">Accepted by {nameOfActor(place.clientWordsBy ?? "")}{place.clientWordsAt ? ` on ${acceptedDay(place.clientWordsAt)}` : ""}. Cases read it from the release they are on.</p>
        : state === "DRAFTED" ? <p className="text-xs text-text-muted">Drafted, not yet accepted: clients read the question made from the meaning until a person accepts it.</p>
        : <p className="text-xs text-text-muted">Clients read the question made from the meaning. Write one to put it more plainly.</p>}
      {state ? <p className="text-sm [overflow-wrap:anywhere]" data-client-reads>The client reads: <span className="font-medium">{asRead(reads.reads)}</span></p> : null}
      {reads.preview ? <p className="text-sm text-text-muted [overflow-wrap:anywhere]" data-client-preview>Preview of your change, not yet accepted: <span className="font-medium">{asRead(reads.preview)}</span></p> : null}
      <Field label="The question as the client reads it" error={error} hint="At most 20 words. {you}, {your}, {them} and {yourself} read “they”, “their”, “them” and “themselves” when the client answers for someone else; the form's own words stay under “Why we ask”."><Input ref={box} value={text} onChange={(e) => { setText(e.target.value); setError(null); }} maxLength={300} disabled={retired || !canAuthor} /></Field>
      {!canAuthor ? <Notice tone="info" title="Read only">The configuration author accepts client wording; you can see it here.</Notice> : null}
      <div className="flex justify-end"><Button variant="secondary" onClick={() => accept.mutate()} busy={accept.isPending} disabled={retired || !canAuthor || !text.trim() || (state === "ACCEPTED" && !changed)}><Check /> {state === "DRAFTED" && !changed ? "Accept drafted wording" : "Accept this wording"}</Button></div>
    </div>
  );
}
