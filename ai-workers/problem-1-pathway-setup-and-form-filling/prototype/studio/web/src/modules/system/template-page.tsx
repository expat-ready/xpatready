// PF-120 part 3b (R1.120; SA-5-21, -22, -24, -25, -50, -61, -78; P-916, P-896 (4)): one ExpatReady template's workspace,
// /system/templates/:key. Part 1's `GET /api/system/templates/:key` (the catalogue facts, every version with its note, the
// drafts), one channel tab and language at a time: the editor (subject for email, the message, Save draft, the fields this
// channel allows with must-keep marks), a preview with fields as fields, and the versions newest first with Roll back.
// Publish asks for a change note and publishes the SAVED draft (with unsaved changes it reads "Save and publish": the text on
// screen is saved first, BR-4a); the version and draft the person saw travel with it, so a newer publish, another person's
// draft or a rollback since is a 409 shown in words with one action (Load the latest; Compare and move for an out-of-date
// draft, which never moves without the comparison: BR-4). A refusal (SA-5-25) shows on its field and in a summary; the
// draft stays as typed. An ExpatReady email is published and rolled back by a Platform Owner only (BR-2). "Send me a test"
// (part 3a, SA-5-78) goes to the signed-in person's own address only, never one typed. The server decides every rule.
import * as React from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { FoldOut } from "@/components/fold-out";
import { Button, Dialog, Field, Input, Notice, Pill, Table, Textarea } from "@/components/ui/controls";
import { queryClient } from "@/lib/api";
import { focusSoon as focusOnceDrawn } from "@/lib/focus-soon";
import { momentWords } from "./contract";
import { SystemFrame, takeArrival, useSystemStaff } from "./frame";
import { systemApi, SystemApiError, useSystemToken } from "./session";
import { NOT_YOURS } from "./placeholders/sections";
import { templatesQueryKey } from "./templates-page";
import {
  CHANNEL_WORDS, CODE_WORDS, DraftSaved, fieldsFor, hasWords, KIND_WORDS, LANGUAGE_WORDS, LANGUAGES, LIMITS, mayOn, previewParts, PRIORITY_WORDS, Published, PURPOSE_WORDS,
  STALE_CODES, Template, TEMPLATE_KEYS, TEMPLATES_COPY as C, TestSent, type Draft, type Version,
} from "./templates-contract";

type Words = { subject: string; body: string };
type Seen = { version: number; draft: string | null };
type Trouble = { code: string; title: string; words: string };
const wordsOf = (e: unknown) => e instanceof SystemApiError ? (CODE_WORDS[e.problem.code ?? ""] ?? e.message) : "Something went wrong. Nothing was changed; please try again.";
const troubleOf = (e: unknown): Trouble | null => e instanceof SystemApiError && (e.status === 409 || e.status === 404) && e.problem.code && e.problem.code !== "NOT_FOUND"
  ? { code: e.problem.code, title: e.problem.title ?? "Not done", words: wordsOf(e) } : null;
const wordFields = (e: unknown): Partial<Record<"subject" | "body", string>> | null => {
  const f = e instanceof SystemApiError ? e.problem.fields : undefined;
  if (!f || !(f.subject || f.body)) return null;
  return { ...(f.subject ? { subject: String(f.subject) } : {}), ...(f.body ? { body: String(f.body) } : {}) };
};

function Preview({ text, allowed }: { text: string; allowed: string[] }) {
  return <>{previewParts(text, allowed).map((p, i) => p.field === undefined ? <React.Fragment key={i}>{p.text}</React.Fragment>
    : <span key={i} className={`mx-0.5 inline-flex rounded border px-1 font-mono text-xs ${p.known ? "border-border bg-surface text-text-muted" : "border-danger/40 bg-danger/10 text-text-danger"}`}
      data-preview-field={p.field} title={p.known ? undefined : "Not a field of this template in this channel"}>{p.field}{p.known ? "" : " ✕"}</span>)}</>;
}

function TemplateBody() {
  const { key = "" } = useParams();
  const token = useSystemToken(), me = useSystemStaff();
  const keys = me.keys, roles = me.roles.map((r) => r.code);
  const mayRead = keys.includes(TEMPLATE_KEYS.read);
  const q = useQuery({ queryKey: ["sys", "template", key, token], enabled: !!token && mayRead, retry: false, refetchOnWindowFocus: false, queryFn: async () => Template.parse(await systemApi(`/templates/${encodeURIComponent(key)}`)) });
  const [params, setParams] = useSearchParams();
  const t = q.data;
  const channel = t?.channels.includes(params.get("channel") ?? "") ? params.get("channel")! : (t?.channels[0] ?? "EMAIL");
  const language = (LANGUAGES as readonly string[]).includes(params.get("language") ?? "") ? params.get("language")! : "en";
  const pane = `${channel}:${language}`;
  const [seen, setSeen] = React.useState<Record<string, Seen>>({});
  const [edits, setEdits] = React.useState<Record<string, Words>>({});
  const [errors, setErrors] = React.useState<Partial<Record<"subject" | "body", string>>>({});
  const [summary, setSummary] = React.useState<string | null>(null);
  const [trouble, setTrouble] = React.useState<Trouble | null>(null);
  const [done, setDone] = React.useState<string | null>(null);
  const [dialog, setDialog] = React.useState<null | { kind: "publish" } | { kind: "test" } | { kind: "compare" } | { kind: "rollback"; v: Version }>(null);
  const [saving, setSaving] = React.useState(false);
  const heading = React.useRef<HTMLHeadingElement>(null), bodyRef = React.useRef<HTMLTextAreaElement>(null);
  // Review r1 I2 (WCAG 2.4.3): a dialog closing gives focus back to the button that opened it, or to the heading when that
  // button is gone (Publish after a publish).
  const opener = React.useRef<string | null>(null);
  const back = () => (opener.current ? document.querySelector<HTMLElement>(opener.current) : null) ?? heading.current;
  const open = (d: NonNullable<typeof dialog>, from: string) => { opener.current = from; setDialog(d); };
  // The dialog unmounts as it closes, so its own focus return can lose the race: the page gives focus back itself.
  /** Breaker r2 m7: when the button pressed goes away (the page turned out of date, a notice was answered), focus moves to
   *  what now holds the next step, else the heading. */
  const focusSoon = (sel: string) => setTimeout(() => (document.querySelector<HTMLElement>(sel) ?? heading.current)?.focus(), 50);
  /** Review r2 I2: once a dialog's change has been read again, focus goes back to its opener if it is still there, else to the
   *  notice's next step (Load the latest, Compare and move), else the heading; never left on the page body. */
  const land = () => setTimeout(() => {
    if (document.querySelector("[role=dialog]")) return;
    const o = opener.current ? document.querySelector<HTMLElement>(opener.current) : null;
    (o ?? document.querySelector<HTMLElement>("[data-load-latest], [data-compare-open]") ?? heading.current)?.focus();
  }, 50);
  const shut = () => { setDialog(null); setTimeout(() => { if (!document.querySelector("[role=dialog]")) back()?.focus(); }, 0); };
  React.useEffect(() => { if (t && takeArrival()) heading.current?.focus(); }, [!!t]);   // eslint-disable-line react-hooks/exhaustive-deps -- the first answer after a sign-in

  const versions = t ? t.versions.filter((v) => v.channel === channel && v.language === language) : [];
  const draft: Draft | undefined = t?.drafts.find((d) => d.channel === channel && d.language === language);
  const cur = versions[0]?.version ?? 0;
  // What the person saw when this pane first showed (or after Load the latest, or their own change): never moved by a read.
  // Stored during the render that first shows the pane (React's "information from previous renders" pattern), once per pane.
  if (t && !seen[pane]) setSeen((s) => s[pane] ? s : { ...s, [pane]: { version: cur, draft: draft?.draft ?? null } });
  const saw = seen[pane] ?? { version: cur, draft: draft?.draft ?? null };
  const basis: Words = draft ? { subject: draft.subject ?? "", body: draft.body } : versions[0] ? { subject: versions[0].subject ?? "", body: versions[0].body } : { subject: "", body: "" };
  const shown = edits[pane] ?? basis;
  const dirty = !!edits[pane] && (edits[pane].subject !== basis.subject || edits[pane].body !== basis.body);
  // Review r1 I1: the text on screen was written on the version the person saw. When the published version has moved past it
  // (a colleague published while they typed; the save re-bases the draft on the server's newest), the draft is out of date
  // too, until "Compare and move" has shown the published wording (BR-4). With no draft and nothing typed, there is
  // nothing to move: what the person sees simply follows the newest version.
  if (t && seen[pane] && !draft && !dirty && seen[pane].version !== cur) setSeen((s) => ({ ...s, [pane]: { version: cur, draft: null } }));
  const behind = saw.version !== cur && (!!draft || dirty);
  const outdated = (!!draft && draft.baseVersion !== cur) || behind;
  const writtenOn = draft ? draft.baseVersion : behind ? saw.version : cur;   // breaker r3 m9: a saved draft's own base
  const email = channel === "EMAIL";
  // Breaker r1 m1: typing not yet saved in any pane asks before the tab is closed or reloaded.
  const unsavedAnywhere = dirty || Object.keys(edits).some((k) => k !== pane);
  React.useEffect(() => {
    if (!unsavedAnywhere) return;
    const ask = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", ask); return () => window.removeEventListener("beforeunload", ask);
  }, [unsavedAnywhere]);

  if (!mayRead) return <div className="mx-auto flex max-w-7xl flex-col gap-4" data-template-page><h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">{C.title}</h1>
    <Notice tone="warn"><span data-not-yours="/system/templates/:key">{NOT_YOURS}</span></Notice></div>;
  if (q.isError) {
    const e = q.error instanceof SystemApiError ? q.error : null;
    return <div className="mx-auto flex max-w-7xl flex-col gap-4" data-template-page><h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none">{C.title}</h1>
      {e?.status === 404 ? <Notice tone="warn" action={<Link to="/system/templates" className="text-sm text-text-link underline">Back to Templates</Link>}><span data-template-not-found>{C.notFound}</span></Notice>
        : <Notice tone="danger" title="Not available" action={e?.status === 403 ? null : <Button variant="outline" size="sm" onClick={() => void q.refetch()}>Retry</Button>}><span data-template-error>{e ? e.message : C.loadFailed}</span></Notice>}</div>;
  }
  if (!t) return <p role="status" className="text-sm text-text-muted" data-loading>Loading the template…</p>;

  const may = mayOn(t.kind, keys, roles);
  const allowed = fieldsFor(t, channel);
  const go = (k: string, v: string) => { setParams((old) => { const p = new URLSearchParams(old); p.set(k, v); return p; }, { replace: true }); setErrors({}); setSummary(null); setTrouble(null); };
  const setText = (w: Partial<Words>) => { setEdits((e) => ({ ...e, [pane]: { ...shown, ...w } })); setDone(null); };
  const refresh = async () => { await Promise.all([q.refetch(), queryClient.invalidateQueries({ queryKey: templatesQueryKey(token) })]); };
  /** Load the latest: the template read again. Typing on screen is kept (review r1 n3); a draft or typed text written on an
   *  older version stays out of date until Compare and move (review r1 I1), so the newest version is never published over
   *  unseen. */
  const latest = async (dropTyping = false) => {
    const r = await q.refetch(); const n = r.data;
    const v = n?.versions.filter((x) => x.channel === channel && x.language === language)[0]?.version ?? 0, d = n?.drafts.find((x) => x.channel === channel && x.language === language);
    // Breaker r1 M2: after another person's draft, Load the latest shows their draft in place of the typing (said in the notice).
    if (dropTyping) setEdits((e) => { const c = { ...e }; delete c[pane]; return c; });
    // Fresh review I1: a draft now on screen is read as written on its own base version (a colleague's newer draft is not
    // "your draft on version N-1"); only typing kept on screen stays on the version the person saw. A person's own older
    // draft still reads out of date through its base version.
    setSeen((s) => ({ ...s, [pane]: { version: edits[pane] && !dropTyping ? (s[pane]?.version ?? v) : (d ? d.baseVersion : v), draft: d?.draft ?? null } }));
    setErrors({}); setSummary(null); setTrouble(null);
  };
  /** Saves the text on screen as the draft; answers its token, or null when another person's draft would be replaced
   *  unseen (breaker r1 M2: the draft on the server is read first and must be the one this person read; the API's save takes
   *  no token, so this is the screen's check: a runtime row for the server's own, review r1 Pre-existing). */
  const save = async (w: Words, on: number = saw.version) => {
    const fresh = (await q.refetch()).data;
    const now = fresh?.drafts.find((x) => x.channel === channel && x.language === language);
    const newest = fresh?.versions.filter((x) => x.channel === channel && x.language === language)[0]?.version ?? 0;
    // Breaker r2 M1: a version published since the person looked (or since the comparison they read) is never saved under:
    // the server would re-base the draft on it and the warning would live only in this tab. Nothing is saved; the page
    // shows the draft as out of date, and Compare and move shows the newest wording first.
    if (newest !== on) { focusSoon("[data-compare-open]"); return null; }
    if ((now?.draft ?? null) !== saw.draft) {
      setTrouble({ code: "DRAFT_CHANGED", title: "The draft changed", words: now ? C.draftChanged(now.author) : C.draftGone });
      return null;
    }
    const r = DraftSaved.parse(await systemApi(`/templates/${encodeURIComponent(key)}/draft`, { method: "PUT", json: { channel, language, ...(email ? { subject: w.subject } : {}), body: w.body } }));
    // Read again before the typing is cleared, so no render shows "no draft, nothing typed" on a newer version (which would
    // let what the person saw follow it unseen).
    await q.refetch();
    setSeen((s) => ({ ...s, [pane]: { version: s[pane]?.version ?? cur, draft: r.draft } })); setEdits((e) => { const c = { ...e }; delete c[pane]; return c; });
    return r;
  };
  const failed = (e: unknown, title: string) => {
    setDone(null);   // breaker r3 m11: no earlier "published" or "saved" beside a later refusal
    const f = wordFields(e), tr = troubleOf(e);
    if (f) { setErrors(f); setSummary(title); } else if (tr) setTrouble(tr); else { setSummary(title); setErrors({}); setTrouble({ code: "ERROR", title, words: wordsOf(e) }); }
  };
  const saveDraft = async () => {
    setSaving(true); setErrors({}); setSummary(null); setTrouble(null); setDone(null);
    // A save on a newer version than the one seen leaves the out-of-date notice to say so (review r1 I1), not "saved".
    try { const r = await save(shown); if (r && r.baseVersion === saw.version) setDone(C.saved); if (r) await refresh(); } catch (e) { failed(e, "Not saved"); } finally { setSaving(false); focusSoon("[data-load-latest], [data-compare-open], [data-field=\"body\"]"); }   // breaker r3 m8
  };
  const insert = (f: string) => {
    const el = bodyRef.current, at = el ? el.selectionStart : shown.body.length, end = el ? el.selectionEnd : at, mark = `{{ ${f} }}`;
    const next = shown.body.slice(0, at) + mark + shown.body.slice(end);
    setText({ body: next });
    // FOCUS-FRAME: focus and the caret move once the new text is drawn in the box, never on a bet that the next frame
    // comes first (the same pattern #5586 fixed in the channel tabs).
    focusOnceDrawn(() => bodyRef.current, { ready: (b) => (b as HTMLTextAreaElement).value === next, then: (b) => (b as HTMLTextAreaElement).setSelectionRange(at + mark.length, at + mark.length) });
  };
  const tabs = t.channels;
  const onTabKey = (e: React.KeyboardEvent) => {
    const i = tabs.indexOf(channel), n = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length : -1;
    // PF120-K-FLAKE: focus moves now, not on the next frame: every tab is always drawn, and a late frame took focus back to
    // the tab while the person was already typing in the message (CI saved "Hello {{ client_na").
    if (n < 0) return; e.preventDefault(); go("channel", tabs[n]); e.currentTarget.querySelector<HTMLElement>(`#tpl-tab-${tabs[n]}`)?.focus();
  };
  const factLine = [`Recipient: ${t.recipient}`, `Module: ${t.owningModule}`, `Priority: ${PRIORITY_WORDS[t.priority] ?? t.priority}${t.priorityFeature ? ` (with ${t.priorityFeature})` : ""}`, `Release: ${t.release}`,
    `Purpose: ${PURPOSE_WORDS[t.defaultPurpose] ?? t.defaultPurpose}`, ...(t.firingClass ? [`Firing class ${t.firingClass}`] : []), t.featureOnly ? `Offered only to firms with ${t.featureOnly}` : "Offered to every firm"];
  const canPublish = may.publish && (!!draft || dirty) && !outdated;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4" data-template-page data-template-key={t.key}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none [overflow-wrap:anywhere]">{t.name}</h1><Pill tone="neutral">{KIND_WORDS[t.kind] ?? t.kind}</Pill></div>
          <p className="mt-1 font-mono text-xs text-text-muted [overflow-wrap:anywhere]">{t.key}</p>
          <p className="mt-1 text-sm" data-firms-get>{cur ? C.firmsGet(cur) : <span className="text-text-warn">{C.notYet}</span>} <span className="text-text-muted">· {CHANNEL_WORDS[channel]} · {LANGUAGE_WORDS[language]}</span></p>
        </div>
        <div className="flex flex-wrap gap-2">
          {may.test ? <Button variant="outline" onClick={() => open({ kind: "test" }, "[data-test-open]")} data-test-open>{C.testTitle}</Button> : null}
          {canPublish ? <Button onClick={() => open({ kind: "publish" }, "[data-publish-open]")} data-publish-open>Publish</Button> : null}
        </div>
      </header>
      <FoldOut className="rounded-lg border border-border bg-surface-raised px-4 py-2 text-sm" summaryClassName="font-medium" summary="Catalogue facts" data-facts><p className="mt-2 text-text-muted">{factLine.join(" · ")}</p></FoldOut>
      {may.readOnlyOwner ? <Notice tone="info" title="Read only for you"><span data-read-only>{C.readOnly}</span></Notice> : null}
      {done ? <Notice tone="ok"><span data-template-done>{done}</span></Notice> : null}
      {trouble ? <Notice tone={trouble.code === "ERROR" ? "danger" : "warn"} title={trouble.title} action={trouble.code === "DRAFT_OUTDATED"
          ? <Button variant="outline" size="sm" onClick={() => void latest().then(() => open({ kind: "compare" }, "[data-compare-open]"))} data-compare-open>Compare and move</Button>
          : STALE_CODES.has(trouble.code) ? <Button variant="outline" size="sm" onClick={() => void latest(trouble.code === "DRAFT_CHANGED").then(() => focusSoon('[data-field="body"]'))} data-load-latest>Load the latest</Button> : null}>
        <span data-template-trouble={trouble.code}>{trouble.words}</span></Notice> : null}

      <div role="tablist" aria-label="Channel" className="flex gap-1 border-b border-border" onKeyDown={onTabKey}>
        {tabs.map((c) => <button key={c} role="tab" type="button" id={`tpl-tab-${c}`} aria-selected={c === channel} aria-controls="tpl-panel" tabIndex={c === channel ? 0 : -1} data-channel-tab={c}
          className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${c === channel ? "border-primary text-text" : "border-transparent text-text-muted hover:text-text"}`} onClick={() => go("channel", c)}>{CHANNEL_WORDS[c] ?? c}</button>)}
      </div>
      <div id="tpl-panel" role="tabpanel" aria-labelledby={`tpl-tab-${channel}`} className="flex flex-col gap-4">
        <div role="group" aria-label="Language" className="flex items-center gap-2 text-sm"><span className="text-text-muted">Language</span>
          {LANGUAGES.map((l) => <Button key={l} size="sm" variant={l === language ? "default" : "outline"} aria-pressed={l === language} onClick={() => go("language", l)} data-language={l}>{LANGUAGE_WORDS[l]}</Button>)}</div>
        {summary && (errors.subject || errors.body) ? <Notice tone="danger" title={summary}><ul className="list-disc pl-5" data-refusal-summary>
          {errors.subject ? <li>Subject: {errors.subject}</li> : null}{errors.body ? <li>Message: {errors.body}</li> : null}</ul><span className="sr-only">Nothing was published.</span></Notice> : null}
        <div className="grid gap-4 lg:grid-cols-2">
          <section aria-label="Wording" className="flex min-w-0 flex-col gap-3">
            <p className="text-sm text-text-muted" data-draft-line>{draft ? C.draftLine(momentWords(draft.updatedAt), draft.author, draft.baseVersion, cur) : C.noDraft(cur)}{dirty ? <strong className="ml-1 text-text" data-unsaved> {C.unsaved}</strong> : null}</p>
            {outdated ? <Notice tone="warn" title="The draft is out of date" action={!may.edit ? null : <Button variant="outline" size="sm" onClick={() => open({ kind: "compare" }, "[data-compare-open]")} data-compare-open>Compare and move</Button>}>
              <span data-draft-outdated>{C.outdated(writtenOn, cur)}</span></Notice> : null}
            {may.edit ? <>
              {email ? <Field label="Subject" error={errors.subject ?? null}><Input value={shown.subject} maxLength={LIMITS.subject + 50} onChange={(e) => setText({ subject: e.target.value })} data-field="subject" aria-invalid={!!errors.subject || undefined} /></Field> : null}
              <Field label="Message" hint={`Up to ${LIMITS.body.toLocaleString("en")} characters.`} error={errors.body ?? null}>
                <Textarea ref={bodyRef} rows={10} value={shown.body} onChange={(e) => setText({ body: e.target.value })} data-field="body" aria-invalid={!!errors.body || undefined} /></Field>
              <div className="flex flex-wrap items-center gap-2">
                {!outdated ? <Button variant="outline" busy={saving} disabled={!dirty} onClick={() => void saveDraft()} data-save-draft>Save draft</Button> : null}
              </div>
              <div role="group" aria-label="Insert a field" className="flex flex-wrap items-center gap-1 text-sm"><span className="mr-1 text-text-muted">Insert a field:</span>
                {allowed.length ? allowed.map((f) => <Button key={f.field} size="sm" variant="outline" className="font-mono" onClick={() => insert(f.field)} data-insert-field={f.field}
                  aria-label={`Insert ${f.field}${f.mustKeep ? " (must keep)" : ""}`}>{f.mustKeep ? "🔒 " : ""}{f.field}</Button>) : <span className="text-text-muted">none in {CHANNEL_WORDS[channel]}</span>}</div>
            </> : <p className="whitespace-pre-wrap rounded-lg border border-border p-3 text-sm">{shown.body || "—"}</p>}
          </section>
          <section aria-label="Preview and versions" className="flex min-w-0 flex-col gap-4">
            <div className="rounded-lg border border-border bg-surface-raised p-4" data-preview>
              <h2 className="text-sm font-semibold">Preview</h2><p className="text-xs text-text-muted">{C.previewNote}</p>
              {email ? <p className="mt-3 font-medium [overflow-wrap:anywhere]" data-preview-subject><Preview text={shown.subject} allowed={allowed.map((f) => f.field)} /></p> : null}
              <p className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap text-sm [overflow-wrap:anywhere]" tabIndex={0} aria-label="Preview of the message" data-preview-body><Preview text={shown.body} allowed={allowed.map((f) => f.field)} /></p>
            </div>
            <div>
              <h2 className="mb-2 text-sm font-semibold">Versions · {CHANNEL_WORDS[channel]} · {LANGUAGE_WORDS[language]}</h2>
              {!versions.length && !draft ? <p className="text-sm text-text-muted" data-no-versions>No versions yet.</p>
                : <Table label="Versions" dense head={["Version", "State", "Published by · when", "Change note", ""]}>
                  {draft ? <tr data-version-row="draft"><td>Draft</td><td><Pill tone="info">Draft</Pill></td><td>{draft.author}<span className="block text-xs text-text-muted">{momentWords(draft.updatedAt)}</span></td><td>—</td><td /></tr> : null}
                  {versions.map((v) => <tr key={v.version} data-version-row={v.version}>
                    <td>{v.version}</td>
                    <td data-version-state><Pill tone={v.state === "Published" ? "ok" : "neutral"}>{v.state}</Pill></td>
                    <td>{v.publisher ?? "—"}<span className="block text-xs text-text-muted">{momentWords(v.publishedAt)}</span></td>
                    <td className="[overflow-wrap:anywhere]">{v.rollbackOf ? `Rollback of ${v.rollbackOf}: ` : ""}{v.note ?? "—"}</td>
                    <td>{v.state !== "Published" && may.rollback ? <Button size="sm" variant="outline" onClick={() => open({ kind: "rollback", v }, `[data-rollback-open="${v.version}"]`)} data-rollback-open={v.version}>Roll back to {v.version}</Button> : null}</td>
                  </tr>)}
                </Table>}
            </div>
          </section>
        </div>
      </div>
      {/* Breaker r2 m6: the page's own way back asks before unsaved typing is lost (BrowserRouter has no blocker for the
          console menu, as notifications-page.tsx says; a reload or closing the tab asks through beforeunload). */}
      <p><Link to="/system/templates" className="text-sm text-text-link underline" data-back-to-list
        onClick={(e) => { if (unsavedAnywhere && !window.confirm(C.leaveUnsaved)) e.preventDefault(); }}>← Templates</Link></p>

      {dialog?.kind === "publish" ? <PublishDialog returnFocus={back} ours={t.kind === "EXPATREADY_EMAIL"} next={cur + 1} dirty={dirty} onClose={() => shut()} run={async (note) => {
        let tokenNow = saw.draft;
        if (dirty) {
          try {
            const r = await save(shown);
            if (!r) { shut(); return null; }
            tokenNow = r.draft;
            // Review r1 I1: the save landed on a newer version than the one seen: stop before publishing over it unseen.
            if (r.baseVersion !== saw.version) { shut(); await refresh(); land(); return null; }
          } catch (e) { shut(); failed(e, "Not saved"); await refresh(); land(); return null; }
        }
        try {
          const r = Published.parse(await systemApi(`/templates/${encodeURIComponent(key)}/publish`, { method: "POST", json: { channel, language, note, expectedVersion: saw.version, draft: tokenNow ?? "" } }));
          setSeen((s) => ({ ...s, [pane]: { version: r.version, draft: null } })); setErrors({}); setSummary(null); setTrouble(null); setDone(C.published(r.version)); shut(); await refresh(); land(); return null;
        } catch (e) {
          const f = e instanceof SystemApiError ? e.problem.fields : undefined;
          if (f?.note) return String(f.note);
          shut(); failed(e, "Not published: check the wording."); await refresh(); land(); return null;
        }
      }} /> : null}
      {dialog?.kind === "rollback" ? <RollbackDialog returnFocus={back} v={dialog.v} next={cur + 1} cur={cur} email={email} onClose={() => shut()} run={async (reason) => {
        try {
          const r = Published.parse(await systemApi(`/templates/${encodeURIComponent(key)}/rollback`, { method: "POST", json: { channel, language, version: dialog.v.version, expectedVersion: saw.version, reason } }));
          setSeen((s) => ({ ...s, [pane]: { version: r.version, draft: s[pane]?.draft ?? null } })); setTrouble(null); setDone(C.rolledBack(r.version, dialog.v.version)); shut(); await refresh(); land(); return null;
        } catch (e) {
          const f = e instanceof SystemApiError ? e.problem.fields : undefined;
          if (f?.reason) return String(f.reason);
          const tr = troubleOf(e); if (tr) { shut(); setTrouble(tr); await refresh(); land(); return null; }
          return wordsOf(e);
        }
      }} /> : null}
      {dialog?.kind === "test" ? <TestDialog returnFocus={back} nothing={!draft && !cur} to={me.email} what={draft ? `the saved draft${draft.baseVersion ? ` (on version ${draft.baseVersion})` : ""}` : cur ? `version ${cur}` : "the saved draft"} dirty={dirty} whatsapp={!email}
        onClose={() => shut()} onSent={(s) => { setDone(C.testQueued(s.sentTo)); shut(); }}
        send={() => systemApi(`/templates/${encodeURIComponent(key)}/test-send`, { method: "POST", json: { channel, language } }).then((x) => TestSent.parse(x))} /> : null}
      {dialog?.kind === "compare" && (draft || dirty) ? <CompareDialog returnFocus={back} draft={shown} published={versions[0]} base={writtenOn} cur={cur} email={email} onClose={() => shut()} run={async () => {
        try {
          const r = await save(shown, cur);
          if (!r) { shut(); return null; }
          // Breaker r1 M1: a version published while the comparison was open leaves the draft out of date (no "now sits on").
          setSeen((s) => ({ ...s, [pane]: { version: cur, draft: s[pane]?.draft ?? null } })); setTrouble(null); setDone(r.baseVersion === cur ? C.moved(cur) : null); shut(); await refresh(); land(); return null;
        }
        catch (e) { return wordsOf(e); }
      }} /> : null}
    </div>
  );
}

const Wording = ({ subject, body, email, label }: { subject: string | null; body: string; email: boolean; label: string }) =>
  <div className="min-w-0 rounded-lg border border-border p-3 text-sm" aria-label={label} role="group">
    <p className="text-xs font-semibold text-text-muted">{label}</p>
    {email ? <p className="mt-1 font-medium [overflow-wrap:anywhere]">{subject || "—"}</p> : null}
    <p className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere]" tabIndex={0} aria-label={`${label}: the message`}>{body || "—"}</p></div>;   // breaker r3 m13: its scrolling box is reachable by keyboard

type Back = { returnFocus: () => HTMLElement | null };
function PublishDialog({ ours, next, dirty, onClose, run, returnFocus }: Back & { ours: boolean; next: number; dirty: boolean; onClose: () => void; run: (note: string) => Promise<string | null> }) {
  const [note, setNote] = React.useState(""), [error, setError] = React.useState<string | null>(null), [busy, setBusy] = React.useState(false);
  const go = async () => {
    if (!hasWords(note)) { setError(C.noteNeeded); return; }
    setBusy(true); setError(null);
    try { setError(await run(note.trim())); } finally { setBusy(false); }
  };
  return <Dialog open guard returnFocus={returnFocus} onOpenChange={(o) => { if (!o && !busy) onClose(); }} title={`${C.publishTitle(next)}${ours ? " · ExpatReady email" : ""}`} description={ours ? C.publishOurs : C.publishLead}
    footer={<><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button busy={busy} disabled={busy} onClick={() => void go()} data-publish-confirm>{dirty ? "Save and publish" : "Publish"}</Button></>}>
    <Field label={C.noteLabel} hint={C.noteHint} error={error}><Textarea rows={3} value={note} maxLength={LIMITS.note + 20} onChange={(e) => setNote(e.target.value)} data-field="note" aria-invalid={!!error || undefined} /></Field>
  </Dialog>;
}

function RollbackDialog({ v, next, cur, email, onClose, run, returnFocus }: Back & { v: Version; next: number; cur: number; email: boolean; onClose: () => void; run: (reason: string) => Promise<string | null> }) {
  const [reason, setReason] = React.useState(""), [error, setError] = React.useState<string | null>(null), [busy, setBusy] = React.useState(false);
  const go = async () => {
    if (!hasWords(reason)) { setError(C.reasonNeeded); return; }
    setBusy(true); setError(null);
    try { setError(await run(reason.trim())); } finally { setBusy(false); }
  };
  return <Dialog open wide guard returnFocus={returnFocus} onOpenChange={(o) => { if (!o && !busy) onClose(); }} title={C.rollbackTitle(v.version)} description={C.rollbackLead(v.version, next, cur)}
    footer={<><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button busy={busy} disabled={busy} onClick={() => void go()} data-rollback-confirm>Roll back</Button></>}>
    <Wording subject={v.subject} body={v.body} email={email} label={`Version ${v.version}`} />
    <Field label={C.reasonLabel} hint={C.reasonHint} error={error} className="mt-3"><Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} data-field="reason" aria-invalid={!!error || undefined} /></Field>
  </Dialog>;
}

function TestDialog({ to, what, dirty, whatsapp, onClose, onSent, send, returnFocus, nothing }: Back & { nothing: boolean; to: string; what: string; dirty: boolean; whatsapp: boolean; onClose: () => void; onSent: (s: TestSent) => void; send: () => Promise<TestSent> }) {
  const [busy, setBusy] = React.useState(false), [error, setError] = React.useState<string | null>(null);
  const go = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try { onSent(await send()); }
    catch (e) { const f = e instanceof SystemApiError ? e.problem.fields : undefined; setError(f && (f.subject || f.body) ? [f.subject, f.body].filter(Boolean).join(" ") : wordsOf(e)); }
    finally { setBusy(false); }
  };
  return <Dialog open returnFocus={returnFocus} onOpenChange={(o) => { if (!o) onClose(); }} title={C.testTitle} description={C.testLead(what)}
    footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button busy={busy} disabled={busy || dirty || nothing} onClick={() => void go()} data-test-send>Send</Button></>}>
    <p className="text-sm [overflow-wrap:anywhere]" data-test-to>{C.testTo(to)}</p>
    {whatsapp ? <p className="mt-2 text-sm text-text-muted">{C.testWhatsApp}</p> : null}
    {dirty ? <Notice tone="warn" className="mt-3"><span data-test-unsaved>{C.testUnsaved}</span></Notice>
      : nothing ? <Notice tone="warn" className="mt-3"><span data-test-nothing>{CODE_WORDS.NOTHING_TO_SEND}</span></Notice> : null}
    {error ? <Notice tone="danger" title="Not sent" className="mt-3"><span data-test-error>{error}</span></Notice> : null}
  </Dialog>;
}

function CompareDialog({ draft, published, base, cur, email, onClose, run, returnFocus }: Back & { draft: Words; published: Version | undefined; base: number; cur: number; email: boolean; onClose: () => void; run: () => Promise<string | null> }) {
  const [busy, setBusy] = React.useState(false), [error, setError] = React.useState<string | null>(null);
  return <Dialog open wide returnFocus={returnFocus} onOpenChange={(o) => { if (!o && !busy) onClose(); }} title={C.compareTitle} description={C.compareLead(base, cur, published?.rollbackOf ?? null)}
    footer={<><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button busy={busy} disabled={busy} onClick={() => { setBusy(true); void run().then((e) => { setError(e); setBusy(false); }); }} data-move-confirm>{C.moveTo(cur)}</Button></>}>
    <div className="grid gap-3 md:grid-cols-2" data-compare>
      <Wording subject={published?.subject ?? null} body={published?.body ?? ""} email={email} label={`Published now · version ${cur}`} />
      <Wording subject={draft.subject} body={draft.body} email={email} label="Your draft" />
    </div>
    {error ? <Notice tone="danger" title="Not moved" className="mt-3"><span data-compare-error>{error}</span></Notice> : null}
  </Dialog>;
}

export function TemplatePage() {
  return <SystemFrame crumbs={[{ label: C.title, to: "/system/templates" }, { label: "A template" }]}><TemplateBody /></SystemFrame>;
}
