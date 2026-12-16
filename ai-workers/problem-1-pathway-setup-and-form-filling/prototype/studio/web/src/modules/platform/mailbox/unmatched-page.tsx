// PF-19ms (R1.52, PR 1; AG-10-12 "never silently dropped", AG-10-62 rule 4, AG-10-68 rule 7; concept screens/R1.52 BR-6,
// BR-7, BR-9; challenge M3, M4, M7, m7): My account → Unmatched (/platform/unmatched), the emails the app could not file.
// The server lists only what this person may see (firm entries with agent/communication:resolve-unmatched, their own
// personal ones), with its total, a page at a time ("Show more"), each row's masked "via" and its suggestions as labelled
// records the person may open. Link opens the app's Panel (focus kept, Escape closes, focus back to the row's Link):
// suggestions first as a radio group, then a search of the prospects the person may see (FO-2's own list), and "Add this
// address to [record]'s record?", off by default. A role without the key sees Link greyed with the reason (BR-9).
// A row a colleague linked first: "Already linked by a colleague", and the list refreshes (409 RESOLVED).
import * as React from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Button, Field, Input, Notice, Panel, Pill } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { PlatformFrame } from "@/modules/platform/frame";
import { staffApi, StaffApiError, useMe, useStaffToken } from "@/modules/platform/session";
import { KEY, LinkAnswer, ProspectItem, UnmatchedPage as Page, WORDS, type RecordLabel, type UnmatchedView } from "./contract";

const when = (at: string) => new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

function LinkPanel({ row, onClose, onDone, returnTo }: { row: UnmatchedView | null; onClose: () => void; onDone: (text: string) => void; returnTo: () => HTMLElement | null }) {
  const me = useMe();
  // Keyed by the opening (the caller's `key`): each opening starts fresh, one suggestion chosen for the person.
  const [choice, setChoice] = React.useState<RecordLabel | null>(() => (row?.suggestions.length === 1 ? row.suggestions[0]! : null));
  const [learn, setLearn] = React.useState(false);
  const [text, setText] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const maySearch = !!me.data?.keys.includes(KEY.prospectShow);
  const prospects = useQuery({ queryKey: ["fo", "prospects", "for-link"], enabled: !!row && maySearch && text.trim().length > 0, retry: false, staleTime: 60_000,
    queryFn: async () => z.array(ProspectItem).parse(await staffApi("/front-office/prospects")) });
  const needle = text.trim().toLowerCase();
  const found = needle ? (prospects.data ?? []).filter((p) => p.name.toLowerCase().includes(needle) || p.number.toLowerCase().includes(needle)).slice(0, 20)
    .map((p): RecordLabel => ({ record: { kind: "fo-prospect", id: p.id }, label: `Prospect · ${p.name} (${p.number})` }))
    .filter((p) => !row?.suggestions.some((s) => s.record.id === p.record.id)) : [];
  const same = (a: RecordLabel | null, b: RecordLabel) => !!a && a.record.kind === b.record.kind && a.record.id === b.record.id;
  const short = (l: string) => l.replace(/^(Prospect|Lead) · /, "").replace(/ \([^)]*\)$/, "");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!row || busy) return;
    if (!choice) { setProblem(WORDS.pick); return; }
    setBusy(true); setProblem(null);
    try {
      LinkAnswer.parse(await staffApi(`/platform/unmatched/${row.id}/link`, { method: "POST", json: { record: choice.record, learnAddress: learn } }));
      onDone(WORDS.linked);
    } catch (x) {
      if (x instanceof StaffApiError && x.problem.code === "RESOLVED") { onDone(WORDS.alreadyLinked); return; }
      setProblem(x instanceof StaffApiError ? x.message : "Something went wrong. Nothing was linked. Please try again.");
    } finally { setBusy(false); }
  };
  const option = (r: RecordLabel, group: string) => (
    <label key={`${group}:${r.record.id}`} className="flex items-start gap-2 py-1 text-sm">
      <input type="radio" name="link-record" className="mt-0.5 size-4" checked={same(choice, r)} onChange={() => setChoice(r)} data-link-option={r.record.id} />
      <span className="[overflow-wrap:anywhere]">{r.label}</span>
    </label>
  );
  return (
    <Panel open={!!row} onOpenChange={(o) => { if (!o) onClose(); }} title={WORDS.linkTitle} description={row ? `${row.subject ?? "(no subject)"} · from ${row.from}` : undefined} returnFocus={returnTo}
      footer={<><Button variant="outline" onClick={onClose}>Close</Button><Button type="submit" form="link-form" busy={busy} disabled={busy} data-link-submit>{WORDS.link}</Button></>}>
      <form id="link-form" onSubmit={submit} noValidate className="flex flex-col gap-4">
        {problem ? <Notice tone="danger"><span data-link-problem>{problem}</span></Notice> : null}
        <fieldset>
          <legend className="mb-1 text-sm font-medium">{WORDS.suggested}</legend>
          {row?.suggestions.length ? row.suggestions.map((s) => option(s, "s")) : <p className="text-sm text-text-muted">No suggestion.</p>}
          {row && row.moreSuggestions > 0 ? <p className="text-xs text-text-muted">{WORDS.more(row.moreSuggestions)}</p> : null}
        </fieldset>
        {maySearch ? (
          <div>
            <Field label={WORDS.search} hint={WORDS.searchHint}>
              <Input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" data-link-search />
            </Field>
            {needle ? (
              <fieldset className="mt-2" aria-label="Search results">
                {prospects.isLoading ? <p role="status" className="text-sm text-text-muted">Searching…</p> : found.length ? found.map((f) => option(f, "f")) : <p className="text-sm text-text-muted" data-link-none>{WORDS.noResults}</p>}
              </fieldset>
            ) : null}
          </div>
        ) : null}
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5 size-4" checked={learn} onChange={(e) => setLearn(e.target.checked)} disabled={!choice} data-link-learn />
          <span>{choice ? WORDS.learn(short(choice.label)) : "Add this address to the record you choose?"}</span>
        </label>
      </form>
    </Panel>
  );
}

function Unmatched() {
  const token = useStaffToken(), qc = useQueryClient(), toast = useToast();
  const key = ["pf", "unmatched", token];
  const q = useInfiniteQuery({ queryKey: key, enabled: !!token, retry: false, initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => Page.parse(await staffApi(`/platform/unmatched${pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : ""}`)),
    getNextPageParam: (last) => last.next });
  const [open, setOpen] = React.useState<UnmatchedView | null>(null);
  // Each opening is a fresh panel (its own choice and search); closing keeps the same one, so it closes as itself and
  // gives the focus back (a key change on close would unmount it, and the focus would fall to the page).
  const [opening, setOpening] = React.useState(0);
  const linkButtons = React.useRef(new Map<string, HTMLButtonElement>());
  const heading = React.useRef<HTMLHeadingElement>(null);
  /** The row whose Link opened the panel, kept after it closes so Escape or Close sends the focus back to that button (break M1). */
  const opener = React.useRef<string | null>(null);
  const [left, setLeft] = React.useState<string | null>(null);

  if (q.isError) return <Notice tone="danger" title="Could not load Unmatched" action={<Button variant="outline" onClick={() => void q.refetch()}>Try again</Button>}>{q.error instanceof StaffApiError ? q.error.message : "Please try again."}</Notice>;
  if (!q.data) return <p role="status" className="text-sm text-text-muted" data-loading>Loading…</p>;
  const pages = q.data.pages, first = pages[0]!, rows = pages.flatMap((p) => p.items), canLink = first.canLink;
  const done = async (text: string) => {
    const id = open?.id ?? null, i = rows.findIndex((r) => r.id === id);
    // The focus goes to the next row's Link (the linked row leaves the list), else the heading (WCAG 2.4.3).
    setLeft(rows[i + 1]?.id ?? rows[i - 1]?.id ?? null);
    opener.current = null;
    setOpen(null);
    toast.push({ tone: text === WORDS.linked ? "ok" : "info", text });
    await qc.invalidateQueries({ queryKey: key });
  };
  return (
    <div className="flex flex-col gap-4">
      <h2 ref={heading} tabIndex={-1} className="text-base font-semibold outline-none" data-unmatched-total={first.total}>{first.total === 1 ? "1 email to file" : `${first.total} emails to file`}</h2>
      {!canLink && rows.length ? <p className="text-sm text-text-muted" data-unmatched-no-key>{WORDS.cannotFile}</p> : null}
      {rows.length ? (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface-raised" aria-label="Unmatched emails">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-2 p-4 md:flex-row md:items-start md:justify-between" data-unmatched-row={r.id}>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium [overflow-wrap:anywhere]">{r.subject ?? "(no subject)"}</p>
                <p className="text-xs text-text-muted [overflow-wrap:anywhere]">From {r.from} · {when(r.sentAt)} · <span data-unmatched-via>{WORDS.via(r.via)}</span>{r.mailbox === "PERSONAL" ? " · your own mailbox" : ""}</p>
                {r.suggestions.length ? (
                  <ul className="mt-1 flex flex-wrap gap-1" aria-label="Suggested records">
                    {r.suggestions.map((s) => <li key={s.record.id}><Pill tone="info">{s.label}</Pill></li>)}
                    {r.moreSuggestions > 0 ? <li className="text-xs text-text-muted">{WORDS.more(r.moreSuggestions)}</li> : null}
                  </ul>
                ) : null}
              </div>
              <div className="shrink-0">
                <Button ref={(el) => { if (el) linkButtons.current.set(r.id, el); else linkButtons.current.delete(r.id); }} variant="outline" disabled={!canLink}
                  aria-describedby={canLink ? undefined : "unmatched-why"} onClick={() => { opener.current = r.id; setLeft(null); setOpening((n) => n + 1); setOpen(r); }} data-unmatched-link={r.id}>{WORDS.link}</Button>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-text-muted" data-unmatched-empty>{WORDS.unmatchedEmpty}</p>}
      {!canLink ? <span id="unmatched-why" className="sr-only">{WORDS.cannotFile}</span> : null}
      {q.hasNextPage ? <div><Button variant="outline" busy={q.isFetchingNextPage} disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} data-unmatched-more>Show more ({rows.length} of {first.total} shown)</Button></div> : null}
      <LinkPanel key={opening} row={open} onClose={() => setOpen(null)} onDone={(t) => void done(t)}
        returnTo={() => (left ? linkButtons.current.get(left) : opener.current ? linkButtons.current.get(opener.current) : null) ?? heading.current} />
    </div>
  );
}

export function UnmatchedPage() {
  return (
    <PlatformFrame crumbs={[{ label: WORDS.unmatchedTitle }]}>
      <h1 className="mb-1 text-2xl font-semibold">{WORDS.unmatchedTitle}</h1>
      <p className="mb-4 text-sm text-text-muted">{WORDS.unmatchedIntro}</p>
      <Unmatched />
    </PlatformFrame>
  );
}
