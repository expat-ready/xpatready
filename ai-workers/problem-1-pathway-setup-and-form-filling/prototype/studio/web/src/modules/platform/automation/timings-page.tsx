// PF-20s (R1.36; concept screens/R1.36-PF-20s BR-8; AG-16-51): My account › Advanced › Timings. The one place an automatic
// message's waits are changed (the Automatic messages page shows them read-only and links here). Each message's steps in send
// order, named by subject, each wait a whole number and a unit, saved with PATCH …/steps/:position { delayMinutes }.
// Challenge M4: every wait counts from the start, so a wait shorter than the message before it is refused on the field and
// nothing is saved. Challenge M1: the engine fixes a person's send times when they are added, so a change applies to people
// added from now on (said under the title). The server's range (0 to 365 days) and its refusals show on the field.
// Booking reminders and limits keep their own screen (FO-3st3b); the going-cold days and Message many's limit come with
// PF-20s part 2, after their settings route (Lead 26 on #5118, Question 2).
import * as React from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Field, Input, Notice, Select } from "@/components/ui/controls";
import { useToast } from "@/lib/api";
import { isRefusal, NoAccess } from "@/components/ui/no-access";
import { PlatformFrame } from "../frame";
import { staffApi, StaffApiError, useStaffToken } from "../session";
import { Skeleton } from "@/components/ui/skeleton";
import { BOOKING_TIMINGS_PATH, CONFIGURE_KEY, fromDraft, PAGE_PATH, RECIPES_PATH, savePlan, toDraft, UNITS, waitProblems, type Recipe, type Unit } from "./contract";

const KEY = (t: string | null) => ["pf", "automatic-messages", t];
type Draft = { amount: string; unit: Unit };

function MessageTimings({ r }: { r: Recipe }) {
  const qc = useQueryClient(), token = useStaffToken(), toast = useToast();
  const steps = React.useMemo(() => [...r.steps].sort((a, b) => a.position - b.position), [r.steps]);
  const [drafts, setDrafts] = React.useState<Draft[]>(() => steps.map((s) => toDraft(s.delayMinutes)));
  /** What the form started with (review r1 I1): only a field changed from it is sent. */
  const [base, setBase] = React.useState<number[]>(() => steps.map((s) => s.delayMinutes));
  const [shown, setShown] = React.useState<(string | null)[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [said, setSaid] = React.useState<string | null>(null);
  const set = (i: number, d: Partial<Draft>) => { setSaid(null); setShown([]); setDrafts((x) => x.map((v, j) => j === i ? { ...v, ...d } : v)); };
  const save = async () => {
    setSaid(null); setShown([]); setBusy(true);
    // Break round 2 NEW-1: read what is stored now, just before saving. A field this page did not change takes the stored
    // value (shown in the form too), so the order check and the save plan run against what is really there.
    let stored: number[];
    try {
      const all = await staffApi<Recipe[]>(RECIPES_PATH), fresh = all.find((x) => x.key === r.key);
      if (!fresh) throw new Error("gone");
      const byPos = new Map(fresh.steps.map((x) => [x.position, x.delayMinutes] as const));
      stored = steps.map((x, i) => byPos.get(x.position) ?? base[i]);
      qc.setQueryData(KEY(token), all);
    } catch (e) { setShown(steps.map((_, i) => i === 0 ? (e instanceof StaffApiError && e.status < 500 ? e.message : "Not saved. Try again.") : null)); setBusy(false); return; }
    const drafted = drafts.map(fromDraft), touched = drafted.map((m, i) => m !== base[i]);
    const minutes = drafted.map((m, i) => touched[i] ? m : stored[i]);
    setDrafts((x) => x.map((d, i) => touched[i] ? d : toDraft(stored[i])));
    setBase(stored);
    const problems = waitProblems(minutes);
    if (problems.some(Boolean)) { setShown(problems); setBusy(false); return; }
    const out: (string | null)[] = steps.map(() => null), target = minutes as number[], saved: number[] = [], now = [...stored];
    for (const i of savePlan(stored, target)) {
      try { await staffApi(`${RECIPES_PATH}/${encodeURIComponent(r.key)}/steps/${steps[i].position}`, { method: "PATCH", json: { delayMinutes: target[i] } }); saved.push(i); now[i] = target[i]; }
      catch (e) { out[i] = e instanceof StaffApiError && e.status < 500 ? (e.field("delayMinutes") ?? e.message) : "Not saved. Try again."; break; }
    }
    setBase(now); setShown(out); setBusy(false);
    await qc.invalidateQueries({ queryKey: KEY(token) });
    const names = (xs: number[]) => xs.sort((a, b) => a - b).map((i) => `message ${i + 1}`).join(" and ");
    if (out.some(Boolean)) setSaid(saved.length ? `Saved ${names(saved)} only; the rest is not saved.` : null);
    else { setSaid(saved.length ? "Saved." : "Nothing changed."); if (saved.length) toast.push({ tone: "ok", text: `${r.label}: timings saved` }); }
  };
  return (
    <section id={`timings-${r.key}`} aria-labelledby={`timings-${r.key}-h`} tabIndex={-1} className="rounded-xl border border-border bg-surface-raised outline-none focus-visible:ring-[3px] focus-visible:ring-primary/40" data-timings-message={r.key}>
      <h2 id={`timings-${r.key}-h`} className="border-b border-border px-5 py-3 text-base font-semibold [overflow-wrap:anywhere]">{r.label}</h2>
      <form className="flex flex-col gap-4 px-5 py-4" noValidate onSubmit={(e) => { e.preventDefault(); if (!busy) void save(); }}>
        {steps.map((s, i) => (
          <fieldset key={s.position} className="flex flex-col gap-2" data-timings-step={s.position}>
            <legend className="text-sm font-medium [overflow-wrap:anywhere]">Message {i + 1}: {s.subject}</legend>
            <div className="flex flex-wrap items-start gap-2">
              <Field label="Wait after the start" error={shown[i] ?? null} className="w-40">
                <Input inputMode="numeric" value={drafts[i]?.amount ?? ""} onChange={(e) => set(i, { amount: e.target.value })} data-timings-amount />
              </Field>
              <Field label="Unit" className="w-32">
                <Select value={drafts[i]?.unit ?? "minutes"} onChange={(e) => set(i, { unit: e.target.value as Unit })} data-timings-unit>
                  {UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
                </Select>
              </Field>
            </div>
          </fieldset>
        ))}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" busy={busy} className="max-sm:min-h-11" data-timings-save>Save {r.label} timings</Button>
          {said ? <p role="status" className="text-sm text-text-ok" data-timings-said>{said}</p> : null}
        </div>
      </form>
    </section>
  );
}

function Body() {
  const token = useStaffToken(), loc = useLocation();
  const q = useQuery({ queryKey: KEY(token), enabled: !!token, retry: false, queryFn: () => staffApi<Recipe[]>(RECIPES_PATH) });
  const ready = !!q.data;
  React.useEffect(() => {   // "Change timings" lands on its message
    if (!ready || !loc.hash) return;
    let key: string;
    try { key = decodeURIComponent(loc.hash.slice(1)); } catch { return; }   // break MI-3: a malformed address is ignored
    const el = document.getElementById(`timings-${key}`);
    if (el) { el.scrollIntoView({ block: "start" }); el.focus({ preventScroll: true }); }
  }, [ready, loc.hash]);
  const header = (
    <header>
      <h1 className="text-2xl font-semibold">Timings</h1>
      <p className="mt-1 text-sm text-text-muted">When each automatic message goes. Every wait counts from the moment a person is added.</p>
      <p className="mt-2 text-sm" data-timings-now-on>Changes apply to people added from now on. People already in an automatic message keep their times.</p>
      <p className="mt-1 text-sm text-text-muted" data-timings-elsewhere>Booking reminders and limits are set in <Link to={BOOKING_TIMINGS_PATH} className="text-text-link underline underline-offset-4">Bookings › Timings</Link>. Whether each message is sent is set in <Link to={PAGE_PATH} className="text-text-link underline underline-offset-4">Automatic messages</Link>.</p>
    </header>
  );
  const wrap = (body: React.ReactNode) => <div className="mx-auto flex max-w-3xl flex-col gap-5">{header}{body}</div>;
  if (isRefusal(q.error)) return wrap(<NoAccess need={CONFIGURE_KEY} data-timings-refused />);   // QA-1181: the shared not-allowed state
  if (q.isError) return wrap(<Notice tone="danger" title="Could not load the timings" action={<Button variant="secondary" size="sm" onClick={() => void q.refetch()}>Try again</Button>}><span data-timings-error>{q.error instanceof StaffApiError && q.error.status < 500 ? q.error.message : "Please reload the page."}</span></Notice>);
  if (!q.data) return wrap(<div role="status" aria-label="Loading the timings" className="flex flex-col gap-3" data-loading>{[0, 1].map((i) => <Skeleton key={i} className="h-40 rounded-xl" />)}</div>);
  const live = q.data.filter((r) => r.registered);
  if (!live.length) return wrap(<p className="rounded-xl border border-border bg-surface-raised px-5 py-6 text-sm text-text-muted" data-timings-empty>No automatic messages yet, so there are no timings to set.</p>);
  return wrap(<>{live.map((r) => <MessageTimings key={r.key} r={r} />)}</>);
}

export function AutomationTimingsPage() {
  return <PlatformFrame crumbs={[{ label: "Advanced", to: "/platform/advanced" }, { label: "Timings" }]}><Body /></PlatformFrame>;
}
