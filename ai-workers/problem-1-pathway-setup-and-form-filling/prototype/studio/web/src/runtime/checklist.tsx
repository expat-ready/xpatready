// C6.4 (a) Documents panel (runtime lane; concept screens/M3-design-2026-11-04/documents/concept-draft.md §4, as changed by
// screens/C6.4-checkpoint/challenge-r2.md, approved by the tech lead on #1073): what each person on the case must provide,
// from the case's pinned release, with the reason for each line, its state in the team's words, and the case officer's
// actions (Request, Upload, Not applicable with a reason). Staff only. Every rule is the server's: the actions offered come
// from contracts/documents.ts, the words of each line from the engine; a refusal shows the server's own words.
import * as React from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { MenuRoot } from "@/components/ui/menu-root";   // PF-31: open only while its workspace tab is shown
import { MoreHorizontal } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiError, useActorId, useApi } from "@/lib/api";
import { Button, Dialog, Field, Input, Notice, Pill } from "@/components/ui/controls";
import { Skeleton } from "@/components/ui/skeleton";
import { Tip, TipProvider } from "@/components/status";   // PL22-K5-PLAIN (QA-1121): a tooltip on hover and focus for the icon-only line menu
import { StandIn } from "@/components/stand-in";
import { ACCEPT_FROM, MAX_OTHER_NAME, MISSING_STATES, NOT_APPLICABLE_FROM, REJECT_FROM, REQUEST_FROM, UPLOAD_FROM, WAIVE_FROM, type LineState, type StoredDocument } from "../../../contracts/documents";
import { lineId, noRetryOnRefusal } from "./questionnaire";
import { FoldOut } from "@/components/fold-out";
import { DocumentFlagsDialog } from "@/pages/case/document-flags/panel"; // CS-D7
import { DocumentReads } from "./document-reads";
import { DocumentPreview } from "./document-preview"; // CS-D5 part 2
import { OtherDocuments, type CaseKind, type OtherDocument } from "./other-documents"; // CS-D1u
import { resumableUpload, sessionEnded, type ResumableUploadHandle, type UploadState } from "@/lib/resumable-upload"; // CS-D1 part 3
import { endSession, staffToken, useStaffToken } from "@/modules/platform/session";
import { SignInCard } from "@/modules/platform/frame";
import { providedBy, providersRuleWords } from "./providers-words";
import { endSentence } from "@/lib/sentence"; // QA-254

/** What the panel reads of a line as the API answers it (api/src/case-checklist.ts StoredLine, from the engine's PersonLine
 *  in engine/runtime/case-checklist.ts). Declared here, not imported: the engine file reads Node modules the web build has not. */
type Missing = { key: string; question: string; answered: boolean; on: "case" | "person"; subject: string | null };
export type ChecklistLine = { id: string; label: string; lineage: string; reason: string; required: boolean; waivable?: boolean; never_waivable?: boolean; never_if?: string[]; who_words: string; quote: string | null; missing: Missing[];
  state: LineState; state_words: string; state_reason: string | null; state_by: string | null; state_at: string | null; version: number; documents: (StoredDocument & { scan?: string; scan_words?: string })[]; kept: boolean;
  /** C6.15: the substitute set the line uses (any one of / all of), and whether the person's files meet it. */
  set?: { name: string; mode: "any_one" | "all_together"; words: string; members: { key: string; name: string; standard: boolean; when_staff: string | null }[] } | null;
  set_status?: { met: boolean; words: string } | null;
  /** C6.17 (BR-6): a file from the stage before, to check for this application. */
  on_file?: { from: string; file_name: string; uploaded_at: string; words: string };
  /** C6.14: a line asked once for the application or the couple is one item with providers, and why each was named. */
  shared?: "application" | "couple" | null; providers?: { subject: string; label: string; role: string; why: string }[];
  providers_rule?: "type_roles" | "principal" | "changed" | null; providers_words?: string | null;
  providers_change?: { reason: string; by: string | null; at: string | null; defaults: boolean } | null;
  /** CS-D7 (map row 70): warnings from its current files' flags (expired, too old, notarisation needed: QA-758): never a block. */
  flag_warnings?: string[];
  /** AG9-REQUEST: the date the latest request asks for it by; an "Other" line the case officer named (AG-9-63). */
  due_on?: string | null; other?: boolean };
/** CS-D7 (3): a "Translation + translator's affidavit" line a document gives (api/src/case-document-flags.ts). */
type TranslationLine = { id: string; label: string; document_id: string; for_document: string; file_name: string; state: "needed" | "provided"; words: string; quote: string; source: string };
/** B102 (A6, BR-8): the person's age as the lines read it (engine/runtime/case-checklist.ts PersonAge). */
type Age = { years: number | null; on: string | null; why: string; worked_out: boolean };
type Person = { subject: string; label: string; role: string; applies: boolean; lines: ChecklistLine[]; waiting: ChecklistLine[]; not_needed: ChecklistLine[]; age?: Age; translations?: TranslationLine[];
  /** C6.14 BR-4: whether the person may provide a shared document today (the server's rule), and why not. */
  may_provide?: { ok: boolean; why: string };
  /** CS-D1u: the person's documents with no checklist line. */
  other_documents?: OtherDocument[] };
export type ChecklistView =
  | { derived: true; stand_in: "SI-14"; people: Person[]; basis: string; empty_release: boolean; ages_on_why: string; case_kinds?: CaseKind[];
      /** AG9-REQUEST (fresh review I-1): the firm's today and its default due date, in its own time zone (the server's). */
      due_today: string; due_default: string }
  | { derived: false; why: string };

const HAVE: readonly LineState[] = ["received", "being_checked", "approved"];
const TONE: Partial<Record<LineState, string>> = { requested: "info", received: "ok", being_checked: "info", approved: "ok", rejected: "danger", not_applicable: "neutral", waived: "neutral" };
const ROLE: Record<string, string> = { principal: "Principal applicant", spouse_or_partner: "Spouse or partner", child: "Child" };
/** AG9-REQUEST: a calendar date (YYYY-MM-DD) in words, "26 Dec 2026" (read in UTC: it has no time). */
const dueWords = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** AG9-REQUEST (fresh review I-1 on #6571): the firm's today and default due date as the server answers them (its own
 *  time zone, dueFor's day), never the browser's or UTC's: the Request dialog's first day and starting date. */
const DueDays = React.createContext<{ today: string; due: string } | null>(null);
/** AG9-REQUEST (review I-3): the lines Request all missing can ask (nothing received yet), and how many a date asks:
 *  the server's own rule (case-checklist.ts requestAll): a line already asked by that same date is not asked again. */
const missingOf = (lines: ChecklistLine[]) => lines.filter((l) => !l.kept && MISSING_STATES.includes(l.state));
const askedBy = (lines: ChecklistLine[], due: string) => missingOf(lines).filter((l) => l.due_on !== due).length;
/** Review I-4: focus goes back to the button that opened a dialog, or, when it cannot take focus now, to a place near it. */
const focusBack = (b: React.RefObject<HTMLButtonElement | null>, near: React.RefObject<HTMLElement | null>) => requestAnimationFrame(() => setTimeout(() => {
  if (b.current && !b.current.disabled) b.current.focus(); else near.current?.focus();
}, 0));
const when = (at: string) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
/** A question's words as a link's text: the engine quotes it ("Current marital status"); a screen reader should not read the marks. */
const unquoted = (q: string) => q.replace(/^["“]|["”]$/g, "");
/** A waiting line's reason without its closing "answer … first" clause, which the links below it say (no repeat). When its
 *  questions are all answered but do not work out together (Devin on #1073), the engine's "check …" words are kept whole. */
const whyWaiting = (r: string) => r.replace(/: answer .* first\.$/s, ".");
/** "n of m received": m the lines needed now (required), n those of them received, being checked or approved. */
export const received = (lines: ChecklistLine[]) => { const need = lines.filter((l) => l.required); return { n: need.filter((l) => HAVE.includes(l.state)).length, m: need.length }; };

/** The documents of one case, under the case view's query key so any answer change refreshes it (a line appears or goes). */
export function DocumentsPanel({ caseId, caseSubject, nameOf }: { caseId: string; caseSubject: string; nameOf: (actorId: string) => string }) {
  const actor = useActorId();
  // Copilot on #6420 (review n5, breaker R2-2): while a current file is still being checked for viruses, read again every
  // 5 s, so its line's words and its Accept come back when the check ends, without a reload.
  const q = useApi<ChecklistView>(["runtime", "view", caseId, "checklist", actor], `/runtime/cases/${caseId}/checklist`, { retry: noRetryOnRefusal,
    refetchInterval: (x) => { const v = x.state.data; return v && "people" in v && v.people.some((p) => p.lines.some((l) => l.documents.some((d) => d.current && (d.scan === "SCANNING" || d.scan === "SCAN_PENDING")))) ? 5000 : false; } });
  return (
    <section aria-labelledby="documents-h" className="rounded-xl border border-border bg-surface-raised" data-documents-panel>
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-border px-4 py-3">
        <h2 id="documents-h" tabIndex={-1} className="flex items-center gap-2 text-base font-semibold outline-none">Documents
          <StandIn id="SI-14" today="Requests, uploads and file states are kept here for the demo; the checklist rules are ours." later="Document storage, requests, versions and file status come from the team's document management module." /></h2>
        <p className="text-sm text-text-muted">What each person must provide, from the case's release. Each line says why it is there.</p>
      </header>
      {q.isLoading ? <div className="p-4"><Skeleton className="h-16 w-full" /></div>
        : q.isError ? <div className="p-4"><Notice tone="danger" title="The documents could not be loaded">{(q.error as Error).message}</Notice></div>
        : <Body caseId={caseId} caseSubject={caseSubject} d={q.data!} nameOf={nameOf} />}
    </section>
  );
}

function Body({ caseId, caseSubject, d, nameOf }: { caseId: string; caseSubject: string; d: ChecklistView; nameOf: (id: string) => string }) {
  if (!d.derived) return <div className="p-4"><Notice title="Not worked out for this combination">{d.why}</Notice></div>;
  if (d.empty_release) return <div className="p-4"><Notice tone="warn" title="This release has no document lines">{d.basis}</Notice></div>;
  return (
    <DueDays.Provider value={{ today: d.due_today, due: d.due_default }}><div className="divide-y divide-border">
      {d.people.length > 1 ? <CaseRequestAll caseId={caseId} people={d.people} /> : null}
      {d.people.map((p) => <PersonDocuments key={p.subject} caseId={caseId} caseSubject={caseSubject} p={p} people={d.people} nameOf={nameOf} kinds={d.case_kinds ?? []} />)}
      <p className="px-4 py-2 text-xs text-text-muted">{d.basis} {d.ages_on_why}</p>
    </div></DueDays.Provider>
  );
}

/** AG9-REQUEST (AG-9-9, review I-2): Request all missing for everyone on the case, in one action, by one date; one email
 *  per person. */
function CaseRequestAll({ caseId, people }: { caseId: string; people: Person[] }) {
  const qc = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [told, setTold] = React.useState<string | null>(null);
  const btn = React.useRef<HTMLButtonElement>(null), near = React.useRef<HTMLDivElement>(null);
  const all = people.flatMap((p) => p.lines), n = missingOf(all).length;
  return (
    <div className="px-4 py-2" data-case-request>
      <Button ref={btn} size="sm" variant="secondary" disabled={!n} onClick={() => { setTold(null); setOpen(true); }} data-request-case>Request all missing for everyone{n ? ` (${n})` : ""}</Button>
      <div ref={near} tabIndex={-1} role="status" className="text-xs text-text-muted outline-none [overflow-wrap:anywhere]" data-case-request-told>{told ? <p className="mt-1">{told}</p> : null}</div>
      {open ? <RequestDialog title="Request all missing for everyone" description="Asks each person on the case for what has nothing received yet, by one date, in one email each to their own link's address. A document already asked by that same date is not asked again." save="Request"
        willAsk={(due) => askedBy(all, due)}
        close={() => { setOpen(false); focusBack(btn, near); }}
        send={async (due) => {
          const r = await api<{ words: string; emails: { words: string }[] }>(`/runtime/cases/${caseId}/checklist/request-missing`, { method: "POST", json: { due_on: due } });
          setTold([r.words, ...r.emails.map((x) => x.words)].join(" "));
          await qc.invalidateQueries({ queryKey: ["runtime", "view", caseId] });
        }} /> : null}
    </div>
  );
}

function PersonDocuments({ caseId, caseSubject, p, people, nameOf, kinds }: { caseId: string; caseSubject: string; p: Person; people: Person[]; nameOf: (id: string) => string; kinds: CaseKind[] }) {
  const { n, m } = received(p.lines);
  const id = `docs-${p.subject}`;
  const qc = useQueryClient();
  // AG9-REQUEST (AG-9-9, AG-9-63): Request all missing for this person, and an Other document named for them, each with a
  // due date; what the request answered (emailed or not, in the server's words) shows under the buttons.
  const [ask, setAsk] = React.useState<null | "all" | "other">(null);
  const [told, setTold] = React.useState<string | null>(null);
  const allBtn = React.useRef<HTMLButtonElement>(null), otherBtn = React.useRef<HTMLButtonElement>(null), near = React.useRef<HTMLDivElement>(null);
  const missingN = missingOf(p.lines).length;
  const closeAsk = () => { const b = ask === "all" ? allBtn : otherBtn; setAsk(null); focusBack(b, near); };
  return (
    <section aria-labelledby={id} className="px-4 py-3" data-documents-person={p.subject}>
      <h3 id={id} className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold"><span className="[overflow-wrap:anywhere]">{p.label}</span>
        <span className="text-xs font-normal text-text-muted">{ROLE[p.role] ?? p.role}</span>
        {p.age ? <span className={`text-xs font-normal ${p.age.years === null ? "text-text-warn" : "text-text-muted"}`} data-age={p.age.years ?? ""}>{p.age.why}</span> : null}
        {m ? <span className="text-xs font-normal text-text-muted" data-received>{n} of {m} received</span> : null}</h3>
      {p.applies ? <div className="mt-1.5 flex flex-wrap gap-2" data-request-actions>
        <Button ref={allBtn} size="sm" variant="secondary" disabled={!missingN} onClick={() => { setTold(null); setAsk("all"); }} data-request-all>Request all missing{missingN ? ` (${missingN})` : ""}</Button>
        <Button ref={otherBtn} size="sm" variant="ghost" onClick={() => { setTold(null); setAsk("other"); }} data-add-other>Add other document…</Button>
      </div> : null}
      <div ref={near} tabIndex={-1} role="status" className="text-xs text-text-muted outline-none [overflow-wrap:anywhere]" data-request-told>{told ? <p className="mt-1">{told}</p> : null}</div>
      {ask ? <RequestDialog title={ask === "all" ? `Request all missing: ${p.label}` : `Add other document: ${p.label}`}
        description={ask === "all" ? `Asks ${p.label} for what has nothing received yet, by one date, in one email to their own link's address. A document already asked by that same date is not asked again.` : `A document the release does not list, asked of ${p.label} only, by the date you choose.`}
        save={ask === "all" ? "Request" : "Add and request"} named={ask === "other"} close={closeAsk} willAsk={ask === "all" ? (due) => askedBy(p.lines, due) : undefined}
        send={async (due, name) => {
          const r = ask === "all" ? await api<{ words: string; emails: { words: string }[] }>(`/runtime/cases/${caseId}/checklist/request-missing`, { method: "POST", json: { subject_id: p.subject, due_on: due } })
            : await api<{ request_email: string | null }>(`/runtime/cases/${caseId}/checklist/other`, { method: "POST", json: { subject_id: p.subject, name, due_on: due } });
          setTold("words" in r ? [r.words, ...r.emails.map((x) => x.words)].join(" ") : `${name} added and requested. ${r.request_email ?? ""}`.trim());
          await qc.invalidateQueries({ queryKey: ["runtime", "view", caseId] });
        }} /> : null}
      {!p.applies && !p.lines.length ? <p className="mt-1 text-sm text-text-muted" data-not-travelling>Not travelling with this application: nothing is asked of them.</p> : null}
      {p.applies && !p.lines.length && !p.waiting.length ? <p className="mt-1 text-sm text-text-muted">Nothing is needed from this person now.</p> : null}
      {p.lines.length ? <ul className="mt-2 divide-y divide-border rounded-lg border border-border">{p.lines.map((l) => <LineRow key={l.id} caseId={caseId} p={p} people={people} l={l} nameOf={nameOf} />)}</ul> : null}
      {p.translations?.length ? <ul className="mt-2 divide-y divide-border rounded-lg border border-border" aria-label={`Translations for ${p.label}`} data-translations>{p.translations.map((t) => (
        <li key={t.id} className="px-3 py-2.5 text-sm" data-translation-line={t.document_id} data-translation-state={t.state}>
          <p className="font-medium">{t.label} <Pill tone={t.state === "provided" ? "ok" : "warn"}>{t.state === "provided" ? "Provided" : "Needed"}</Pill></p>
          <p className="text-sm [overflow-wrap:anywhere]">{t.words}</p>
          <FoldOut className="mt-0.5" summaryClassName="text-xs text-text-link" summary="Source"><p className="mt-1 text-xs text-text-muted [overflow-wrap:anywhere]">“{t.quote}” ({t.source})</p></FoldOut>
        </li>))}</ul> : null}
      {p.waiting.length ? (
        <div className="mt-2" data-waiting>
          <p className="text-xs font-medium text-text-muted">May be needed</p>
          <ul className="mt-1 space-y-1">{p.waiting.map((l) => (
            <li key={l.id} className="rounded-lg border border-dashed border-border px-3 py-2 text-sm" data-waiting-line={l.lineage}>
              <span className="font-medium">{l.label}</span> <span className="text-xs text-text-muted">{l.who_words}</span>
              <p className="text-sm text-text-muted [overflow-wrap:anywhere]">{l.missing.length ? whyWaiting(l.reason) : l.reason}</p>
              {/* M3-S4 re-review m8: a never waivable line that may be needed blocks Ready to file until it is answered. */}
              {l.never_waivable ? <p className="text-sm font-medium" data-never-waivable>Never waived: Ready to file waits until this is answered and, if it is needed, received</p> : null}
              {l.missing.length ? <p className="text-sm">{l.missing.every((x) => x.answered) ? "Check, in the Agent view" : "Answer first, in the Agent view"}: {l.missing.map((x, i) => { const to = lineId(x.on === "case" ? caseSubject : x.subject ?? p.subject, x.key); return <React.Fragment key={x.key}>{i ? ", " : ""}<a className="text-text-link underline" href={`#${to}`} data-answer-first={x.key}
                // The Agent view opens the tab the question is on (the application's, or the person's) on the address
                // change; the same link twice is announced again.
                onClick={() => { if (window.location.hash === `#${to}`) window.dispatchEvent(new HashChangeEvent("hashchange")); }}>{unquoted(x.question)}{x.on === "case" ? " (for the application)" : ""}</a></React.Fragment>; })}</p> : null}
            </li>))}</ul>
        </div>) : null}
      <OtherDocuments caseId={caseId} subject={p.subject} label={p.label} docs={p.other_documents ?? []} kinds={kinds} nameOf={nameOf} />
      {p.not_needed.length ? (
        <FoldOut className="mt-2 text-sm" data-not-needed summaryClassName="text-xs font-medium text-text-muted" summary={<>Not needed now ({p.not_needed.length})</>}>
          <ul className="mt-1 space-y-1">{p.not_needed.map((l) => <li key={l.id} className="text-sm"><span className="font-medium">{l.label}</span>: <span className="text-text-muted">{l.reason}</span></li>)}</ul>
        </FoldOut>) : null}
    </section>
  );
}

function LineRow({ caseId, p, people, l, nameOf }: { caseId: string; p: Person; people: Person[]; l: ChecklistLine; nameOf: (id: string) => string }) {
  const qc = useQueryClient();
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [na, setNa] = React.useState<false | ReasonMode>(false);
  const [history, setHistory] = React.useState(false);
  const [providers, setProviders] = React.useState(false);
  const [flags, setFlags] = React.useState<string | null>(null); // CS-D7: the document whose flags are open
  const [details, setDetails] = React.useState(false);   // CS-D6 part 1: the current files' fingerprint, check and "Read by"
  const [preview, setPreview] = React.useState<StoredDocument | null>(null);   // CS-D5 part 2: the file being previewed
  const file = React.useRef<HTMLInputElement>(null);
  const member = React.useRef<string | null>(null); // C6.15: which member of the line's set the chosen file is
  // CS-D1 part 3 (R1.64): the file goes up on the platform's upload rail (door STAFF, the line in its metadata): a dropped
  // connection pauses and resumes from the server's offset in CS-D2's words; a refusal is the server's own words. The rail
  // takes the firm staff sign-in, so with none it shows on the line first.
  const token = useStaffToken();
  const [up, setUp] = React.useState<UploadState | null>(null);
  const [asked, setAsked] = React.useState(false);
  const handle = React.useRef<ResumableUploadHandle | null>(null);
  React.useEffect(() => () => handle.current?.abort(), []);
  const uploading = up?.phase === "uploading" || up?.phase === "paused" || up?.phase === "resumed";
  // Review and break M1 (WCAG 2.4.3): after every action and when a dialog closes, focus goes back to this line's ⋯ button,
  // which stays focusable while its request runs (aria-busy, not disabled), so the next Tab continues from the line.
  const trigger = React.useRef<HTMLButtonElement>(null);
  // After the next frame and one task more: a closing dialog hands focus back on its own timer, which must not win.
  const back = () => requestAnimationFrame(() => setTimeout(() => trigger.current?.focus(), 0));
  // QA-866: an upload or request ends on its own time, after the person may have moved on (another line's menu open, a
  // field). Focus comes back to ⋯ only while it is still with this line or nowhere (the page); moving it to this ⋯ from
  // another line's open menu would close that menu under the person's pointer.
  const backIfHere = () => requestAnimationFrame(() => setTimeout(() => {
    const a = document.activeElement, row = trigger.current?.closest("[data-line]");
    if (!a || a === document.body || (row && row.contains(a))) trigger.current?.focus();   // focus on a removed node falls to the body
  }, 0));
  const reload = () => qc.invalidateQueries({ queryKey: ["runtime", "view", caseId] });
  // Every refusal shows the server's own words on the line; a 409 (the line changed, or left the list) reloads the list.
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true); setError(null);
    try { await f(); await reload(); return true; }
    catch (e) { setError((e as Error).message); if (e instanceof ApiError && e.status === 409) await reload(); return false; }
    finally { setBusy(false); backIfHere(); }
  };
  // AG9-REQUEST (AG-9-6, AG-9-8): Request asks for a due date first (the dialog); what it answered shows on the line.
  const [requesting, setRequesting] = React.useState(false);
  const [told, setTold] = React.useState<string | null>(null);
  const accept = () => run(() => api(`/runtime/checklist-lines/${l.id}/accept`, { method: "POST", json: { version: l.version } }));   // AG9-REJECT (AG-9-7)
  // Copilot on #4841: a 401 or 403 keeps the upload (resumable-upload.ts rule 4): the line asks for the sign-in, and once
  // signed in the same upload resumes from the server's offset (retry()), never a second upload from byte 0.
  const [resume, setResume] = React.useState(false);
  const refusedWith = React.useRef<string | null>(null);   // the token the server refused: resume only with a new one
  const follow = (answer: Promise<string>) => {
    answer.then(() => { handle.current = null; return reload(); }, async (e: Error) => {
      setError(e.message);
      if (sessionEnded(e)) { refusedWith.current = staffToken(); if (refusedWith.current) endSession("NOT_SIGNED_IN"); setResume(true); signingIn.current = true; setAsked(true); return; }   // as staffApi: the session ends here, the card shows and takes focus
      handle.current = null; setUp(null);
      if (/changed after you opened it/.test(e.message)) await reload();
    }).then(() => { if (!handle.current) backIfHere(); });
  };
  const upload = (f: File) => {
    setError(null); setResume(false);
    handle.current = resumableUpload(f, { door: "STAFF", token: staffToken, meta: { lineId: l.id, version: String(l.version), ...(member.current ? { member: member.current } : {}) }, onState: setUp });
    follow(handle.current.done);
  };
  React.useEffect(() => { if (token && resume && handle.current && token !== refusedWith.current) { setResume(false); setError(null); follow(handle.current.retry()); } }, [token, resume]);
  // Review I-2 (WCAG 2.4.3): when the sign-in opens, the menu must not hand focus back to ⋯ (the card takes it).
  const signingIn = React.useRef(false), signInBox = React.useRef<HTMLDivElement>(null);
  // Review I-3 (round 2): also when the card is already showing and Upload is chosen again (no state change then).
  const focusCard = () => requestAnimationFrame(() => setTimeout(() => signInBox.current?.querySelector<HTMLElement>("input, button")?.focus(), 0));
  React.useEffect(() => { if (asked && !token) focusCard(); }, [asked, token]);
  const choose = (m: string | null) => { member.current = m; if (!staffToken()) { signingIn.current = true; setAsked(true); focusCard(); return; } file.current?.click(); };
  React.useEffect(() => { if (token && asked) { setAsked(false); back(); } }, [token, asked]);   // signed in: focus back on ⋯, Upload again
  const currents = l.documents.filter((d) => d.current), current = currents[0], earlier = l.documents.length - currents.length;
  const item = "flex cursor-pointer select-none items-center gap-2 rounded px-2 py-1.5 outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 data-[highlighted]:bg-surface";
  const label = `${l.label} for ${p.label}`;
  return (
    <li className="grid gap-x-4 gap-y-1 px-3 py-2.5 text-sm md:grid-cols-[minmax(0,14rem)_8rem_minmax(0,1fr)_auto]" data-line={l.id} data-state={l.state}>
      <div className="min-w-0"><p className="font-medium [overflow-wrap:anywhere]" data-line-label>{l.label}</p>
        <p className="text-xs text-text-muted" data-who>{l.who_words}</p>
        {l.shared ? <div className="mt-1 text-xs" data-shared={l.shared}>
          <p className="[overflow-wrap:anywhere]"><span className="font-medium">Shared</span> · Provided by <span data-providers>{providedBy(l)}</span></p>
          <p className="text-text-muted [overflow-wrap:anywhere]" data-providers-rule={l.providers_rule ?? ""}>{l.providers_rule === "changed" ? `Chosen by the case officer${l.providers_change?.at ? ` on ${when(l.providers_change.at)}` : ""}${l.providers_change?.by ? ` (${nameOf(l.providers_change.by)})` : ""}: ${l.providers_change?.reason ?? ""}` : providersRuleWords(l)}</p></div> : null}</div>
      {/* Break m3: a kept line says so once, in its reason (the API's words); no second "Kept" label. */}
      <div className="min-w-0"><Pill tone={TONE[l.state] ?? "neutral"}><span data-state-words>{l.state_words}</span></Pill>
        {/* M3-S4 (P-172): the release says this line can never be waived; Ready to file waits until it is received. */}
        {l.never_waivable ? <p className="mt-0.5 text-xs font-medium" data-never-waivable>{l.state === "not_applicable" || l.state === "waived" ? "Never waived now: it still blocks Ready to file; request it again" : l.never_if?.length ? `Never waived if ${l.never_if.join(", ")} calls for it: Ready to file waits until it is received or that answer rules it out` : "Never waived: Ready to file waits until it is received"}</p> : null}
        {l.state_reason ? <p className="mt-0.5 text-xs text-text-muted [overflow-wrap:anywhere]">{l.state_reason}</p> : null}
        {l.due_on && MISSING_STATES.includes(l.state) ? <p className="mt-0.5 text-xs" data-due-on={l.due_on}>Due {dueWords(l.due_on)}</p> : null}</div>
      <div className="min-w-0 text-sm [overflow-wrap:anywhere]"><p data-reason>{l.reason}</p>
        {/* WCAG 2.5.8 (batch #3518): a 24 px target, as the file name below it now is a button too. */}
        {l.quote ? <FoldOut className="mt-0.5" summaryClassName="inline-flex min-h-6 items-center text-xs text-text-link" summary="Source"><p className="mt-1 text-xs text-text-muted [overflow-wrap:anywhere]" data-quote>{l.quote}</p></FoldOut> : null}
        {l.set ? <div className="mt-1 text-xs" data-line-set={l.set.mode}><p>{l.set.words}</p>
          {l.set.members.filter((m) => m.when_staff).map((m) => <p key={m.key} className="text-text-muted">{m.name} is acceptable when: {m.when_staff}</p>)}
          {l.set_status ? <p className={l.set_status.met ? "text-text-muted" : "font-medium"} data-set-status={l.set_status.met ? "met" : "open"}>{l.set_status.words}</p> : null}</div> : null}
        <p className="mt-0.5 text-xs text-text-muted">{current ? <>{currents.length > 1 || current.member ? "Files" : "File"}: <span className="[overflow-wrap:anywhere]">{currents.map((d, i) => <React.Fragment key={d.id}>{i ? ", " : ""}
          {/* CS-D5 part 2 (concept S1): each current file's name opens its preview beside the case. */}
          <button type="button" className="inline-flex min-h-6 max-w-full items-center text-left text-text-link underline [overflow-wrap:anywhere]" aria-label={`Preview ${d.file_name}`} onClick={() => setPreview(d)} data-preview-open={d.id}>{d.file_name}</button>{d.member ? ` (${d.member.name})` : ""}
            {/* CS-D1 part 3 (AG-9-55): a file still being checked, or removed by the virus check, says so. */}
            {d.scan && d.scan !== "CLEAN" ? <span className={d.scan === "QUARANTINED" ? "font-medium text-text-danger" : ""} data-scan={d.scan}> · {d.scan_words}</span> : null}</React.Fragment>)}</span>{earlier ? ` · ${earlier} earlier` : ""}</> : "No file yet"}{l.state_at ? ` · Last change ${when(l.state_at)}${l.state_by ? ` by ${nameOf(l.state_by)}` : ""}` : ""}</p>
        {l.on_file ? <p className="mt-0.5 text-xs font-medium text-text-warn" data-on-file>{l.on_file.words}</p> : null}
        {(l.flag_warnings ?? []).map((w) => <p key={w} className="mt-0.5 text-xs font-medium text-text-warn" data-flag-warning>{w}</p>)}
        {up && up.phase !== "failed" ? <p role="status" className="mt-1 text-xs text-text-muted" data-upload-words={up.phase}>{up.phase === "done" ? "Uploaded" : up.phase === "uploading" ? `Uploading, ${up.words}` : up.words}</p> : null}
        {error ? <p role="alert" className="mt-1 text-xs text-text-danger" data-line-error>{error}</p> : null}
        <div role="status" className="text-xs text-text-muted" data-line-told>{told ? <p className="mt-1">{told}</p> : null}</div>
        {asked && !token ? <div ref={signInBox} className="mt-2 rounded-lg border border-border p-3" data-line-sign-in><p className="mb-2 text-xs text-text-muted">Uploads take your firm staff sign-in. Once signed in, choose Upload again.</p><SignInCard embedded /></div> : null}</div>
      <div className="flex items-start justify-end">
        <input ref={file} type="file" className="sr-only" tabIndex={-1} aria-hidden accept="application/pdf,image/jpeg,image/png" data-upload-input
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
        <MenuRoot modal={false}>
          <TipProvider><Tip tip={`Actions for ${label}`}><DropdownMenu.Trigger asChild><Button ref={trigger} size="sm" variant="ghost" aria-label={`Actions for ${label}`} aria-busy={busy || uploading || undefined} data-line-menu>
            {/* Review r2: a spinner while the line's request runs, without disabling the button (focus stays on it). */}
            {busy || uploading ? <span className="size-3.5 animate-spin motion-reduce:animate-none rounded-full border-2 border-current border-t-transparent" aria-hidden data-line-busy /> : <MoreHorizontal />}</Button></DropdownMenu.Trigger></Tip></TipProvider>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={4} onCloseAutoFocus={(e) => { if (signingIn.current) { signingIn.current = false; e.preventDefault(); } }} className="z-[70] min-w-[220px] rounded-lg border border-border bg-surface-raised p-1 text-sm shadow-lg">
              {/* AG9-REJECT (AG-9-7, AG-9-10): a file in review is accepted once its virus check passed (review I-1), or rejected with a reason the client reads. */}
              {ACCEPT_FROM.includes(l.state) && currents.length && currents.every((d) => !d.scan || d.scan === "CLEAN") ? <DropdownMenu.Item className={item} disabled={busy} onSelect={() => void accept()} data-action="accept">Accept the file</DropdownMenu.Item> : null}
              {REJECT_FROM.includes(l.state) && currents.length ? <DropdownMenu.Item className={item} onSelect={() => setNa("reject")} data-action="reject">Reject the file…</DropdownMenu.Item> : null}
              {REQUEST_FROM.includes(l.state) || l.state === "requested" ? <DropdownMenu.Item className={item} disabled={busy} onSelect={() => { setTold(null); setRequesting(true); }} data-action={l.state === "requested" ? "change-due" : "request"}>{l.state === "not_requested" ? "Request…" : l.state === "requested" ? "Change due date…" : "Request again…"}</DropdownMenu.Item> : null}
              {UPLOAD_FROM.includes(l.state) && !l.set ? <DropdownMenu.Item className={item} disabled={busy || uploading} onSelect={() => choose(null)} data-action="upload">Upload a file…</DropdownMenu.Item> : null}
              {UPLOAD_FROM.includes(l.state) && l.set ? l.set.members.map((m) => <DropdownMenu.Item key={m.key} className={item} disabled={busy || uploading} onSelect={() => choose(m.key)} data-action="upload" data-member={m.key}>Upload {m.name}…</DropdownMenu.Item>) : null}
              {NOT_APPLICABLE_FROM.includes(l.state) && !l.never_waivable ? <DropdownMenu.Item className={item} onSelect={() => setNa("not-applicable")} data-action="not-applicable">Not applicable…</DropdownMenu.Item> : null}
              {l.waivable && WAIVE_FROM.includes(l.state) ? <DropdownMenu.Item className={item} onSelect={() => setNa("waive")} data-action="waive">Waive…</DropdownMenu.Item> : null}
              {l.shared ? <DropdownMenu.Item className={item} onSelect={() => setProviders(true)} data-action="providers">Change providers…</DropdownMenu.Item> : null}
              {currents.map((d) => <DropdownMenu.Item key={d.id} className={item} onSelect={() => setFlags(d.id)} data-action="flags" data-document={d.id}>{currents.length > 1 ? `Flags: ${d.file_name}…` : "Document flags…"}</DropdownMenu.Item>)}
              {currents.length ? <DropdownMenu.Item className={item} onSelect={() => setDetails(true)} data-action="file-details">File details…</DropdownMenu.Item> : null}
              <DropdownMenu.Item className={item} onSelect={() => setHistory(true)} data-action="history">History</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </MenuRoot>
      </div>
      {requesting ? <RequestDialog title={`Request: ${label}`} description="The person is emailed at their own link's address with what is asked and the date." save="Request" initial={l.state === "requested" ? l.due_on ?? undefined : undefined}
        close={() => { setRequesting(false); back(); }}
        send={async (due) => {
          setError(null);
          try { const r = await api<{ request_email: string | null }>(`/runtime/checklist-lines/${l.id}/request`, { method: "POST", json: { version: l.version, due_on: due } }); setTold(r.request_email); await reload(); }
          // The line changed after the panel loaded (409): the dialog is stale, so it closes and the API's words show on the
          // line itself, as for the menu's other actions (C6.4-36), while the list reloads to the state now.
          catch (e) { if (e instanceof ApiError && e.status === 409) { setError(e.message); await reload(); return; } throw e; }
        }} /> : null}
      {na ? <NotApplicableDialog l={l} label={label} mode={na} close={() => { setNa(false); back(); }} done={reload} /> : null}
      {flags ? <DocumentFlagsDialog documentId={flags} label={label} close={() => { setFlags(null); back(); }} done={reload} /> : null}
      {providers ? <ProvidersDialog l={l} label={l.label} people={people} close={() => { setProviders(false); back(); }} done={reload} /> : null}
      {details ? <Dialog open onOpenChange={(o) => { if (!o) { setDetails(false); back(); } }} title={`File details: ${label}`}>
        <div className="min-w-0 space-y-5 [overflow-wrap:anywhere]" data-file-details>
          {currents.map((d) => <div key={d.id} className="space-y-2">{currents.length > 1 ? <p className="font-medium">{d.file_name}{d.member ? ` (${d.member.name})` : ""}</p> : null}<DocumentReads doc={d} /></div>)}
        </div>
      </Dialog> : null}
      {preview ? <DocumentPreview file={preview} label={label} uploadedBy={nameOf(preview.uploaded_by)} close={() => setPreview(null)}
        returnFocus={() => document.querySelector<HTMLElement>(`[data-line="${l.id}"] [data-preview-open="${preview.id}"]`) ?? trigger.current} /> : null}
      {history ? <Dialog open onOpenChange={(o) => { if (!o) { setHistory(false); back(); } }} title={`History: ${label}`}>
        <div className="min-w-0 space-y-2 text-sm [overflow-wrap:anywhere]" data-history>
          <p>{endSentence(`State: ${l.state_words}${l.state_at ? `, since ${when(l.state_at)}${l.state_by ? ` by ${nameOf(l.state_by)}` : ""}` : ""}${l.state_reason ? `. Reason: ${l.state_reason}` : ""}`)}</p>
          {l.documents.length ? <ul className="space-y-1">{[...l.documents].reverse().map((d) => <li key={d.id}>{d.file_name}{d.member ? ` (${d.member.name})` : ""} · {Math.max(1, Math.round(d.size_bytes / 1024))} KB · {when(d.uploaded_at)} by {nameOf(d.uploaded_by)}{d.current ? " · current" : ` · replaced ${d.superseded_at ? when(d.superseded_at) : ""}`}</li>)}</ul> : <p className="text-text-muted">No file yet.</p>}
          <p className="text-xs text-text-muted">Opening a file comes with Fill from documents. A full history of every state change is not built yet.</p>
        </div>
      </Dialog> : null}
    </li>
  );
}

/** AG9-REQUEST: the due date of a request (one line, all missing, or an Other document, which is also named), today or
 *  later in the firm's own time zone; it starts at the firm's default (REQUEST_DUE_DAYS on, Sample), both as the server
 *  answered them with the checklist (DueDays). The server decides; its refusal shows here. */
function RequestDialog({ title, description, save, named, initial, close, send, willAsk }: { title: string; description: string; save: string; named?: boolean; initial?: string; close: () => void; send: (due: string, name: string) => Promise<void>; willAsk?: (due: string) => number }) {
  const days = React.useContext(DueDays);
  const [due, setDue] = React.useState(initial ?? days?.due ?? "");
  const [name, setName] = React.useState("");
  const [err, setErr] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const sending = React.useRef(false);
  const go = async () => {
    if (sending.current) return;   // Enter pressed twice sends one request
    sending.current = true; setBusy(true); setErr(null);
    try { await send(due, name); close(); }
    catch (e) { setErr((e as Error).message); }
    finally { sending.current = false; setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) close(); }} title={title} description={description}
      footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button busy={busy} onClick={() => void go()} data-request-save>{save}</Button></>}>
      {/* A date field takes Enter without submitting its form in Chromium: Enter in either field sends the request. */}
      <form onSubmit={(e) => { e.preventDefault(); void go(); }} onKeyDown={(e) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) { e.preventDefault(); void go(); } }} className="space-y-3">
        {named ? <Field label="Document name"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_OTHER_NAME} data-other-name /></Field> : null}
        <Field label="Due date"><Input type="date" value={due} min={days?.today} onChange={(e) => setDue(e.target.value)} required aria-describedby={willAsk ? "request-will-ask" : undefined} data-request-due /></Field>
        {willAsk ? <p id="request-will-ask" className="text-sm" data-request-will-ask={willAsk(due)}>{((n) => (n ? `${n} document${n === 1 ? "" : "s"} will be asked by this date.` : "Everything missing is already asked by this date: nothing new will be asked."))(willAsk(due))}</p> : null}
      </form>
      {err ? <p role="alert" className="mt-2 text-sm text-text-danger [overflow-wrap:anywhere]" data-request-error>{err}</p> : null}
    </Dialog>
  );
}

/** Not applicable, (M3-S3, P-171 (6)) Waive on a line its release marks waivable, or (AG9-REJECT, AG-9-10) Reject the
 *  line's file: each needs a reason. A rejection's reason is the client's to read on their link page. */
type ReasonMode = "not-applicable" | "waive" | "reject";
const REASON_DIALOG: Record<ReasonMode, { title: string; description: string; save: string }> = {
  "not-applicable": { title: "Not applicable", description: "The line stays on the list with your reason; any file is kept.", save: "Mark not applicable" },
  waive: { title: "Waive", description: "The document is needed, but you waive it: the line stays on the list as Waived with your reason, your name and the time. Request it again to take the waiver back.", save: "Waive" },
  reject: { title: "Reject the file", description: "The client is asked to upload it again and reads your reason, so write it for them. The file is kept in the line's history; a new upload brings the line back to Received.", save: "Reject" },
};
function NotApplicableDialog({ l, label, mode, close, done }: { l: ChecklistLine; label: string; mode: ReasonMode; close: () => void; done: () => Promise<unknown> }) {
  const words = REASON_DIALOG[mode];
  const [reason, setReason] = React.useState("");
  const [err, setErr] = React.useState<{ field: string | null; other: string | null }>({ field: null, other: null });
  const [busy, setBusy] = React.useState(false);
  const sending = React.useRef(false);
  // QA-292 (WCAG 3.3.1): a refused Reason takes the focus to its field, so a keyboard or screen-reader user lands on the
  // field in error and hears its message, not the dialog it was pressed from.
  const reasonBox = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => { if (err.field) reasonBox.current?.focus(); }, [err]);
  const save = async () => {
    if (sending.current) return; // break m2: Enter pressed twice sends one request
    sending.current = true; setBusy(true); setErr({ field: null, other: null });
    try { await api(`/runtime/checklist-lines/${l.id}/${mode}`, { method: "POST", json: { reason, version: l.version } }); await done(); close(); }
    catch (e) {
      const f = e instanceof ApiError ? e.field("reason") : null;
      setErr({ field: f, other: f ? null : (e as Error).message });
      if (e instanceof ApiError && e.status === 409) await done();
    } finally { sending.current = false; setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) close(); }} title={`${words.title}: ${label}`} description={words.description}
      footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button busy={busy} onClick={() => void save()} data-na-save>{words.save}</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <Field label="Reason" error={err.field}><Input ref={reasonBox} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} data-na-reason /></Field>
      </form>
      {err.other ? <p role="alert" className="mt-2 text-sm text-text-danger">{err.other}</p> : null}
    </Dialog>
  );
}

/** C6.14 BR-6 (SA-1B-214 rule 2): the case officer chooses who provides a shared document, or goes back to the document
 *  type's defaults, always with a reason. People under 18, or whose age cannot be checked yet, cannot be ticked (the server
 *  says the same and decides; its words show here). */
function ProvidersDialog({ l, label, people, close, done }: { l: ChecklistLine; label: string; people: Person[]; close: () => void; done: () => Promise<unknown> }) {
  // Break minor 1: only people who may provide are ticked at the start (QA-332: the fallback is the principal, never a
  // person under 18; one of unknown age is named but cannot be ticked until their age shows 18 or older).
  const may = (id: string) => people.find((p) => p.subject === id)?.may_provide?.ok !== false;
  const [chosen, setChosen] = React.useState<string[]>((l.providers ?? []).map((x) => x.subject).filter(may));
  const [reason, setReason] = React.useState("");
  const [err, setErr] = React.useState<{ field: string | null; other: string | null }>({ field: null, other: null });
  const [busy, setBusy] = React.useState(false);
  const sending = React.useRef(false);
  const send = async (providers: string[] | null) => {
    if (sending.current) return;
    sending.current = true; setBusy(true); setErr({ field: null, other: null });
    try { await api(`/runtime/checklist-lines/${l.id}/providers`, { method: "POST", json: { providers, reason, version: l.version } }); await done(); close(); }
    catch (e) {
      const f = e instanceof ApiError ? e.field("reason") : null;
      setErr({ field: f, other: f ? null : (e as Error).message });
      if (e instanceof ApiError && e.status === 409) await done();
    } finally { sending.current = false; setBusy(false); }
  };
  const blocked = (p: Person) => (p.may_provide && !p.may_provide.ok ? p.may_provide.why : null);
  const candidates = people;
  return (
    <Dialog open onOpenChange={(o) => { if (!o) close(); }} title={`Who provides: ${label}`} description="One item for the whole application: whoever is ticked may upload it. Nobody under 18 provides a document; when no one else can, the principal applicant provides it."
      footer={<>{l.providers_change && !l.providers_change.defaults ? <Button variant="secondary" busy={busy} onClick={() => void send(null)} data-providers-defaults>Use the defaults</Button> : null}
        <Button variant="secondary" onClick={close}>Cancel</Button><Button busy={busy} disabled={!chosen.length} onClick={() => void send(chosen)} data-providers-save>Save providers</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); void send(chosen); }} className="space-y-3">
        <fieldset><legend className="text-sm font-medium">Providers</legend>
          <ul className="mt-1 space-y-1">{candidates.map((p) => { const no = blocked(p); return (
            <li key={p.subject}><label className={`flex items-center gap-2 text-sm ${no ? "text-text-muted" : ""}`}>
              <input type="checkbox" checked={chosen.includes(p.subject)} disabled={!!no && !chosen.includes(p.subject)} data-provider-option={p.subject}
                onChange={(e) => setChosen((c) => (e.target.checked ? [...c, p.subject] : c.filter((x) => x !== p.subject)))} />
              <span className="[overflow-wrap:anywhere]">{p.label}</span> <span className="text-xs text-text-muted">{ROLE[p.role] ?? p.role}</span></label>
              {no ? <p className="ml-6 text-xs text-text-muted [overflow-wrap:anywhere]" data-provider-blocked={p.subject}>{no}</p> : null}</li>); })}</ul>
        </fieldset>
        <Field label="Reason" error={err.field}><Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} data-providers-reason /></Field>
      </form>
      {l.providers_words ? <p className="mt-2 text-xs text-text-muted [overflow-wrap:anywhere]">Now: {l.providers_words}</p> : null}
      {err.other ? <p role="alert" className="mt-2 text-sm text-text-danger" data-providers-error>{err.other}</p> : null}
    </Dialog>
  );
}
