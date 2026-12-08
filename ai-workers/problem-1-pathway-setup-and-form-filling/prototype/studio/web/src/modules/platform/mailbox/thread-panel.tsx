// PF-19ms (R1.52, PR 1; AG-10-14 "inbox and per-entity timeline SHALL be views of the same Communication data"; concept
// screens/R1.52 BR-8 read, §4 Thread panel; challenge M1, M2, m5, m7): the Email section a record's page embeds (a
// prospect's beside its Activity, a lead's beside its Messages). GET /api/platform/emails?kind=&id= answers the record's
// threads, newest first, only to a person with agent/communication:view who may open the record; this section draws them:
// each thread collapsed to its subject, last message and count, a disclosure button (aria-expanded) that opens its
// messages oldest first (from, to, time, text, "via ••••@…"). A person who may not read emails sees nothing here.
// Reply is PR 2 (PF-19mi part 2's send). R1.52-F3 (QA-927): each open message carries Move and Un-file (refile.tsx).
// A thread is keyed by its first message, not the server's key (a position): a thread that leaves the list never hands its
// open state to the next one (R1.52-F3 break r1 m5).
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { FoldArrow } from "@/components/fold-out";
import { Button, Notice, Pill } from "@/components/ui/controls";
import { staffApi, StaffApiError, useMe, useStaffToken } from "@/modules/platform/session";
import { KEY, RecordEmail, WORDS, type EmailThread } from "./contract";
import { mayRefile, useRefile } from "./refile";

const when = (at: string) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function Thread({ t, actions }: { t: EmailThread; actions?: (m: EmailThread["messages"][number]) => React.ReactNode }) {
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
        <ol id={id} className="flex flex-col gap-3 border-t border-border px-4 py-3">
          {t.messages.map((m) => (
            <li key={m.id} className="flex flex-col gap-1" data-email-message={m.id}>
              <p className="text-xs text-text-muted [overflow-wrap:anywhere]"><span className="font-medium text-text">{m.from}</span> to {m.to.join(", ") || "(no one)"}{m.cc.length ? `, copy ${m.cc.join(", ")}` : ""} · {when(m.sentAt)}</p>
              <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]" data-email-text>{m.text ?? WORDS.noText}</p>
              {actions?.(m)}
            </li>
          ))}
        </ol>
      ) : null}
    </li>
  );
}

/** The record's Email section; `kind` is the record kind msg_email files to (`fo-prospect`, `fo-lead`). */
export function EmailSection({ kind, id }: { kind: string; id: string }) {
  const token = useStaffToken(), me = useMe();
  const may = !!me.data?.keys.includes(KEY.view);
  const heading = React.useRef<HTMLHeadingElement>(null);
  const refile = useRefile({ kind, id }, () => heading.current);
  const q = useQuery({ queryKey: ["pf", "emails", kind, id, token], enabled: !!token && may, retry: false,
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
            <ul className="flex flex-col gap-2" aria-label="Email threads">{q.data.threads.map((t) => <Thread key={t.messages[0]?.id ?? t.key} t={t} actions={mayRefile(me.data?.keys, t) ? refile.actions : undefined} />)}</ul>
          </>
        )}
      {refile.overlays}
    </section>
  );
}
