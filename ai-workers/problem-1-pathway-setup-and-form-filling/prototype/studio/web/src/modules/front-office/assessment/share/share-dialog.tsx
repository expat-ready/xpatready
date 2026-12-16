// AS-2cs (concept product/screens/AS-2cs/concept.md, challenge.md; R1.107; AG-3-34, AG-3-38, AG-3-41; P-607 (6)): the
// "Share with client" dialog on one result card, in the right panel as Override and Mark reviewed.
//   * Review state: "Reviewed by … on …", else (firm setting on) Share is held and Mark reviewed (key review, with an
//     optional note: challenge m1) is offered in the dialog; with the setting off, the copy says "not reviewed".
//   * Preview: the PDF the server would store, read as bytes with the staff token and shown from an object URL (challenge
//     M3); a Word copy (no PDF converter) is a download link, never a frame (M4). Each preview is audited server-side (M1).
//   * Share: stores and attaches the file (AS-2c's route). Before it, the run is read again: if an override or a review
//     came since the preview, nothing is shared and the new preview is shown (challenge M2). One click only (m2).
//   * "Send by email" (PF-19s's composer) is not drawn until PF-19s lands (the row).
//   * Breaker M1: Share waits for a preview that loaded (never a copy nobody saw). Breaker M2: a run that stops being
//     current while the dialog is open (a newer run, an erasure) is said in the dialog, and Share is held; it never closes
//     silently. Breaker m4: a refusal reloads the firm's setting; m6: after Mark reviewed, focus moves to the new line.
// Nothing is sent from here.
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Field, Notice, Panel, Textarea } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { staffApi, StaffApiError } from "@/modules/platform/session";
import { useLock } from "../../sales/prospect-actions";
import { base, day, History, type Run } from "../contract";
import { fileOf, Shared, type Standing } from "./contract";
import { NewTabLink } from "@/components/new-tab-link";

/** What the copy rests on: the newest override and review (both lists come newest first). */
export const basisOf = (r: Run) => `${r.overrides[0]?.id ?? "-"}|${r.reviews[0]?.id ?? "-"}`;

export function ShareDialog({ personId, name, run, gone, standing, mayReview, who, onClose, returnFocus }: {
  personId: string; name: string; run: Run; /** The run is no longer the program's current one (breaker M2). */ gone: boolean; standing: Standing; mayReview: boolean; who: (actor: string) => string;
  onClose: () => void; returnFocus: () => HTMLElement | null | undefined;
}) {
  const qc = useQueryClient(), toast = useToast(), lock = useLock();
  const program = run.program?.name ?? "";
  const reviewed = run.reviews[0];
  const held = standing.review_before_sharing && !reviewed;
  const basis = basisOf(run);
  const [note, setNote] = React.useState("");
  const [err, setErr] = React.useState<string | null>(null);
  const [moved, setMoved] = React.useState(false);
  const said = React.useRef<HTMLParagraphElement>(null);
  const justReviewed = React.useRef(false);
  // Breaker m6: the "Reviewed by" line is drawn after the history reloads; focus moves to it then.
  React.useEffect(() => { if (justReviewed.current && reviewed) { said.current?.focus(); justReviewed.current = false; } }, [reviewed]);

  const preview = useQuery({
    queryKey: ["fo", "assessment", personId, "preview", run.id, basis], retry: false, gcTime: 0, staleTime: Infinity,
    queryFn: async () => { const f = await fileOf(`${base(personId)}/${encodeURIComponent(run.id)}/share/preview`); if ("problem" in f) throw new Error(f.problem); return f; },
  });
  // An object URL lives as long as the preview it shows.
  React.useEffect(() => { const u = preview.data?.url; return () => { if (u) URL.revokeObjectURL(u); }; }, [preview.data?.url]);

  const review = useMutation({
    mutationFn: async () => staffApi(`${base(personId)}/${encodeURIComponent(run.id)}/review`, { method: "POST", json: note.trim() ? { note } : {} }),
    onSuccess: async () => { setNote(""); setErr(null); justReviewed.current = true; await qc.invalidateQueries({ queryKey: ["fo", "assessment", personId, "history"] }); },
    onError: (e) => setErr(e instanceof StaffApiError ? e.message : "Could not mark it reviewed. Please try again."),
    onSettled: () => lock.free(),
  });
  const share = useMutation({
    mutationFn: async () => {
      // Challenge M2: the copy stored must be the one previewed. The run is read again first.
      const fresh = History.parse(await staffApi(`${base(personId)}/history?limit=1`)).current.find((r) => r.id === run.id);
      if (!fresh || basisOf(fresh) !== basis) return { moved: true as const };
      return { moved: false as const, shared: Shared.parse(await staffApi(`${base(personId)}/${encodeURIComponent(run.id)}/share`, { method: "POST", json: {} })) };
    },
    onSuccess: (r) => {
      if (r.moved) { setMoved(true); void qc.invalidateQueries({ queryKey: ["fo", "assessment", personId, "history"] }); return; }
      toast.push({ tone: "ok", text: `Client copy stored on ${name}'s documents. Nothing was sent.` });
      void qc.invalidateQueries({ queryKey: ["fo", "assessment", personId, "shares"] });
      onClose();
    },
    onError: (e) => {
      setErr(e instanceof StaffApiError ? e.message : "Could not share. Please try again.");
      // Breaker m4: the setting or the person may have changed: the dialog reads them again.
      void qc.invalidateQueries({ queryKey: ["fo", "assessment", personId, "shares"] }); void qc.invalidateQueries({ queryKey: ["fo", "assessment", personId, "history"] });
    },
    onSettled: () => lock.free(),
  });
  const busy = share.isPending || review.isPending;
  const blocked = held || gone || !preview.isSuccess;
  const doShare = () => { if (!blocked && !busy && lock.take()) { setErr(null); setMoved(false); share.mutate(); } };
  const doReview = () => { if (!busy && lock.take()) review.mutate(); };

  return (
    <Panel open onOpenChange={(o) => { if (!o) onClose(); }} title="Share with client" returnFocus={returnFocus} wide
      description={<span className="[overflow-wrap:anywhere]">{`${program}. A copy for ${name}. Nothing is sent: the copy is stored on ${name}'s documents.`}</span>}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button>
        {/* "Send by email" waits on PF-19s's composer (the row): not drawn. */}
        {/* Lead 40 (#5282): Share turns from grey to blue the moment its preview loads; the shared button's 150 ms colour
            blend drew white-ish text on a pale blue in between (axe color-contrast, CI). No blend here: the label is
            always at WCAG 2.2 AA, before and after. */}
        <Button busy={share.isPending} disabled={blocked || review.isPending} onClick={doShare} data-share-confirm className="transition-none">Share</Button></>}>
      <div className="flex flex-col gap-4" data-share-dialog>
        {err ? <Notice tone="danger" title={err} /> : null}
        {gone ? <Notice tone="warn" title="This run is no longer the current one.">A newer run of this program was made, or this one was erased. Nothing was shared. Close this and choose Share with client on the current card.</Notice> : null}
        {moved ? <Notice tone="warn" title="This assessment changed since the preview.">Nothing was shared. Read the new preview below, then choose Share again.</Notice> : null}
        <section aria-labelledby="as2cs-review" className="flex flex-col gap-2">
          <h3 id="as2cs-review" className="text-sm font-semibold">Review</h3>
          {reviewed
            ? <p ref={said} tabIndex={-1} role="status" data-share-reviewed className="text-sm">Reviewed by {who(reviewed.reviewer)} on {day(reviewed.at)}{reviewed.note ? `: ${reviewed.note}` : ""}</p>
            : held
              ? <Notice tone="warn" title="Review first: a consultant marks this assessment reviewed before a copy is made.">{mayReview ? null : "Ask a consultant who may review assessments."}</Notice>
              : <p data-share-unreviewed className="text-sm text-text-muted">Not reviewed. Your firm allows sharing before review; the copy says so.</p>}
          {!reviewed && mayReview ? <div className="flex flex-col gap-2" data-share-review-form>
            <Field label="Review note (optional)"><Textarea rows={2} maxLength={4000} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            <div><Button size="sm" variant="outline" busy={review.isPending} disabled={share.isPending} onClick={doReview} data-share-review>Mark reviewed</Button></div>
          </div> : null}
        </section>
        <section aria-labelledby="as2cs-preview" className="flex flex-col gap-2">
          <h3 id="as2cs-preview" className="text-sm font-semibold">Preview</h3>
          {/* Round 3 I1: the staff screen's outcome words (P-236) are not the client copy's (the template's): this line names
              no outcome, so the client's word is read only in the preview below, from the copy itself. */}
          <p className="text-xs text-text-muted" data-share-preview-line>The copy {name} will receive, as it will be stored: the outcome in plain words, the rules it rests on, and the disclaimer.</p>
          {preview.isPending ? <div aria-busy="true" aria-label="Loading the preview" data-share-preview-loading className="h-64 animate-pulse rounded-md bg-surface-sunken" />
            : preview.isError ? <Notice tone="danger" title={preview.error.message} action={<Button variant="link" size="sm" onClick={() => preview.refetch()}>Try again</Button>} />
              : preview.data.pdf ? <>
                {/* Breaker m8 (challenge M4): a phone draws no PDF in a frame; below 640 px the link alone is shown. */}
                <iframe title="Preview of the client copy" src={preview.data.url} data-share-preview className="hidden h-[28rem] w-full rounded-md border border-border bg-white sm:block" />
                <NewTabLink href={preview.data.url} said reason="file beside the app: the client copy's PDF, read beside the open share dialog" className="text-sm no-underline hover:underline" data-share-preview-open>Open the preview in a new tab</NewTabLink>
              </>
                : <a href={preview.data.url} download="client-copy-preview.docx" className="text-sm text-text-link hover:underline" data-share-preview-word>Download the preview (Word: no PDF converter here)</a>}
        </section>
      </div>
    </Panel>
  );
}
