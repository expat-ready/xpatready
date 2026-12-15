// RESET-CASE-CLIENT (Lead 3 on #7229, round 2): FO-8's won-prospect poll (api/src/case-clients/live.ts ProspectWonPoll)
// can be held by the demo reset, so no client is made in a workspace the reset is deleting. No server, no database, no
// model call (US$0): the poll's one read of the workspace (Workspace.id) is a stand-in that records each run's start.
//   pass: a run already going finishes before the held work starts; no run starts while held (tick() does nothing);
//         after release the next tick runs; holds nest (the poll stays held until the last is released).
//   fail: a work that throws still releases the hold (the next tick runs); without a hold, two ticks while one runs
//         start one run only (single-flight, unchanged).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_reset_case_client_hold.ts
import { ProspectWonPoll } from "../api/src/case-clients/live.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail)}` : ""}`); };
const events: string[] = [];
/** While set, a run that starts waits on it (a run "going"). */
let block: Promise<void> | null = null;
/** Each run reads the workspace first; the stand-in records it, waits on `block` when set, then throws, so the run ends
 *  there (run() catches and logs it; nothing else of the run is reached). */
const ws = { id: async () => { events.push("run"); if (block) await block; throw new Error("stand-in: no workspace in this check"); } };
const blocker = () => { let open!: () => void; block = new Promise<void>((r) => { open = r; }); return () => { block = null; open(); }; };
const poll = new ProspectWonPoll({} as never, ws as never, {} as never);
const tick = (time = 0) => new Promise((r) => setTimeout(r, time)).then(() => poll.tick());

(async () => {
  // A run already going: the held work starts only after it ends.
  const open = blocker();
  const going = poll.tick();
  const held = poll.hold(async () => { events.push("held work"); });
  await new Promise((r) => setTimeout(r, 30));
  ok("pass: a run already going is waited for: the held work has not started while it runs", events.join(",") === "run", events);
  open(); await going; await held;
  ok("pass: the held work starts after that run ended", events.join(",") === "run,held work", events);

  // No run starts while held; the next tick after release runs.
  events.length = 0;
  await poll.hold(async () => { await tick(); await tick(5); events.push("held work"); });
  ok("pass: no run starts while held (two ticks during the hold run nothing)", events.join(",") === "held work", events);
  await tick();
  ok("pass: after release the next tick runs", events.join(",") === "held work,run", events);

  // Holds nest: held until the last is released.
  events.length = 0;
  await poll.hold(async () => { await poll.hold(async () => { events.push("inner"); }); await tick(); events.push("outer after inner"); });
  ok("pass: holds nest: a tick after the inner hold's release, inside the outer one, runs nothing", events.join(",") === "inner,outer after inner", events);

  // A work that throws still releases the hold.
  events.length = 0;
  const threw = await poll.hold(async () => { throw new Error("work failed"); }).then(() => false, () => true);
  await tick();
  ok("fail: a held work that throws passes its error on and still releases the hold (the next tick runs)", threw && events.join(",") === "run", { threw, events });

  // Without a hold, single-flight is unchanged.
  events.length = 0;
  const open2 = blocker();
  const a = poll.tick(), b = poll.tick();
  await new Promise((r) => setTimeout(r, 10)); open2(); await Promise.all([a, b]);
  ok("fail: without a hold, two ticks while one runs start one run only (single-flight, unchanged)", a === b && events.join(",") === "run", events);

  console.log(`\n${pass}/${pass + fail} passed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
