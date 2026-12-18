// FO-12s (R1.36; concept screens/fo-12s-automation r2 BR-3, BR-4, BR-10; AG-2-31 rules 4, 8, 9, AG-2-39, AG-2-94): a lead's
// or prospect's "Follow-ups" section. It shows the going-cold mark and "Enrolled in" (each run with its state and, when it
// ended, why; each message with its due time and state in words), and offers "Add to follow-up": one action to put the
// person into one library follow-up (FO-12b's AddShape: going cold, no-show, post-consult; the new-lead one starts only by
// itself). The server decides: an off follow-up, a quiet person, one already in it or one with no email is refused in its
// own words, shown in the dialog. Not offered on a closed lead or a prospect not in an open stage (rule 4); the action
// needs agent/prospect:sequence and the section agent/prospect:show (a 403 hides the section, BR-10).
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Pill } from "@/components/ui/controls";
import { Skeleton } from "@/components/ui/skeleton";
import { can, type Me } from "../sales/contract";
import { staffApi, StaffApiError } from "../sales/session";
import { useFirmZone } from "@/lib/firm-zone";
import { zoneWords } from "@/lib/format";
import { arrivedLabel as when } from "../sales/time";
import { Added, FOLLOW_UPS, KEYS, RecordAutomation, runWords, stepTone, stepWords, type FollowUpKey, type Run } from "./contract";

// Bug cluster G (review r1 I1; QA-407's prospect-page instance): the times are the firm's, read once per session
// (useFirmZone), through the one formatter, as Engaged and the timeline beside them on the same page; "…" while it loads.
const words = (e: unknown) => e instanceof StaffApiError && e.status < 500 ? e.message : "Not added. Please try again.";

function RunItem({ r, zone }: { r: Run; zone: string | null }) {
  const running = r.state === "RUNNING";
  return (
    <li className="rounded-lg border border-border px-3 py-2" data-run={r.recipeKey}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-medium [overflow-wrap:anywhere]">{r.label}</h3>
        <span className="text-xs text-text-muted" data-run-state>{runWords(r)}</span>
      </div>
      <p className="text-xs text-text-muted">Started {when(r.startedAt, zone)}{r.endedAt ? ` · ended ${when(r.endedAt, zone)}` : ""}</p>
      <ol className="mt-2 flex flex-col gap-1" aria-label={`Messages of ${r.label}`}>
        {r.steps.map((s) => (
          <li key={s.position} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-sm" data-step={s.position}>
            <span>Message {s.position} <span className="text-xs text-text-muted">· {s.doneAt ? when(s.doneAt, zone) : `due ${when(s.dueAt, zone)}`}</span></span>
            <Pill tone={running || s.state !== "QUEUED" ? stepTone(s.state) : "neutral"}><span data-step-state>{stepWords(s)}</span></Pill>
          </li>
        ))}
      </ol>
    </li>
  );
}

export function FollowUpsSection({ kind, id, open, me }: { kind: "lead" | "prospect"; id: string; /** An OPEN lead or an ACTIVE prospect (rule 4). */ open: boolean; me: Me }) {
  const qc = useQueryClient(), key = ["fo", "automation", kind, id], zone = useFirmZone();
  const q = useQuery({ queryKey: key, retry: false, enabled: can(me, KEYS.show), queryFn: async () => RecordAutomation.parse(await staffApi(`/front-office/automation/${kind}s/${encodeURIComponent(id)}`)) });
  const [adding, setAdding] = React.useState(false), [pick, setPick] = React.useState<FollowUpKey | "">(""), [said, setSaid] = React.useState<string | null>(null);
  const opener = React.useRef<HTMLButtonElement>(null), first = React.useRef<HTMLInputElement>(null);
  const busy = React.useRef(false);   // break m3: one Add per click, before React draws the button busy
  const add = useMutation({
    onSettled: () => { busy.current = false; },
    mutationFn: async (recipeKey: FollowUpKey) => Added.parse(await staffApi(`/front-office/automation/${kind}s/${encodeURIComponent(id)}/follow-up`, { method: "POST", json: { recipeKey } })),
    onSuccess: (r) => { setAdding(false); setSaid(`Added to ${FOLLOW_UPS.find((f) => f.key === r.recipeKey)?.label ?? "the follow-up"}. Its messages are checked for consent when each one is due.`); void qc.invalidateQueries({ queryKey: key }); },
  });
  const show = (o: boolean) => { if (o) { setPick(""); add.reset(); setSaid(null); } setAdding(o); };
  if (!can(me, KEYS.show) || (q.error instanceof StaffApiError && q.error.status === 403)) return null;
  const mayAdd = can(me, KEYS.sequence) && open;
  return (
    <section aria-labelledby={`fo-follow-ups-${id}`} className="rounded-xl border border-border bg-surface-raised p-4" data-follow-ups>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`fo-follow-ups-${id}`} className="text-sm font-semibold">Follow-ups</h2>
        {mayAdd ? <Button ref={opener} size="sm" variant="outline" data-follow-up-open onClick={() => show(true)}>Add to follow-up</Button> : null}
      </div>
      {said ? <p role="status" className="mt-2 text-sm text-text-ok" data-follow-up-said>{said}</p> : null}
      {q.isPending ? <div role="status" aria-label="Loading follow-ups" className="mt-2 flex flex-col gap-2"><Skeleton className="h-5 w-2/3" /><Skeleton className="h-16" /></div>
        : q.isError ? <p role="alert" className="mt-2 text-sm text-text-danger" data-follow-ups-ready>{q.error instanceof StaffApiError && q.error.status < 500 ? q.error.message : "Could not load the follow-ups."} <Button variant="link" size="sm" onClick={() => void q.refetch()}>Try again</Button></p>
          : <div data-follow-ups-ready>
            {q.data.goingCold ? <p className="mt-2 text-sm" data-going-cold>{q.data.goingCold.cold
              ? <><Pill tone="warn">Going cold</Pill> No activity for {q.data.goingCold.openDaysMore ? "more than " : ""}{q.data.goingCold.openDays} open days (last activity {when(q.data.goingCold.lastActivityAt, zone)}).</>
              : <span className="text-text-muted">Not going cold. It shows Going cold from {when(q.data.goingCold.since, zone)} if nothing happens before then.</span>}</p> : null}
            {q.data.enrolledIn.length ? <>
              <p className="mt-3 text-xs font-medium text-text-muted">Enrolled in</p>
              <ul className="mt-1 flex flex-col gap-2" data-enrolled-in>{q.data.enrolledIn.map((r) => <RunItem key={r.id} r={r} zone={zone} />)}</ul>
              <p className="mt-1 text-xs text-text-muted" data-follow-ups-zone>{zone ? `Times in ${zoneWords(zone)}.` : null}</p>
            </> : <p className="mt-2 text-sm text-text-muted" data-enrolled-none>Not in any follow-up.{mayAdd ? " Use Add to follow-up to start one." : ""}</p>}
            {!open ? <p className="mt-2 text-xs text-text-muted" data-follow-up-why-not>{kind === "lead" ? "This lead is not open, so it cannot be added to a follow-up." : "This prospect is not in an open stage, so it cannot be added to a follow-up."}</p>
              : !can(me, KEYS.sequence) ? <p className="mt-2 text-xs text-text-muted" data-follow-up-why-not>Adding to a follow-up needs a role that works leads. Ask your firm's Owner or Admin.</p> : null}
          </div>}
      <Dialog open={adding} onOpenChange={show} title="Add to follow-up" description="Choose one follow-up. Its messages send only while your firm has it switched on, and each is checked for consent when it is due."
        initialFocus={() => first.current} returnFocus={() => opener.current}
        footer={<><Button variant="secondary" onClick={() => show(false)}>Cancel</Button><Button busy={add.isPending} disabled={!pick} data-follow-up-add onClick={() => { if (pick && !busy.current) { busy.current = true; add.mutate(pick); } }}>Add</Button></>}>
        <fieldset>
          <legend className="sr-only">Follow-up</legend>
          <div className="flex flex-col gap-2">
            {FOLLOW_UPS.map((f, i) => (
              <label key={f.key} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 has-[:checked]:border-primary" data-follow-up-choice={f.key}>
                <input ref={i === 0 ? first : undefined} type="radio" name={`follow-up-${id}`} value={f.key} checked={pick === f.key} onChange={() => { setPick(f.key); add.reset(); }} aria-describedby={`fu-${id}-${i}`} className="mt-1 size-4" />
                <span><span className="block text-sm font-medium">{f.label}</span><span id={`fu-${id}-${i}`} className="block text-xs text-text-muted">{f.about}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        {add.isError ? <p role="alert" className="mt-3 text-sm text-text-danger" data-follow-up-problem>{words(add.error)}</p> : null}
      </Dialog>
    </section>
  );
}
