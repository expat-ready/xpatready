// PF-19ms (R1.52, PR 1; AG-10-14 "inbox and per-entity timeline SHALL be views of the same Communication data"; concept
// screens/R1.52 BR-8 read, §4 Thread panel; challenge M1, M2, m5, m7): the Email section a record's page embeds (a
// prospect's beside its Activity, a lead's beside its Messages). GET /api/platform/emails?kind=&id= answers the record's
// threads, newest first, only to a person with agent/communication:view who may open the record; this section draws them:
// each thread collapsed to its subject, last message and count, a disclosure button (aria-expanded) that opens its
// messages oldest first (from, to, time, text, "via ••••@…"). A person who may not read emails sees nothing here.
// PR 2 (R1.52-F2, QA-926; concept BR-8, BR-9; challenge M4, M5; Lead 42 on #5482 answers 2 and 3): Reply on an open
// thread, through PF-19mi part 2's POST /api/platform/emails/:id/reply, answering the thread's newest message. The From
// line ("From ••••@firm.example", the mailbox the thread came through, AG-10-62 rule 3) shows before Send; the server picks
// the To and Cc and answers them, and those are shown once it has. A colleague's own mailbox's thread, and a firm
// mailbox's without agent/communication:send-email, show Reply greyed with the reason (BR-9); the server refuses them too.
// One idempotency key per reply written, so a second click or a retry after a lost answer sends once. The sent copy joins
// the thread when the mailbox sync brings it back (MailboxPort.send keeps the provider's thread); the thread is read again
// at once. No Forward (Lead 42, answer 3: a follow-up row). R1.52-F3 (QA-927): each open message carries Move and Un-file
// (refile.tsx). A thread is keyed by its first message, not the server's key (a position): a thread that leaves the list
// never hands its open state to the next one (R1.52-F3 break r1 m5).
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FoldArrow } from "@/components/fold-out";
import { Button, Field, Notice, Pill, Textarea } from "@/components/ui/controls";
import { staffApi, StaffApiError, useMe, useStaffToken } from "@/modules/platform/session";
import { KEY, RecordEmail, ReplyAnswer, WORDS, type EmailThread } from "./contract";
import { mayRefile, useRefile } from "./refile";

const when = (at: string) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** The reply route's limit (ReplyBody's Text, reply.ts). */
const MAX_TEXT = 100_000;

/** Why Reply is greyed on this thread, or null when the person may reply (BR-9; the server decides again on Send). */
const replyBlocked = (t: EmailThread, maySend: boolean): string | null =>
  t.mailbox === "COLLEAGUE" ? WORDS.colleagueMailbox : t.mailbox === "FIRM" && !maySend ? WORDS.cannotSend : null;

function ReplyBox({ t, queryKey, maySend }: { t: EmailThread; queryKey: unknown[]; maySend: boolean }) {
  const qc = useQueryClient();
  const [writing, setWriting] = React.useState(false), [text, setText] = React.useState(""), [busy, setBusy] = React.useState(false);
  // unsure: the last Send's outcome is not known (no answer, or a server error): the server may hold these words under
  // this key, so the words are locked until a retry is answered; a retry then sends them at most once (fresh review 9).
  const [unsure, setUnsure] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null), [done, setDone] = React.useState<{ tone: "ok" | "warn"; text: string } | null>(null);
  // One key and one email per reply, fixed at its first Send and kept until the server has answered it (break M1): a
  // retry after a lost answer, or after the thread re-reads with a newer message, posts the same email with the same key,
  // so the server sends it once. Fixed at Send, not at Reply, so a draft reopened after a newer email answers that one
  // (review 2, nit 7).
  // sentText: the words the pinned key first carried; the server answers a repeat with the first row whatever the words
  // now are, so an edit after a lost answer is said not to have gone (fresh review, finding 8).
  const key = React.useRef(""), target = React.useRef(""), sentText = React.useRef(""), replyButton = React.useRef<HTMLButtonElement>(null), box = React.useRef<HTMLTextAreaElement>(null);
  const blocked = replyBlocked(t, maySend), why = `email-reply-why-${t.key}`, last = t.messages.at(-1)!;
  // Focus moves once the change is on screen: into the box when the form opens, back to Reply when it closes (a frame
  // callback could run before React had put Reply back, leaving focus on the page).
  const backToReply = React.useRef(false);
  React.useEffect(() => {
    if (writing) box.current?.focus();
    else if (backToReply.current) { backToReply.current = false; replyButton.current?.focus(); }
  }, [writing]);
  // A draft closed by Escape or Cancel is kept for the next Reply (review nit 3).
  const start = () => { setError(null); setDone(null); setWriting(true); };
  const stop = () => { backToReply.current = true; setWriting(false); setError(null); };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    // Invisible characters alone are nothing to send (break m4); past the server's limit is said, never cut (m5).
    if (!text.replace(/[\u200B-\u200D\u2060\uFEFF]/g, "").trim()) { setError(WORDS.replyEmpty); box.current?.focus(); return; }
    if (text.length > MAX_TEXT) { setError(WORDS.replyTooLong); box.current?.focus(); return; }
    if (!key.current) { key.current = crypto.randomUUID(); target.current = last.id; sentText.current = text; }
    // The words this Send carries; the box is read-only while it is on its way, so nothing typed can be lost or sent stale
    // under the same key (fresh review 5, finding 11). wasUnsure: an earlier Send under this key may already be written.
    const sending = text, wasUnsure = unsure;
    setBusy(true); setError(null);
    try {
      const a = ReplyAnswer.parse(await staffApi(`/platform/emails/${encodeURIComponent(target.current)}/reply`, { method: "POST", json: { text: sending, idempotencyKey: key.current } }));
      key.current = ""; target.current = ""; setUnsure(false);
      // A repeat of a reply edited since its first Send: the first words went (or are going), the edit did not. Said so,
      // and the edited words stay in the open box; a new Send sends them as a new reply.
      if (a.repeated && sending !== sentText.current) {
        setDone({ tone: "warn", text: WORDS.replyEditNotSent });
        await qc.invalidateQueries({ queryKey });
        return;
      }
      // Each outbox state in its own words (review nit 2: a repeat can answer SENT, FAILED or BOUNCED).
      setDone(a.state === "SUPPRESSED" ? { tone: "warn", text: WORDS.replyStopped }
        : a.state === "FAILED" || a.state === "BOUNCED" ? { tone: "warn", text: WORDS.replyFailed }
        : a.state === "SENT" || a.state === "DELIVERED" ? { tone: "ok", text: WORDS.replySent(t.via, a.to, a.cc) }
        : { tone: "ok", text: WORDS.replyQueued(t.via, a.to, a.cc) });
      // Answered: the next Send is a new reply. Only one that is on its way or sent empties the box; a stopped or failed
      // one keeps the words, so replying again does not mean typing it again (review 2, nit 6).
      const gone = a.state === "QUEUED" || a.state === "SENT" || a.state === "DELIVERED";
      backToReply.current = true; setWriting(false); if (gone) setText((now) => (now === sending ? "" : now));   // words changed meanwhile stay
      await qc.invalidateQueries({ queryKey });
    } catch (err) {
      // A refusal (4xx) to a first Send wrote nothing: the next Send is a new reply, with whatever words it then has.
      // Anything else may have been written: same key, same email, same words on the retry. A refusal to a retry says
      // nothing about the earlier, unanswered Send (the server checks the mailbox, rights and recipients before the key),
      // so the key and the lock stay (fresh review 5, finding 12).
      const refused = err instanceof StaffApiError && err.status >= 400 && err.status < 500;
      if (refused && !wasUnsure) { key.current = ""; target.current = ""; setUnsure(false); } else setUnsure(true);
      setError(err instanceof StaffApiError ? err.message : "Could not send. Please try again.");
      requestAnimationFrame(() => box.current?.focus());   // focus back in the box, not on the page (break m3)
    } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-col gap-2 border-t border-border px-4 py-3" data-email-reply-area>
      {/* kept mounted, so the words are announced when they arrive (break m6) */}
      <p role="status" className={done ? (done.tone === "ok" ? "text-sm text-text" : "text-sm text-text-danger") : "sr-only"} data-email-reply-done={done?.tone}>{done?.text ?? ""}</p>
      {writing ? (
        <form onSubmit={(e) => void send(e)} className="flex flex-col gap-2" aria-label={`${WORDS.reply}: ${t.subject ?? "(no subject)"}`} data-email-reply-form>
          <p className="text-xs text-text-muted" data-email-reply-from>{WORDS.replyFrom(t.via)}</p>
          <Field label={WORDS.replyLabel} hint={error ? undefined : unsure ? WORDS.replyUnsure : WORDS.replyHint} error={error ? (unsure ? `${error} ${WORDS.replyUnsure}` : error) : null}>
            <Textarea ref={box} value={text} rows={5} readOnly={unsure || busy} data-email-reply-locked={unsure ? "" : undefined} onChange={(e) => { setText(e.target.value); if (error) setError(null); }}
              onKeyDown={(e) => { if (e.key === "Escape" && !busy) { e.preventDefault(); stop(); } }} data-email-reply-text />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" busy={busy} disabled={busy} data-email-reply-send>{WORDS.send}</Button>
            <Button type="button" variant="outline" disabled={busy} onClick={stop} data-email-reply-cancel>{WORDS.keep}</Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button ref={replyButton} type="button" variant="outline" className="aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:hover:bg-transparent" aria-disabled={blocked ? true : undefined} aria-describedby={blocked ? why : undefined}
            onClick={() => { if (!blocked) start(); }} data-email-reply>{WORDS.reply}</Button>
          {blocked ? <span id={why} className="text-xs text-text-muted" data-email-reply-why>{blocked}</span> : null}
        </div>
      )}
    </div>
  );
}

function Thread({ t, queryKey, maySend, actions }: { t: EmailThread; queryKey: unknown[]; maySend: boolean; actions?: (m: EmailThread["messages"][number]) => React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const last = t.messages.at(-1)!, id = `email-thread-${t.key}`;
  return (
    <li className="rounded-lg border border-border" data-email-thread={t.key}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}
        className="flex w-full flex-col items-start gap-0.5 rounded-lg px-4 py-3 text-left outline-none hover:bg-text/5 focus-visible:ring-[3px] focus-visible:ring-ring/50" data-email-thread-toggle>
        <span className="flex w-full flex-wrap items-center gap-2">
          <FoldArrow open={open} /><span className="min-w-0 flex-1 text-sm font-medium [overflow-wrap:anywhere]">{t.subject ?? "(no subject)"}</span>
          <Pill>{t.count === 1 ? "1 email" : `${t.count} emails`}</Pill>
        </span>
        <span className="text-xs text-text-muted [overflow-wrap:anywhere]">{last.direction === "OUTBOUND" ? "Sent" : `From ${last.from}`} · {when(t.lastAt)} · {WORDS.via(t.via)}</span>
      </button>
      {open ? (
        <div id={id}>
        <ol className="flex flex-col gap-3 border-t border-border px-4 py-3" aria-label="Emails in this thread">
          {t.messages.map((m) => (
            <li key={m.id} className="flex flex-col gap-1" data-email-message={m.id}>
              <p className="text-xs text-text-muted [overflow-wrap:anywhere]"><span className="font-medium text-text">{m.from}</span> to {m.to.join(", ") || "(no one)"}{m.cc.length ? `, copy ${m.cc.join(", ")}` : ""} · {when(m.sentAt)}</p>
              <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]" data-email-text>{m.text ?? WORDS.noText}</p>
              {actions?.(m)}
            </li>
          ))}
        </ol>
        <ReplyBox t={t} queryKey={queryKey} maySend={maySend} />
        </div>
      ) : null}
    </li>
  );
}

/** The record's Email section; `kind` is the record kind msg_email files to (`fo-prospect`, `fo-lead`). */
export function EmailSection({ kind, id }: { kind: string; id: string }) {
  const token = useStaffToken(), me = useMe();
  const may = !!me.data?.keys.includes(KEY.view), maySend = !!me.data?.keys.includes(KEY.sendEmail);
  const heading = React.useRef<HTMLHeadingElement>(null);
  const refile = useRefile({ kind, id }, () => heading.current);
  const queryKey = ["pf", "emails", kind, id, token];
  const q = useQuery({ queryKey, enabled: !!token && may, retry: false,
    queryFn: async () => RecordEmail.parse(await staffApi(`/platform/emails?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`)) });
  if (!may) return null;
  return (
    <section aria-labelledby={`email-${id}`} className="flex flex-col gap-3 rounded-xl border border-border bg-surface-raised p-4" data-email-section>
      <h2 ref={heading} id={`email-${id}`} tabIndex={-1} className="text-base font-semibold outline-none">{WORDS.emailSection}</h2>
      {q.isError ? <Notice tone="danger" title="Could not load the email" action={<Button variant="outline" onClick={() => void q.refetch()}>Try again</Button>}>{q.error instanceof StaffApiError ? q.error.message : "Please try again."}</Notice>
        : !q.data ? <p role="status" className="text-sm text-text-muted">Loading…</p>
        : !q.data.threads.length ? <p className="text-sm text-text-muted" data-email-none>{WORDS.noEmail}</p>
        : (
          <>
            {q.data.shown < q.data.total ? <p className="text-xs text-text-muted">{WORDS.shownOf(q.data.shown, q.data.total)}</p> : null}
            <ul className="flex flex-col gap-2" aria-label="Email threads">{q.data.threads.map((t) => <Thread key={t.messages[0]?.id ?? t.key} t={t} queryKey={queryKey} maySend={maySend} actions={mayRefile(me.data?.keys, t) ? refile.actions : undefined} />)}</ul>
          </>
        )}
      {refile.overlays}
    </section>
  );
}
