// FO-12s (R1.36; concept screens/fo-12s-automation r2 BR-5, BR-6, BR-7, BR-10; AG-2-90 rules 1-5, AG-2-91 rules 5-7):
// Message many from the Leads list. One dialog: the channel and the person's own words ("Write my own", concept Q2), then
// Preview: the server's counts line and every person by name with their reason (no consent, opted out, quiet, no usable
// address, over the frequency limit), then Send. Nothing sends before a preview; a change to the words after it clears
// the preview and Send asks for a new one (409 PREVIEW_AGAIN is said the same way). FO-12s-f1 (R1.36 clause 2, concept
// screens/R1.36-c2-preview-people r2 BR-3, BR-4): Send echoes the preview's people, so it goes only to those named as
// getting it; a 409 with the words unchanged means the list changed, said so, with focus on Preview. The list is the page's own server
// filter (view, source, owner, dates); the search box and custom-field filters are not part of it, so the button says so
// while they are in use (challenge M1). WhatsApp is not offered: the firm's provider is not connected in Release 1 (rule 3,
// never a silent change to email). Sending answers at once and opens the results page (message-many-results-page.tsx).
import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Field, Input, Notice, Textarea } from "@/components/ui/controls";
import { staffApi, StaffApiError } from "../sales/session";
import { LIST_KIND, MERGE_FIELDS, MM_PAGE, MM_PATH, OWN_WORDS_KEY, personReason, Preview, Sent, type MmFilter } from "./contract";

const problemWords = (e: unknown, fallback: string) => e instanceof StaffApiError && e.status < 500 ? e.message : fallback;

export function MessageManyDialog({ open, onOpenChange, filter, listWords, returnFocus }: { open: boolean; onOpenChange: (o: boolean) => void; filter: MmFilter; /** Break m2: the list it sends to, in the page's words. */ listWords: string; returnFocus: () => HTMLElement | null }) {
  const go = useNavigate(), qc = useQueryClient();
  const [subject, setSubject] = React.useState(""), [body, setBody] = React.useState("");
  const [preview, setPreview] = React.useState<{ data: Preview; words: string } | null>(null), [again, setAgain] = React.useState(false);
  // Break r3 m2: once a Send's answer is lost, the doubt stays for this opening of the dialog, whatever a later answer
  // says (a gateway's 4xx is not the server's), until a send is confirmed.
  const [doubt, setDoubt] = React.useState(false), sendingRef = React.useRef<HTMLParagraphElement>(null);
  const againRef = React.useRef<HTMLParagraphElement>(null), previewRef = React.useRef<HTMLButtonElement>(null), closeRef = React.useRef<HTMLButtonElement>(null), [refused, setRefused] = React.useState(0);
  const confirmed = (e: unknown) => e instanceof StaffApiError && e.status < 500;
  const requestId = React.useRef<string>(crypto.randomUUID()), bodyRef = React.useRef<HTMLTextAreaElement>(null), subjectRef = React.useRef<HTMLInputElement>(null);
  const input = () => ({ listKind: LIST_KIND, filter, channel: "EMAIL" as const, templateKey: OWN_WORDS_KEY, subject, body });
  // Break m6: the server trims the words, so a trailing space does not make a preview stale.
  const wordsKey = JSON.stringify([subject.trim(), body.trim(), filter]);
  const ask = useMutation({
    // The words the preview was asked for, kept with it: typing while it loads makes it stale at once.
    mutationFn: async (words: string) => ({ data: Preview.parse(await staffApi(`${MM_PATH}/preview`, { method: "POST", json: input() })), words }),
    // Break M2: each fresh preview is a new click to come, so a later Send never reuses an earlier send's request id.
    onSuccess: (p) => { setPreview(p); setAgain(false); requestId.current = crypto.randomUUID(); send.reset(); },
  });
  const send = useMutation({
    // FO-12s-f1: the preview's people echoed, so only those it named as getting it can get it.
    mutationFn: async (p: Preview) => Sent.parse(await staffApi(MM_PATH, { method: "POST", json: { ...input(), previewKey: p.previewKey, requestId: requestId.current,
      willSendIds: p.people.filter((x) => x.eligibility === "ELIGIBLE").map((x) => x.partyId),
      skippedAs: Object.fromEntries(p.people.filter((x) => x.eligibility !== "ELIGIBLE").map((x) => [x.partyId, x.eligibility])) } })),
    onSuccess: (s) => { void qc.invalidateQueries({ queryKey: ["fo", "message-many"] }); onOpenChange(false); go(`${MM_PAGE}/${s.id}`); },
    onError: (e) => {
      if (!confirmed(e)) setDoubt(true);
      else if (e instanceof StaffApiError && e.problem.code === "PREVIEW_AGAIN") {
        setAgain(true);
        // BR-3: the next step is Preview; in doubt Preview is locked, so Close and check (challenge m1).
        if (!doubt) requestId.current = crypto.randomUUID();
        setRefused((n) => n + 1);
      }
    },
  });
  // A change after the preview clears it (BR-6), and so does the server's PREVIEW_AGAIN: Send needs a fresh one.
  const stale = !!preview && (preview.words !== wordsKey || again);
  // BR-3: the server refused with the words as previewed, so the list changed (words changed locally keep today's line).
  const listChanged = again && !!preview && preview.words === wordsKey;
  // Once the refusal has rendered (Preview enabled again, or still locked in doubt), focus goes to the next step and the
  // reason line is scrolled into view (break r1 minor 2: at 375 px it sat below the fold).
  React.useEffect(() => { if (refused && !send.isPending) { (doubt ? closeRef : previewRef).current?.focus(); againRef.current?.scrollIntoView?.({ block: "nearest" }); setRefused(0); } }, [refused, send.isPending, doubt]);
  // Break r2 M1: a Send not yet answered, or whose answer was lost, may have started. Until it is confirmed the words and
  // Preview are locked: the only ways on are Send again (the same request id, so never a second send) or Close, which
  // opens Sales › Message many to show whether it went. A new preview would forget that click and could send twice.
  // Break r3 M1: while the Send is still in flight the dialog does not close at all (Cancel, Escape or the X): the list
  // cannot show a send the server has not saved yet, so closing then would let the same words go out twice.
  const unsure = send.isPending || doubt;
  const reset = (o: boolean) => {
    if (!o && send.isPending) { sendingRef.current?.focus(); return; }
    if (!o && unsure) { onOpenChange(false); go(MM_PAGE, { state: { unconfirmed: true } }); return; }
    if (o) { setSubject(""); setBody(""); setPreview(null); setAgain(false); setRefused(0); ask.reset(); send.reset(); requestId.current = crypto.randomUUID(); } onOpenChange(o); };
  const insert = (field: string) => {
    const el = bodyRef.current, at = el ? el.selectionStart ?? body.length : body.length, end = el ? el.selectionEnd ?? at : at;
    setBody(body.slice(0, at) + field + body.slice(end));
    setTimeout(() => { el?.focus(); el?.setSelectionRange(at + field.length, at + field.length); }, 0);
  };
  // Break m6: a field error belongs to the words it was given for; changed words clear it.
  const fields = ask.error instanceof StaffApiError && ask.variables === wordsKey ? ask.error.problem.fields ?? {} : {};
  const fresh = preview && !stale ? preview.data : null;
  return (
    <Dialog open={open} onOpenChange={reset} wide title="Message many" description="One email, once, to the leads on your list. Nothing is sent until you preview and press Send."
      initialFocus={() => subjectRef.current} returnFocus={returnFocus}
      footer={<>
        <Button ref={closeRef} variant="secondary" data-mm-close onClick={() => reset(false)}>{doubt ? "Close and check" : "Cancel"}</Button>
        <Button ref={previewRef} variant="outline" busy={ask.isPending} disabled={unsure} data-mm-preview onClick={() => { if (!ask.isPending && !unsure) ask.mutate(wordsKey); }}>Preview</Button>
        <Button busy={send.isPending} disabled={!fresh || fresh.willSend === 0 || ask.isPending} data-mm-send onClick={() => { if (fresh && !send.isPending && !ask.isPending) { send.mutate(fresh); setTimeout(() => sendingRef.current?.focus(), 0); } }}>{fresh ? `Send to ${fresh.willSend}` : "Send"}</Button>
      </>}>
      <div className="flex flex-col gap-4">
        <p className="text-sm" data-mm-list><span className="font-medium">To:</span> {listWords}</p>
        <div>
          <p className="text-sm font-medium">Channel</p>
          <p className="mt-1 text-sm">Email <span className="text-text-muted">· sent as marketing email, only to people who agreed to it</span></p>
          <p className="mt-1 text-xs text-text-muted" data-mm-whatsapp>WhatsApp is not connected for your firm, so only email is offered.</p>
        </div>
        <Field label="Subject" error={fields.subject ?? null}><Input ref={subjectRef} value={subject} maxLength={200} readOnly={unsure} onChange={(e) => setSubject(e.target.value)} /></Field>
        <Field label="Message" error={fields.body ?? null} hint="Write your own words. Every email also carries your firm's name and an unsubscribe link.">
          <Textarea ref={bodyRef} rows={6} value={body} maxLength={20000} readOnly={unsure} onChange={(e) => setBody(e.target.value)} />
        </Field>
        <div className="-mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Insert a merge field">
          <span className="text-xs text-text-muted">Insert:</span>
          {MERGE_FIELDS.map((m) => <Button key={m.field} type="button" size="sm" variant="outline" disabled={unsure} onClick={() => insert(m.field)}>{m.label}</Button>)}
        </div>
        {ask.isError && ask.variables === wordsKey && !Object.keys(fields).length ? <Notice tone="danger" title={problemWords(ask.error, "Could not preview. Please try again.")} /> : null}
        {/* Break M2: with no answer from the server the send may have gone: say so, never "Not sent". Pressing Send
            again repeats the same click (one request id), so it can never send twice. */}
        {/* Break r3 m1: the busy Send button cannot hold focus, so this line takes it while the send is in flight. */}
        {send.isPending ? <p ref={sendingRef} tabIndex={-1} role="status" className="text-sm font-medium outline-none" data-mm-sending>Sending. This closes by itself once your firm's server confirms it.</p> : null}
        {send.isError && (!stale || doubt) ? <Notice tone="danger" title={confirmed(send.error) && !doubt ? (send.error as StaffApiError).message : "We could not confirm the send. It may have started: press Send again (it never sends twice), or Close and check to see Sales › Message many. The words and the preview stay as they are until then."} /> : null}
        {stale && !doubt ? <p ref={againRef} role="status" className="rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-sm" data-mm-again data-mm-list-changed={listChanged || undefined}>{listChanged ? "The list changed since your preview. Preview again to see who gets it now." : "The message or the list changed since the preview. Preview again before you send."}</p> : null}
        {/* FO-12s-f1: an out-of-date preview is said in words, not faded (faded muted text fails WCAG contrast, axe). */}
        {preview ? (
          <section aria-labelledby="mm-preview-h" className={stale ? "border-l-2 border-warn pl-3" : undefined} data-mm-preview-box data-mm-stale={stale || undefined}>
            <h3 id="mm-preview-h" className="text-sm font-semibold">{stale ? "Preview, out of date" : "Preview"}</h3>
            <p role="status" className="mt-1 text-sm font-medium" data-mm-line>{preview.data.line}</p>
            <p className="mt-1 text-xs text-text-muted" data-mm-reread>Send goes only to the people named here as getting it. If anyone joins or leaves the list first, you will be asked to preview again. Anyone who stops being reachable before sending (consent, quiet, frequency limit) is skipped and counted on the results page.</p>
            {preview.data.total && preview.data.willSend === 0 ? <p className="mt-1 text-sm text-text-muted" data-mm-nobody>Nobody from this list will get it: every person is skipped. See why below.</p> : null}
            {!preview.data.total ? <p className="mt-1 text-sm text-text-muted" data-mm-empty>There is nobody on this list.</p> : null}
            {preview.data.people.length ? (
              <ul className="mt-2 max-h-64 divide-y divide-border overflow-auto rounded-lg border border-border" aria-label="Who gets it and who is skipped">
                {preview.data.people.map((p) => (
                  <li key={p.partyId} className="flex flex-wrap items-baseline justify-between gap-x-3 px-3 py-1.5 text-sm" data-mm-person={p.name}>
                    <span className="[overflow-wrap:anywhere]">{p.name} <span className="text-xs text-text-muted">{p.leadNumber}</span></span>
                    <span className={p.eligibility === "ELIGIBLE" ? "text-text-ok" : "text-text-muted"} data-mm-reason>{personReason(p)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}
      </div>
    </Dialog>
  );
}
