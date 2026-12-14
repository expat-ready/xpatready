// PF-20s (R1.36; concept screens/R1.36-PF-20s BR-1..BR-7, BR-9, BR-10; AG-16-50, AG-16-51): My account › Automatic messages.
// One row per automatic message (a registered recipe of any module), grouped by module, each with the three choices of
// AG-16-50 as toggle buttons (aria-pressed; never a radiogroup, so an arrow key cannot switch a live message off:
// challenge M2) and its timing in one plain sentence, read-only, linking to Advanced › Timings (AG-16-51).
//   * Off: POST …/off; when people are in it, a dialog names them first (Cancel focused). The server ends their runs and
//     cancels their queued messages in one transaction (check_pf20_engine DW4); its counts are said back.
//   * Send automatically: every step not AUTO is set AUTO first, then POST …/on, so no step sends in a mode not chosen;
//     a refusal stops there, shows the server's words on the row, and the row re-reads the stored state.
//   * Ask me first: shown, not selectable, until held messages can be approved (Lead 26 on #5118, Question 1).
// The server decides (agent/template:configure); a refusal shows its words.
import * as React from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Notice } from "@/components/ui/controls";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/lib/api";
import { cn } from "@/lib/utils";
import { isRefusal, NoAccess } from "@/components/ui/no-access";
import { PlatformFrame } from "../frame";
import { staffApi, StaffApiError, useStaffToken } from "../session";
import { ASK_NOT_YET, CHOICES, choiceOf, CONFIGURE_KEY, moduleLabel, RECIPES_PATH, TIMINGS_PATH, timingSentence, type Choice, type Recipe, type SwitchResult } from "./contract";

const KEY = (t: string | null) => ["pf", "automatic-messages", t];
const words = (e: unknown) => e instanceof StaffApiError && e.status < 500 ? e.message : "Not changed. Try again.";
const people = (n: number) => `${n} ${n === 1 ? "person is" : "people are"}`;
const enc = encodeURIComponent;

function Choices({ r, busy, locked, onPick }: { r: Recipe; busy: boolean; locked: boolean; onPick: (c: Exclude<Choice, "MIXED">) => void }) {
  const now = choiceOf(r), id = `auto-msg-${r.key.replace(/\./g, "-")}`;
  return (
    <div role="group" aria-labelledby={`${id}-h`} className="flex flex-col gap-1 sm:inline-flex sm:flex-row sm:gap-0 sm:rounded-lg sm:border sm:border-border-strong" data-auto-choices>
      {CHOICES.map((c, i) => {
        const pressed = now === c.value, notYet = c.value === "ASK";
        return (
          <button key={c.value} type="button" aria-pressed={pressed}
            aria-disabled={locked || (notYet && !pressed) || undefined} aria-describedby={notYet ? "auto-msg-ask-note" : undefined} aria-busy={busy || undefined}
            data-auto-choice={c.value}
            onClick={() => { if (locked || pressed || notYet) return; onPick(c.value); }}
            className={cn("min-h-11 rounded-lg border border-border-strong px-3 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40 sm:min-h-9 sm:rounded-none sm:border-0",
              i > 0 && "sm:border-l sm:border-border-strong", i === 0 && "sm:rounded-l-lg", i === CHOICES.length - 1 && "sm:rounded-r-lg",
              pressed ? "bg-primary text-primary-foreground" : "bg-surface text-text hover:bg-text/5",
              notYet && !pressed && "cursor-not-allowed bg-surface-sunken text-text-muted hover:bg-surface-sunken")}>
            {c.label}
          </button>
        );
      })}
    </div>
  );
}

function Row({ r, busy, locked, problem, said, onPick }: { r: Recipe; busy: boolean; /** Break MI-1: one change at a time on the page. */ locked: boolean; problem: string | null; said: string | null; onPick: (r: Recipe, c: Exclude<Choice, "MIXED">) => void }) {
  const id = `auto-msg-${r.key.replace(/\./g, "-")}`;
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-5 py-4" data-auto-row={r.key}>
      <div className="min-w-0 flex-1 basis-72">
        <h3 id={`${id}-h`} className="text-base font-semibold [overflow-wrap:anywhere]">{r.label}</h3>
        {r.description ? <p className="mt-1 text-sm text-text-muted">{r.description}</p> : null}
        {r.registered ? <>
          <p className="mt-2 text-sm" data-auto-timing>{timingSentence(r.steps)} <Link to={`${TIMINGS_PATH}#${enc(r.key)}`} className="text-text-link underline underline-offset-4" data-auto-timings-link aria-label={`Change timings for ${r.label}`}>Change timings</Link></p>
          <p className="mt-1 text-xs text-text-muted" data-auto-running>{r.running === 1 ? "1 person in it now" : `${r.running} people in it now`}{choiceOf(r) === "MIXED" ? " · Set per message: choose one to set every message" : ""}</p>
        </> : <p className="mt-2 text-sm text-text-muted" data-auto-unregistered>No longer offered. It does not send.</p>}
        {said ? <p role="status" className="mt-1 text-sm text-text-ok" data-auto-said>{said}</p> : null}
        {problem ? <p role="alert" className="mt-1 text-sm text-text-danger" data-auto-problem>{problem}</p> : null}
      </div>
      {r.registered ? <Choices r={r} busy={busy} locked={locked} onPick={(c) => onPick(r, c)} /> : null}
    </li>
  );
}

function Body() {
  const token = useStaffToken(), qc = useQueryClient(), toast = useToast();
  const q = useQuery({ queryKey: KEY(token), enabled: !!token, retry: false, queryFn: () => staffApi<Recipe[]>(RECIPES_PATH) });
  const [busy, setBusy] = React.useState<string | null>(null);
  const [note, setNote] = React.useState<{ key: string; problem?: string; said?: string } | null>(null);
  const [asking, setAsking] = React.useState<Recipe | null>(null);
  const cancelRef = React.useRef<HTMLButtonElement>(null), lastAsked = React.useRef<string | null>(null);

  const reread = () => qc.invalidateQueries({ queryKey: KEY(token) });
  const switchOff = async (r: Recipe) => {
    setAsking(null); setBusy(r.key); setNote(null);
    try {
      const out = await staffApi<SwitchResult>(`${RECIPES_PATH}/${enc(r.key)}/off`, { method: "POST", json: {} });
      const said = out.cancelledSteps ? `Switched off: ${out.cancelledSteps} queued ${out.cancelledSteps === 1 ? "message" : "messages"} cancelled.` : "Switched off.";
      setNote({ key: r.key, said }); toast.push({ tone: "ok", text: `${r.label}: ${said}` });
    } catch (e) { setNote({ key: r.key, problem: words(e) }); } finally { await reread(); setBusy(null); }
  };
  const sendAutomatically = async (r: Recipe) => {
    setBusy(r.key); setNote(null);
    const set: number[] = [];
    try {
      for (const s of r.steps.filter((x) => x.mode !== "AUTO")) { await staffApi(`${RECIPES_PATH}/${enc(r.key)}/steps/${s.position}`, { method: "PATCH", json: { mode: "AUTO" } }); set.push(s.position); }
      // Always asked (break MI-2): the page's `on` may be old; switching on what is on changes nothing on the server.
      await staffApi<SwitchResult>(`${RECIPES_PATH}/${enc(r.key)}/on`, { method: "POST", json: {} });
      setNote({ key: r.key, said: "Saved: sent automatically." }); toast.push({ tone: "ok", text: `${r.label}: sent automatically` });
    } catch (e) {
      // Break MA-4: say what did change before the refusal, never "Not changed" after a part was saved.
      const part = set.length ? `Partly changed: ${set.map((n) => `message ${n}`).join(" and ")} set to send automatically; the rest is not changed. ` : "";
      // Review round 2 Nit 10 (break NEW-2): after a part was changed, a server failure ends with "Try again." only.
      setNote({ key: r.key, problem: part ? `${part}${e instanceof StaffApiError && e.status < 500 ? e.message : "Try again."}` : words(e) });
    } finally { await reread(); setBusy(null); }
  };
  /** Review r1 I3: Off reads the people in it now, not the count the page loaded with, before it decides on the dialog. */
  const offFresh = async (r: Recipe) => {
    setBusy(r.key); setNote(null);
    let now: Recipe | undefined;
    // Break round 2 NEW-3: read outside the page's own query, so a failed read stays on this row, not the whole page.
    try { const all = await staffApi<Recipe[]>(RECIPES_PATH); qc.setQueryData(KEY(token), all); now = all.find((x) => x.key === r.key); }
    catch (e) { setNote({ key: r.key, problem: words(e) }); setBusy(null); return; }
    setBusy(null);
    if (!now) { setNote({ key: r.key, problem: "There is no such automatic message." }); return; }
    if (now.on && now.running > 0) { lastAsked.current = now.key; setAsking(now); } else void switchOff(now);
  };
  const pick = (r: Recipe, c: Exclude<Choice, "MIXED">) => {
    if (busy !== null) return;
    if (c === "OFF") void offFresh(r);
    else if (c === "AUTO") void sendAutomatically(r);
  };

  const header = (
    <header>
      <h1 className="text-2xl font-semibold">Automatic messages</h1>
      <p className="mt-1 text-sm text-text-muted">Messages your firm sends by itself. Choose for each one whether it is sent.</p>
    </header>
  );
  const wrap = (body: React.ReactNode) => <div className="mx-auto flex max-w-4xl flex-col gap-5">{header}{body}</div>;
  if (isRefusal(q.error)) return wrap(<NoAccess need={CONFIGURE_KEY} data-auto-refused />);   // QA-1180: the shared not-allowed state
  if (q.isError) return wrap(<Notice tone="danger" title="Could not load the automatic messages" action={<Button variant="secondary" size="sm" onClick={() => void q.refetch()}>Try again</Button>}><span data-auto-error>{words(q.error)}</span></Notice>);
  if (!q.data) return wrap(<div role="status" aria-label="Loading the automatic messages" className="flex flex-col gap-3" data-loading>{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>);
  if (!q.data.length) return wrap(<p className="rounded-xl border border-border bg-surface-raised px-5 py-6 text-sm text-text-muted" data-auto-empty>No automatic messages yet. They appear here when a part of the product offers one.</p>);
  const modules = [...new Set(q.data.map((r) => r.module))];
  return wrap(<>
    <p id="auto-msg-ask-note" className="text-sm text-text-muted" data-auto-ask-note><span className="font-medium text-text">Ask me first</span> — {ASK_NOT_YET}</p>
    {modules.map((m) => (
      <section key={m} aria-labelledby={`auto-mod-${m}`} className="rounded-xl border border-border bg-surface-raised" data-auto-module={m}>
        <h2 id={`auto-mod-${m}`} className="border-b border-border px-5 py-3 text-sm font-semibold">{moduleLabel(m)}</h2>
        <ul className="divide-y divide-border">
          {q.data.filter((r) => r.module === m).map((r) => <Row key={r.key} r={r} busy={busy === r.key} locked={busy !== null}
            problem={note?.key === r.key ? note.problem ?? null : null} said={note?.key === r.key ? note.said ?? null : null} onPick={pick} />)}
        </ul>
      </section>
    ))}
    <Dialog open={!!asking} onOpenChange={(o) => { if (!o) setAsking(null); }} title={asking ? `Switch off ${asking.label}?` : "Switch off?"}
      initialFocus={() => cancelRef.current as unknown as HTMLInputElement | null} returnFocus={() => lastAsked.current ? document.querySelector<HTMLElement>(`[data-auto-row="${lastAsked.current}"] [data-auto-choice="OFF"]`) : null}
      footer={<><Button ref={cancelRef} variant="secondary" onClick={() => setAsking(null)} data-auto-off-cancel>Cancel</Button><Button variant="destructive" onClick={() => { if (asking) void switchOff(asking); }} data-auto-off-confirm>Switch off</Button></>}>
      <p className="text-sm" data-auto-off-words>{asking ? `${people(asking.running)} in it now. Their waiting messages will not be sent. Switching on again does not restart them.` : ""}</p>
    </Dialog>
  </>);
}

export function AutomaticMessagesPage() {
  return <PlatformFrame crumbs={[{ label: "Automatic messages" }]}><Body /></PlatformFrame>;
}
