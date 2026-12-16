// RESET-POLL-WINDOW (Lead 4 on #7278, AUD-1a DW3 in merge-queue run 49694463589): the demo reset holds FO-8's won-prospect
// poll (case-clients/live.ts ProspectWonPoll.hold) until the whole reset has returned, seeds included, so no poll run lands
// between the hold's release and the reset's own closing line. Before this, the hold covered only the deletes
// (RESET-CASE-CLIENT, #7229): the seeds after it (Sample firm settings, IR-2c's front office, PL-18's bookings and tasks)
// ran with the poll free, and a run in that window wrote `client.created` and its `cases.prospect-won.catch-up` line
// inside the reset, which AUD-1a DW3 reads as lines the reset added.
// On an isolated copy (its own database and port, never :4400) with a fast poll (PROSPECT_WON_POLL_MS=200), so a free
// window is hit every time; Sample rows only; US$0, no model call; live AI off.
//   W1 pass (the fix): over RESETS resets (default 10), no catch-up line falls after the reset began and before its closing `reset` line
//      (FAILS on 7f0a77e2b5 and on main 4441a1af8c: the poll runs during the seeds). On a fast runner the window after the
//      old hold is about 180 ms against the poll's 200 ms, so 3 resets could miss it; 10 make a miss on the old code unlikely.
//   W1b pass (the fix, by the server's own log, so it does not hang on how fast the seeds run): no poll run starts (its
//      `cases.prospect-won.catch-up` platform_bypass log line, written at each run whether or not it finds work) after the
//      reset's first own line and before its closing `reset` line. FAILS on main 4441a1af8c: on a fast Linux runner the free
//      window after the old hold is about 180 ms, so most resets have a run in it even when that run finds nothing to write.
//      The server log is the running copy's var/isolated-<name>/api.log (isolated.sh; argv[4] names another); the check
//      refuses a log with no poll run since it began (a stale file).
//   W2 pass (not held for ever): after each reset the poll runs again and remakes the won prospect's client.
//   zsh studio/tools/isolated.sh rt_rpw 4431 start AI_LIVE=off PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=200 && tsx studio/tests/check_reset_poll_window.ts 4431 xr_studio_rt_rpw
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PORT = Number(process.argv[2] ?? 4431), COPY = process.argv[3] ?? "xr_studio_rt_rpw";
const RESETS = Math.max(1, Number(process.env.RESETS) || 10);
const LOG = process.argv[4] ?? fileURLToPath(new URL(`../var/isolated-${COPY.replace(/^xr_studio_/, "")}/api.log`, import.meta.url));
/** Start times (ms) of the poll's runs, from the server's log (one platform_bypass line per run, on its catch-up use). */
const pollRuns = () => readFileSync(LOG, "utf8").split("\n").filter((l) => l.includes('"cases.prospect-won.catch-up"') && l.includes('"platform_bypass"'))
  .map((l) => { try { return Date.parse(JSON.parse(l).time); } catch { return NaN; } }).filter((t) => !Number.isNaN(t));
const ms = (at: string) => Number(sql(`select (extract(epoch from '${at}'::timestamptz) * 1000)::bigint`));
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const sql = (q: string) => execFileSync(join(BIN, "psql"), [`postgresql://xr_studio@127.0.0.1:54329/${COPY}`, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
const call = async (method: string, path: string, body?: unknown) => {
  const r = await fetch(`http://localhost:${PORT}/api${path}`, { method, headers: { "x-actor": "user-A", "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** The poll's lines: the catch-up's bypass line and the client it makes, on the platform-audit trail. */
const POLL_LINE = `(action = 'client.created' or coalesce(detail->>'use', '') = 'cases.prospect-won.catch-up')`;
const pollLinesSince = (t: string) => Number(sql(`select count(*) from audit_event where at > '${t}' and ${POLL_LINE}`));

(async () => {
  // A first reset writes IR-2c's front office (its won prospect) once; the poll then makes that prospect's client.
  const first = await call("POST", "/demo/reset", { confirm: "RESET" });
  if (first.status >= 300) { ok("setup: a first reset writes the demo front office (IR-2c)", false, first.body); process.exit(1); }
  await sleep(2_000);
  const since = Date.now() - 1_000;
  if (!existsSync(LOG) || !pollRuns().some((t) => t > since)) { ok(`setup: the server log ${LOG} shows the poll's runs (start the copy with PROSPECT_WON_POLL_MS=200)`, false); process.exit(1); }
  const inWindow: unknown[] = [], runsInside: unknown[] = [], after: number[] = [];
  for (let i = 1; i <= RESETS; i++) {
    const t0 = sql("select clock_timestamp()");
    const r = await call("POST", "/demo/reset", { confirm: "RESET" });
    if (r.status >= 300) { ok(`setup: reset ${i} answers`, false, r.body); process.exit(1); }
    // The reset's closing line: its `reset` line in the fresh demo workspace (demo.ts wipe, written last).
    const end = sql(`select max(at) from audit_event where action = 'reset' and at > '${t0}'`);
    const lines = sql(`select coalesce(string_agg(action || '/' || coalesce(detail->>'use', '') || '@' || at::text, ','), '') from audit_event where at > '${t0}' and at < '${end}' and ${POLL_LINE}`);
    if (lines) inWindow.push({ reset: i, lines });
    // The reset's first own line (its read of the sign-up firms, written once a run already going has finished).
    const begin = sql(`select min(at) from audit_event where at > '${t0}' and detail->>'step' = 'demo.reset.signup-firms'`);
    await sleep(300);   // the log is written as the server goes; give its last lines time to reach the file
    const [b, e] = [ms(begin), ms(end)], inside = pollRuns().filter((t) => t > b && t < e);
    if (inside.length) runsInside.push({ reset: i, runs: inside.length, window_ms: e - b });
    await sleep(1_000);
    after.push(pollLinesSince(end));
  }
  ok(`W1 pass: no won-prospect poll line lands inside a demo reset (after it began, before its closing line), over ${RESETS} resets`, inWindow.length === 0, inWindow);
  ok(`W1b pass: no won-prospect poll run starts inside a demo reset (its first own line to its closing line, server log), over ${RESETS} resets`, runsInside.length === 0, runsInside);
  ok("W2 pass: after each reset the poll runs again and remakes the won prospect's client (not held for ever)", after.every((n) => n > 0), after);
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
