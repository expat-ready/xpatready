// CS-98s1a (R1.98, GJ7; Lead 11's two added Done-when lines): the demo clock fixture is never reachable but on a local
// copy started with CLOCK_FIXTURE=on, off :4400.
//   1. POST /api/demo/clock answers 404 unless CLOCK_FIXTURE=on: on a real server started without the flag (local), and,
//      in process, with the flag on :4400 and with the flag on a copy run as staging (PLATFORM_ENVIRONMENT=test); with the
//      flag on a local copy off :4400 it moves the recruitment clock forward and never back.
//   3. FIX-7659 (Lead 13): on a real local copy with the flag, POST needs a signed-in staff member holding agent/case:edit:
//      401 with no session, 403 for a read-only member, 200 for the Owner (the day moves only then).
//   2. The app refuses to start with CLOCK_FIXTURE=on when it runs as staging (test) or production: a real server start
//      (api/src/main.ts) exits non-zero with one clear log line naming CLOCK_FIXTURE and PLATFORM_ENVIRONMENT, and no value
//      of any secret it was given.
// Needs an isolated copy's database for the real local server (never :4400). US$0, no model call, no browser.
//   zsh studio/tools/isolated.sh cs98s1a 4672 start && tsx studio/tests/check_cs98s1a_clock_fixture.ts 4672 xr_studio_cs98s1a
// The copy gives the database; the real servers this check starts listen on a free port of their own, never the copy's.
import "reflect-metadata";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { client, recorder } from "./runtime/api.ts";
import { systemClock } from "../ports/clock.ts";
import { clockFixtureOn, clockFixtureRefusal, DemoClockController, recruitmentClock } from "../api/src/demo-clock.ts";

const COPY = Number(process.argv[2] ?? 4672), DBN = process.argv[3] ?? "xr_studio_cs98s1a";
if (COPY === 4400 || DBN === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
/** A port nothing listens on now (the servers this check starts; never the copy's, never :4400). */
const PORT = await new Promise<number>((res, rej) => { const s = createServer(); s.on("error", rej); s.listen(0, "127.0.0.1", () => { const p = (s.address() as { port: number }).port; s.close(() => res(p)); }); });
const STUDIO = join(import.meta.dirname, "..");
const { ok, summary } = recorder();
const PLANTED = `planted-${randomUUID()}`;   // a made-up value given to the refused starts as their settings: it must never be printed

/** Starts api/src/main.ts with `env`; resolves with its exit code (null: still running at `ms`, then stopped) and output. */
function start(env: Record<string, string>, ms: number, until?: (out: string) => boolean): Promise<{ code: number | null; out: string; stop: () => void }> {
  return new Promise((resolve) => {
    const base = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(PLATFORM_|CLOCK_FIXTURE|STUDIO_PORT|DATABASE_URL)/.test(k))) as Record<string, string>;
    const p = spawn(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", "api/tsconfig.json", "api/src/main.ts"], { cwd: STUDIO, env: { ...base, ...env }, stdio: ["ignore", "pipe", "pipe"] });
    let out = "", done = false;
    const finish = (code: number | null) => { if (done) return; done = true; clearTimeout(t); resolve({ code, out, stop: () => p.kill("SIGTERM") }); };
    const t = setTimeout(() => finish(null), ms);
    for (const s of [p.stdout, p.stderr]) s.on("data", (b: Buffer) => { out += b.toString("utf8"); if (until?.(out)) finish(null); });
    p.on("exit", (code) => finish(code));
  });
}

// ------------------------------------------------------------------------------------------------ the rule (pure)
ok("pass (rule): on with CLOCK_FIXTURE=on, PLATFORM_ENVIRONMENT=local and a port other than 4400", clockFixtureOn({ CLOCK_FIXTURE: "on", PLATFORM_ENVIRONMENT: "local", STUDIO_PORT: "4478" }));
ok("fail (rule): off without the flag, with another word for it, on :4400 (given or by default), and off a local copy",
  [{ PLATFORM_ENVIRONMENT: "local", STUDIO_PORT: "4478" }, { CLOCK_FIXTURE: "true", PLATFORM_ENVIRONMENT: "local", STUDIO_PORT: "4478" }, { CLOCK_FIXTURE: "on", PLATFORM_ENVIRONMENT: "local", STUDIO_PORT: "4400" },
    { CLOCK_FIXTURE: "on", PLATFORM_ENVIRONMENT: "local" }, { CLOCK_FIXTURE: "on", PLATFORM_ENVIRONMENT: "test", STUDIO_PORT: "4478" }, { CLOCK_FIXTURE: "on", PLATFORM_ENVIRONMENT: "production", STUDIO_PORT: "4478" }, { CLOCK_FIXTURE: "on", STUDIO_PORT: "4478" }]
    .every((e) => !clockFixtureOn(e)));
ok("pass (rule): the real clock is kept when the fixture is off", recruitmentClock(systemClock, { PLATFORM_ENVIRONMENT: "local", STUDIO_PORT: "4478" }) === systemClock);
ok("pass (rule): no refusal without the flag, or with it on a local copy", clockFixtureRefusal({ PLATFORM_ENVIRONMENT: "test" }) === null && clockFixtureRefusal({ CLOCK_FIXTURE: "on", PLATFORM_ENVIRONMENT: "local" }) === null);
const r1 = clockFixtureRefusal({ CLOCK_FIXTURE: "on", PLATFORM_ENVIRONMENT: "test", PLATFORM_LOCAL_SECRET: PLANTED }) ?? "", r2 = clockFixtureRefusal({ CLOCK_FIXTURE: "on", PLATFORM_ENVIRONMENT: `x${PLANTED}` }) ?? "";
ok("fail (rule): a refusal as staging names both settings in one line; a value it does not know is never repeated", /CLOCK_FIXTURE=on/.test(r1) && /PLATFORM_ENVIRONMENT is test \(staging\)/.test(r1) && !r1.includes("\n") && !r2.includes(PLANTED) && /not recognised/.test(r2), [r1, r2]);

// ------------------------------------------------------------------------------------------------ 2. the start-up refusal (real server)
for (const env of ["test", "production"]) {
  const t0 = Date.now();
  const r = await start({ CLOCK_FIXTURE: "on", PLATFORM_ENVIRONMENT: env, STUDIO_PORT: String(PORT), PLATFORM_LOCAL_SECRET: PLANTED, PLATFORM_STRIPE_SECRET_KEY: `sk_test_${PLANTED}`, DATABASE_URL: `postgresql://xr_studio:${PLANTED}@127.0.0.1:54329/${DBN}` }, 90_000);
  const lines = r.out.split("\n").map((l) => l.trim()).filter(Boolean);
  const said = lines.filter((l) => /CLOCK_FIXTURE/.test(l));
  ok(`fail (start-up, ${env === "test" ? "staging" : "production"}): CLOCK_FIXTURE=on with PLATFORM_ENVIRONMENT=${env} stops the app (exit 1) with one log line naming CLOCK_FIXTURE and PLATFORM_ENVIRONMENT, no secret value, and nothing listens`,
    r.code === 1 && said.length === 1 && /PLATFORM_ENVIRONMENT/.test(said[0]) && !r.out.includes(PLANTED) && !/Product Studio on/.test(r.out), { code: r.code, ms: Date.now() - t0, out: r.out.slice(0, 400) });
}

// ------------------------------------------------------------------------------------------------ 1. 404 without the flag (real local server)
{
  const r = await start({ PLATFORM_ENVIRONMENT: "local", STUDIO_PORT: String(PORT), DATABASE_URL: `postgresql://xr_studio@127.0.0.1:54329/${DBN}`, STUDIO_VAR: join(STUDIO, "var", `isolated-check-${PORT}`) }, 120_000, (out) => /Product Studio on/.test(out));
  const post = await fetch(`http://localhost:${PORT}/api/demo/clock`, { method: "POST", headers: { "content-type": "application/json", "x-actor": "user-A" }, body: JSON.stringify({ advanceDays: 28 }) }).then((x) => x.status, () => 0);
  const get = await fetch(`http://localhost:${PORT}/api/demo/clock`, { headers: { "x-actor": "user-A" } }).then((x) => x.status, () => 0);
  const status = await fetch(`http://localhost:${PORT}/api/demo/status`, { headers: { "x-actor": "user-A" } }).then((x) => x.status, () => 0);
  r.stop();
  rmSync(join(STUDIO, "var", `isolated-check-${PORT}`), { recursive: true, force: true });
  ok("fail (route, real local copy without the flag): POST and GET /api/demo/clock answer 404 while the copy's other demo routes answer", post === 404 && get === 404 && status === 200, { post, get, status, started: /Product Studio on/.test(r.out) });
}

// ------------------------------------------------------------------------------------------------ 3. the permission (real local server, flag on)
{
  const { sql } = client(COPY, DBN);
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`);
  const ro = sql(`select id from platform_staff where actor_id = 'cs98s1a-ro'`) || sql(`insert into platform_staff (id, firm_id, actor_id, email, display_name, updated_at) values (gen_random_uuid(), '${FA}', 'cs98s1a-ro', 'cs98s1a-ro@sample.invalid', 'Sample read-only', now()) returning id`).split("\n")[0].trim();
  if (sql(`select count(*) from platform_role_grant where staff_id = '${ro}'`) === "0") sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${FA}', '${ro}', 'READ_ONLY', 'seed:cs98s1a')`);
  const r = await start({ CLOCK_FIXTURE: "on", PLATFORM_ENVIRONMENT: "local", PLATFORM_IDENTITY: "local", STUDIO_PORT: String(PORT), DATABASE_URL: `postgresql://xr_studio@127.0.0.1:54329/${DBN}`, STUDIO_VAR: join(STUDIO, "var", `isolated-check-${PORT}`) }, 120_000, (out) => /Product Studio on/.test(out));
  const U = `http://localhost:${PORT}/api`;
  const tokenOf = async (actorId: string) => fetch(`${U}/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId, secondStep: true }) }).then(async (x) => ((await x.json()) as { token?: string }).token ?? null, () => null);
  const move = (t: string | null) => fetch(`${U}/demo/clock`, { method: "POST", headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : { "x-actor": "user-A" }) }, body: JSON.stringify({ advanceDays: 3 }) }).then(async (x) => ({ status: x.status, body: await x.json().catch(() => null) as { today?: string } | null }), () => ({ status: 0, body: null }));
  const day = () => fetch(`${U}/demo/clock`, { headers: { "x-actor": "user-A" } }).then(async (x) => ((await x.json()) as { today?: string }).today, () => undefined);
  const owner = await tokenOf("user-R"), readOnly = await tokenOf("cs98s1a-ro");
  const d0 = await day();
  const none = await move(null), ro403 = await move(readOnly), d1 = await day();
  const moved = await move(owner);
  r.stop();
  rmSync(join(STUDIO, "var", `isolated-check-${PORT}`), { recursive: true, force: true });
  ok("fail (route, FIX-7659): with the flag on a real local copy, POST /api/demo/clock with no staff session is 401 and with a read-only staff member 403; the day stays", !!d0 && none.status === 401 && ro403.status === 403 && d1 === d0, { none: none.status, ro: ro403.status, d0, d1, signedIn: [!!owner, !!readOnly] });
  ok("pass (route, FIX-7659): the Owner (agent/case:edit) moves it 3 days", moved.status === 200 && moved.body?.today === new Date(Date.parse(`${d0}T00:00:00Z`) + 3 * 86_400_000).toISOString().slice(0, 10), [moved.status, moved.body]);
}

// ------------------------------------------------------------------------------------------------ 1. the route under each setting (in process)
@Module({ controllers: [DemoClockController] }) class ClockApp {}
const app = await NestFactory.create(ClockApp, { logger: false, abortOnError: false });
await app.listen(0, "127.0.0.1");
const BASE = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}/api/demo/clock`;
const post = (b: unknown) => fetch(BASE, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).then(async (x) => ({ status: x.status, body: await x.json().catch(() => null) as { today?: string } | null }));
const env = (e: Record<string, string | undefined>) => { for (const k of ["CLOCK_FIXTURE", "PLATFORM_ENVIRONMENT", "STUDIO_PORT"]) { if (e[k] === undefined) delete process.env[k]; else process.env[k] = e[k]; } };
try {
  // The fixture is made on first use with the flag on a local copy (as the feature's provider does at start).
  env({ CLOCK_FIXTURE: "on", PLATFORM_ENVIRONMENT: "local", STUDIO_PORT: "4478" });
  const clock = recruitmentClock(systemClock);
  const day0 = clock.now().toISOString().slice(0, 10);
  env({ CLOCK_FIXTURE: "on", PLATFORM_ENVIRONMENT: "local", STUDIO_PORT: "4400" });
  const on4400 = await post({ advanceDays: 28 });
  env({ CLOCK_FIXTURE: "on", PLATFORM_ENVIRONMENT: "test", STUDIO_PORT: "4478" });
  const staging = await post({ advanceDays: 28 });
  env({ PLATFORM_ENVIRONMENT: "local", STUDIO_PORT: "4478" });
  const off = await post({ advanceDays: 28 });
  ok("fail (route, Lead 11 line 1): 404 with the flag on :4400, with the flag on a copy run as staging, and without the flag; the day never moved", on4400.status === 404 && staging.status === 404 && off.status === 404 && clock.now().toISOString().slice(0, 10) === day0, [on4400.status, staging.status, off.status]);
  env({ CLOCK_FIXTURE: "on", PLATFORM_ENVIRONMENT: "local", STUDIO_PORT: "4478" });
  const moved = await post({ advanceDays: 28 });
  const want = new Date(Date.parse(`${day0}T00:00:00Z`) + 28 * 86_400_000).toISOString().slice(0, 10);
  ok("pass (route): with the flag on a local copy off :4400, advanceDays 28 moves the recruitment clock 28 days", moved.status === 200 && moved.body?.today === want && clock.now().toISOString().slice(0, 10) === want, [moved.status, moved.body]);
  const bad = await Promise.all([{ advanceDays: 0 }, { advanceDays: -3 }, { advanceDays: 1.5 }, { advanceDays: "28" }, { advanceDays: 367 }, { advanceDays: 1, setTo: "2020-01-01" }, []].map(post));
  ok("fail (route): 0, a negative, a fraction, a string, over 366, an unknown field and a non-object are each 400; the day stays", bad.every((x) => x.status === 400) && clock.now().toISOString().slice(0, 10) === want, bad.map((x) => x.status));
} finally { await app.close(); }

process.exit(summary() ? 1 : 0);
