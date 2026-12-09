// R1.52-F3 (QA-927; PF-19mi part 3's routes, SA-11-39 rules 1 and 3, AG-10-83): Move and Un-file on a filed email, in the
// record's Emails section. Each message of an open thread carries "Move…" and "Un-file" for a person with
// agent/communication:resolve-unmatched, on a firm mailbox's or their own mailbox's email (never a colleague's: the server
// refuses it, Lead 48 and 55 on #5692). Move opens the app's Panel: a search of the prospects and open leads the person
// may see (FO-2's own lists), one radio choice, the record it is on left out. Un-file asks first in a Dialog (Cancel takes
// the focus). Both call POST /api/platform/emails/:id/move | /unfile; the server checks every rule and writes the one
// `mail.refiled` audit line. After either, the message leaves this record: the Emails section and Unmatched refresh, a
// toast says what happened, and the focus goes to the section's heading (WCAG 2.4.3).
import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Button, Dialog, Field, Input, Notice, Panel } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { staffApi, StaffApiError, useMe } from "@/modules/platform/session";
import { KEY, ProspectItem, RecordEmail, type EmailThread, type RecordLabel } from "./contract";

export const REFILE_WORDS = {
  move: "Move…",
  moveTitle: "Move this email to another record",
  moveSubmit: "Move",
  unfile: "Un-file",
  unfileTitle: "Un-file this email?",
  unfileBody: "It leaves this record and goes back to Unmatched, where it can be linked to the right record.",
  keep: "Cancel",
  search: "Search prospects and leads",
  searchHint: "Type part of a name or number.",
  noResults: "No prospect or lead matches.",
  typeFirst: "Type to find the record this email belongs to.",
  pick: "Choose a record first.",
  moved: (label: string) => `Moved to ${label}.`,
  unfiled: "Un-filed. It is back in Unmatched.",
  // Review r1 Nit 1: an error without the server's answer (a dropped connection) may come after the change was made.
  failed: "Something went wrong, and we could not tell whether it was done. Reload the page to see where the email is.",
  // Break r1 m3: not "a colleague": the person may have done it themselves (a lost answer, another tab).
  gone: "This email was moved or un-filed after this page was opened. Nothing was changed; the list is up to date.",
  more: (n: number) => `Showing the first ${n} matches. Type more of the name or number to narrow.`,
  actions: (subject: string | null) => `Actions for the email ${subject ?? "(no subject)"}`,
};

/** Whether this person may refile the thread's emails (the server decides; this only hides what it would refuse). */
export const mayRefile = (keys: readonly string[] | undefined, t: EmailThread) => !!keys?.includes(KEY.resolve) && t.mailbox !== "COLLEAGUE";

const LeadItem = z.object({ id: z.string(), number: z.string(), name: z.string() });
/** Search words: lower case, accents dropped, spaces collapsed (break r1 m6: "zoe" finds "Zoë", "  client   f " finds "Client F"). */
// Break r2 N3: compatibility forms too (full-width letters), the letters no accent mark makes (ł, ø, ß, æ, œ, đ) and curly
// apostrophes ("o'brien" finds "O’Brien").
const LETTERS: Record<string, string> = { ł: "l", ø: "o", ß: "ss", æ: "ae", œ: "oe", đ: "d", ı: "i", "’": "'", "‘": "'", "ʼ": "'" };
const plain = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[łøßæœđı’‘ʼ]/g, (c) => LETTERS[c] ?? c).replace(/\s+/g, " ").trim();
const SHOWN = 20;
/** An answer from the server that the email is not where this page thought (404 no such email, 409 changed or not filed):
 *  the list is stale, so it refreshes (break r1 m1). */
// Break r2 N5: "No such record" (RECORD_NOT_FOUND) is about the chosen record, not the email: not stale.
const stale = (x: unknown) => x instanceof StaffApiError && ((x.status === 404 && x.problem.code !== "RECORD_NOT_FOUND") || (x.status === 409 && x.problem.code !== "SAME_RECORD"));
/** The words after a failure: the email's own staleness in this page's words (break r2 N2: the list is already up to date). */
const failWords = (x: unknown) => (x instanceof Gone || stale(x) ? REFILE_WORDS.gone : x instanceof StaffApiError ? x.message : REFILE_WORDS.failed);
type Rec = { kind: string; id: string };
type Msg = { id: string; subject: string | null; from: string };

/** Whether the email is still on this record, read just before a Move or Un-file. The routes move an email from wherever it
 *  is now, so a screen opened before a colleague's move would otherwise move it again from the other record. False only
 *  when the record's whole list is read and the email is not in it (a long list shows only the newest: then unknown, true). */
async function stillOn(record: Rec, id: string): Promise<boolean> {
  const r = RecordEmail.parse(await staffApi(`/platform/emails?kind=${encodeURIComponent(record.kind)}&id=${encodeURIComponent(record.id)}`));
  return r.threads.some((t) => t.messages.some((m) => m.id === id)) || r.shown < r.total;
}
class Gone extends Error {}

function MovePanel({ msg, record, onClose, onDone, onGone, returnTo }: { msg: Msg | null; record: Rec; onClose: () => void; onDone: (text: string) => void; onGone: () => void; returnTo: () => HTMLElement | null }) {
  const me = useMe(), qc = useQueryClient();
  const [text, setText] = React.useState("");
  const [choice, setChoice] = React.useState<RecordLabel | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const maySearch = !!me.data?.keys.includes(KEY.prospectShow);
  const needle = plain(text), on = !!msg && maySearch && needle.length > 0;
  const prospects = useQuery({ queryKey: ["fo", "prospects", "for-link"], enabled: on, retry: false, staleTime: 60_000,
    queryFn: async () => z.array(ProspectItem).parse(await staffApi("/front-office/prospects")) });
  // Break r1 M1: the list answers Individual prospects by default; a company's prospect is asked for by its type.
  const companies = useQuery({ queryKey: ["fo", "prospects", "corporate", "for-move"], enabled: on, retry: false, staleTime: 60_000,
    queryFn: async () => z.array(ProspectItem).parse(await staffApi("/front-office/prospects?type=CORPORATE")) });
  const leads = useQuery({ queryKey: ["fo", "leads", "for-move"], enabled: on, retry: false, staleTime: 60_000,
    queryFn: async () => z.array(LeadItem).parse(await staffApi("/front-office/leads?view=all")) });
  const hit = (p: { name: string; number: string }) => plain(p.name).includes(needle) || plain(p.number).includes(needle);
  const here = (r: RecordLabel) => r.record.kind === record.kind && r.record.id === record.id;
  const all: RecordLabel[] = needle ? [
    ...(leads.data ?? []).filter(hit).map((l): RecordLabel => ({ record: { kind: "fo-lead", id: l.id }, label: `Lead · ${l.name} (${l.number})` })),
    ...(prospects.data ?? []).filter(hit).map((p): RecordLabel => ({ record: { kind: "fo-prospect", id: p.id }, label: `Prospect · ${p.name} (${p.number})` })),
    ...(companies.data ?? []).filter(hit).map((p): RecordLabel => ({ record: { kind: "fo-prospect", id: p.id }, label: `Company prospect · ${p.name} (${p.number})` })),
  ].filter((r) => !here(r)) : [];
  const found = all.slice(0, SHOWN);
  const same = (a: RecordLabel | null, b: RecordLabel) => !!a && a.record.kind === b.record.kind && a.record.id === b.record.id;
  const searching = prospects.isLoading || leads.isLoading || companies.isLoading;
  const loadFailed = prospects.isError || leads.isError || companies.isError;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msg || busy) return;
    if (!choice) { setProblem(REFILE_WORDS.pick); return; }
    setBusy(true); setProblem(null);
    try {
      if (!(await stillOn(record, msg.id))) throw new Gone();
      await staffApi(`/platform/emails/${msg.id}/move`, { method: "POST", json: { record: choice.record } });
      onDone(REFILE_WORDS.moved(choice.label.replace(/^(Company prospect|Prospect|Lead) · /, "")));
    } catch (x) {
      if (x instanceof Gone || stale(x)) onGone();
      // The chosen record is gone: the search lists are read again, so it is no longer offered (break r2 N5).
      else if (x instanceof StaffApiError && x.problem.code === "RECORD_NOT_FOUND") { setChoice(null); void qc.invalidateQueries({ queryKey: ["fo"] }); }
      setProblem(failWords(x));
    } finally { setBusy(false); }
  };
  return (
    // Break r1 m4: while a move is being sent the panel stays open (as Un-file's confirmation does), so its answer is seen.
    <Panel open={!!msg} onOpenChange={(o) => { if (!o && !busy) onClose(); }} title={REFILE_WORDS.moveTitle} description={msg ? `${msg.subject ?? "(no subject)"} · from ${msg.from}` : undefined} returnFocus={returnTo}
      footer={<><Button variant="outline" onClick={onClose} disabled={busy}>Close</Button><Button type="submit" form="move-form" busy={busy} disabled={busy} data-move-submit>{REFILE_WORDS.moveSubmit}</Button></>}>
      <form id="move-form" onSubmit={submit} noValidate className="flex flex-col gap-4">
        {problem ? <Notice tone="danger"><span data-move-problem>{problem}</span></Notice> : null}
        {maySearch ? (
          <div>
            <Field label={REFILE_WORDS.search} hint={REFILE_WORDS.searchHint}>
              <Input value={text} onChange={(e) => { setText(e.target.value); setChoice(null); }} autoComplete="off" data-move-search />
            </Field>
            {needle ? (
              <fieldset className="mt-2" aria-label="Search results">
                {loadFailed ? <p className="text-sm text-text-danger">Could not search. Please try again.</p>
                  : searching ? <p role="status" className="text-sm text-text-muted">Searching…</p>
                  : found.length ? found.map((r) => (
                    <label key={`${r.record.kind}:${r.record.id}`} className="flex items-start gap-2 py-1 text-sm">
                      <input type="radio" name="move-record" className="mt-0.5 size-4" checked={same(choice, r)} onChange={() => setChoice(r)} data-move-option={r.record.id} />
                      <span className="[overflow-wrap:anywhere]">{r.label}</span>
                    </label>
                  )) : <p className="text-sm text-text-muted" data-move-none>{REFILE_WORDS.noResults}</p>}
                {!loadFailed && !searching && all.length > SHOWN ? <p role="status" className="mt-1 text-xs text-text-muted" data-move-more>{REFILE_WORDS.more(SHOWN)}</p> : null}
              </fieldset>
            ) : <p className="mt-2 text-sm text-text-muted">{REFILE_WORDS.typeFirst}</p>}
          </div>
        ) : <p className="text-sm text-text-muted">Your role can't search records. Un-file it instead, so a colleague can link it from Unmatched.</p>}
      </form>
    </Panel>
  );
}

/** Move and Un-file for each message of a thread on a record; one panel and one confirmation for the whole section. */
export function useRefile(record: Rec, heading: () => HTMLElement | null) {
  const qc = useQueryClient(), toast = useToast();
  const [moving, setMoving] = React.useState<Msg | null>(null);
  const [unfiling, setUnfiling] = React.useState<Msg | null>(null);
  const [opening, setOpening] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const buttons = React.useRef(new Map<string, HTMLButtonElement>());
  const opener = React.useRef<string | null>(null);
  const keepBtn = React.useRef<HTMLButtonElement>(null);
  /** Set once an action is done: the message has left the record, so the focus goes to the section's heading. */
  const gone = React.useRef(false);
  const back = () => (gone.current ? heading() : opener.current ? buttons.current.get(opener.current) ?? heading() : heading());
  React.useEffect(() => { if (unfiling) requestAnimationFrame(() => keepBtn.current?.focus()); }, [unfiling]);

  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["pf", "emails"] }), qc.invalidateQueries({ queryKey: ["pf", "unmatched"] })]);
  const done = async (text: string) => {
    gone.current = true;
    setMoving(null); setUnfiling(null);
    toast.push({ tone: "ok", text });
    await refresh();
  };
  // The email left this record meanwhile: its buttons go with the refreshed list, so the focus goes to the heading.
  const left = () => { gone.current = true; void refresh(); };
  const unfile = async () => {
    if (!unfiling || busy) return;
    setBusy(true); setProblem(null);
    try {
      if (!(await stillOn(record, unfiling.id))) throw new Gone();
      await staffApi(`/platform/emails/${unfiling.id}/unfile`, { method: "POST" });
      await done(REFILE_WORDS.unfiled);
    } catch (x) {
      if (x instanceof Gone || stale(x)) left();
      setProblem(failWords(x));
    } finally { setBusy(false); }
  };
  const ref = (key: string) => (el: HTMLButtonElement | null) => { if (el) buttons.current.set(key, el); else buttons.current.delete(key); };

  const actions = (m: Msg) => (
    <div role="group" aria-label={REFILE_WORDS.actions(m.subject)} className="flex flex-wrap gap-2" data-email-refile={m.id}>
      <Button ref={ref(`m:${m.id}`)} variant="outline" size="sm" onClick={() => { opener.current = `m:${m.id}`; gone.current = false; setOpening((n) => n + 1); setMoving(m); }} data-email-move={m.id}>{REFILE_WORDS.move}</Button>
      <Button ref={ref(`u:${m.id}`)} variant="outline" size="sm" onClick={() => { opener.current = `u:${m.id}`; gone.current = false; setProblem(null); setUnfiling(m); }} data-email-unfile={m.id}>{REFILE_WORDS.unfile}</Button>
    </div>
  );
  const overlays = (
    <>
      <MovePanel key={opening} msg={moving} record={record} onClose={() => setMoving(null)} onDone={(t) => void done(t)} onGone={left} returnTo={back} />
      <Dialog open={!!unfiling} onOpenChange={(o) => { if (!o && !busy) setUnfiling(null); }} title={REFILE_WORDS.unfileTitle} description={REFILE_WORDS.unfileBody} returnFocus={back}
        footer={<><Button ref={keepBtn} variant="outline" onClick={() => setUnfiling(null)} disabled={busy} data-unfile-keep>{REFILE_WORDS.keep}</Button><Button busy={busy} disabled={busy} onClick={() => void unfile()} data-unfile-confirm>{REFILE_WORDS.unfile}</Button></>}>
        {problem ? <Notice tone="danger"><span data-unfile-problem>{problem}</span></Notice> : null}
      </Dialog>
    </>
  );
  return { actions, overlays };
}
