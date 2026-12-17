// BK-4a (P-447 (2), P-456 (3), P-484; screens/BK-4-sign-in-hand-offs/concept.md §5): sign in once by picking a role.
// Simulated people, no passwords (scaffolding for the team's three sign-in pages, SA-07 §3.0; P-33). Four cards, the
// first person of each stage of the journey; the rest under "More people", in the team's three groups. A page, not a
// gate (P-484 (3)): it is where a walk starts; a stored person this workspace does not know is sent here (BR-6).
// STAGING-NO-PICKER (QA-1395; P-1045 "No role picker", PF-123): only a Local copy keeps the picker. Off a local copy (the
// switch #7491's gate uses: useLocalCopy, GET /api/demo/status) /sign-in is the firm's sign-in card in the firm's frame, as
// signed-out /home is, and a signed-in firm member is sent on to /home; no simulated person is offered, chosen or stored.
import * as React from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import { getActor, personChosen, setActor, useActorId, useApi, useLocalCopy } from "@/lib/api";
import { FIRST_FOUR, GROUP_WORDS, homeOf, PEOPLE, personOf, staffPagesOf, type Group, type Person } from "@/lib/simulated-people";
import { signInSimulatedStaff, endPickerSession } from "@/modules/platform/session";   // SE-2
import { Frame } from "@/components/frame";
import { FoldOut } from "@/components/fold-out";
import { Notice, Pill } from "@/components/ui/controls";
import { cn } from "@/lib/utils";
import { unSimulated, useDemoChrome, useRecording } from "@/lib/demo-chrome";   // IR-1: the pill only on a local copy, never while recording
import { lazyPage, PageLoading } from "@/modules";

// ADOPT-04: the staff frame's code loads on first use (as sign-in-gate.tsx).
const PlatformFrame = lazyPage(() => import("@/modules/platform/frame").then((m) => m.PlatformFrame));

/** /sign-in: the person picker on a Local copy only; anywhere else the firm's own sign-in (QA-1395). Nothing is drawn
 *  until the copy has answered which it is, so staging never shows the picker for a moment. */
export function SignInPage() {
  const local = useLocalCopy();
  React.useEffect(() => { document.title = "Sign in · ExpatReady"; }, []);
  if (local === undefined) return <PageLoading />;
  return local ? <PersonPicker /> : <PlatformFrame crumbs={[{ label: "Sign in" }]}><Navigate to="/home" replace /></PlatformFrame>;
}

/** BK-4a's picker (a Local copy). */
function PersonPicker() {
  const id = useActorId();
  const nav = useNavigate();
  const known = !!personOf(id);
  const current = personChosen() && known ? id : null;
  React.useEffect(() => { document.title = "Sign in · ExpatReady"; }, []);
  const demoChrome = useDemoChrome();   // IR-1
  const recording = useRecording();   // F-10 (QA-1300): no "Simulated" words while recording (IR-1)
  // BK-5 PR 2 (concept §9, challenge m4): a person with the author duty starts a walk on Demo › Starting points; everyone
  // else lands where they work (the Studio's programs, or the case list), never on doors they cannot open (BR-3). Break
  // m1 (PR 2): outside the demo workspace every door is off for the author too, so the author lands on the programs.
  const session = useApi<{ workspace?: { demo?: boolean } }>(["session", id], "/session");
  const demo = session.data?.workspace?.demo !== false; // as Starting points reads it (start.tsx BR-3)
  const choose = async (p: Person) => {
    setActor(p.id);
    const staff = staffPagesOf(p.id);
    if (staff) await signInSimulatedStaff(staff.firmKey, staff.actorId);   // SE-2: the staff pages need a staff session
    else endPickerSession();   // SE-2 round 2: the picker's staff session never outlives its person
    if (getActor() !== p.id) return;   // round 3 Nit 2: another person was chosen while the sign-in was answered
    nav(demo && p.duties.includes("author") ? "/start" : homeOf(p.id));
  };
  const four = FIRST_FOUR.map((x) => personOf(x)!);
  const more = PEOPLE.filter((p) => !FIRST_FOUR.includes(p.id as (typeof FIRST_FOUR)[number]));
  const groups: Group[] = ["staff", "firm", "client"];
  return (
    <Frame area="outside" title="Sign in" badge={demoChrome ? <Pill tone="warn" className="ml-1 hidden lg:inline-flex" title="Working prototype on a local demo database: simulated people, no passwords, not production">Prototype · demo workspace</Pill> : undefined}>
      <div className="mx-auto max-w-5xl space-y-5" data-sign-in>
        <div>
          <h1 className="text-2xl font-semibold">Who are you today?</h1>
          <p className="mt-1 text-sm text-text-muted">{recording ? "" : "Simulated people: no passwords. "}Pick a role; buttons carry you on when work changes hands.</p>
        </div>
        {personChosen() && !known ? /* break m3: only while the stored person is still unknown */ <div data-sign-in-unknown><Notice title="Choose who you are">The person this browser remembered is not in this workspace.</Notice></div> : null}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {four.map((p) => <PersonCard key={p.id} p={p} current={current === p.id} onChoose={choose} recording={recording} />)}
        </div>
        <FoldOut summary={`More people (${more.length})`} summaryClassName="text-sm font-medium text-text-link" data-sign-in-more>
          <div className="mt-3 space-y-4">
            {groups.map((g) => {
              const ps = more.filter((p) => p.group === g);
              return ps.length ? (
                <section key={g} aria-label={GROUP_WORDS[g]}>
                  <h2 className="mb-2 text-xs font-medium text-text-muted">{GROUP_WORDS[g]}</h2>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{ps.map((p) => <PersonCard key={p.id} p={p} current={current === p.id} onChoose={choose} recording={recording} />)}</div>
                </section>
              ) : null;
            })}
            <p className="text-xs text-text-muted">{unSimulated(`Clients usually arrive from their case: the case officer's "Hand to Client A (simulated)".`, recording)}</p>
          </div>
        </FoldOut>
      </div>
    </Frame>
  );
}

/** One person: the whole card is one button (no filled button on this page: nothing here is the one next step). */
function PersonCard({ p, current, onChoose, recording }: { p: Person; current: boolean; onChoose: (p: Person) => void; recording: boolean }) {
  return (
    <button type="button" onClick={() => onChoose(p)} data-sign-in-as={p.id}
      className={cn("flex min-h-24 flex-col items-start gap-1 rounded-xl border bg-surface-raised p-4 text-left outline-none hover:border-primary/60 focus-visible:ring-[3px] focus-visible:ring-ring/50", current ? "border-primary" : "border-border")}>
      {/* The name a screen reader says starts with the words on the card (WCAG 2.5.3, label in name). */}
      <span className="flex w-full items-center gap-2 font-medium"><span className="sr-only">Sign in as </span>{p.name}{current ? <><span className="sr-only"> (signed in now)</span><Check className="ml-auto size-4 text-text-link" aria-hidden /></> : null}</span>
      <span className="text-sm text-text-muted">{p.job}</span>
      <span className="mt-auto pt-1 text-xs text-text-muted">{GROUP_WORDS[p.group]}{recording ? "" : " · Simulated"}</span>
    </button>
  );
}
