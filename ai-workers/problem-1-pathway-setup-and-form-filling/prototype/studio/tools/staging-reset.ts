// L-PIPE11 STAGING-RESET (P-951: "a staging-safe sample-data reset, never production"): what the Mac demo's reset puts
// back for the Sample firms (the Sample firms and their staff, their front office, their seed settings) and the five
// provincial streams (samples/provincial-streams/*.json), on staging, as a one-off task run like tools/first-owner.ts:
// `aws ecs run-task` on the service's own image, with the service's own settings (DATABASE_URL, PLATFORM_ENVIRONMENT, ...):
//   tsx --tsconfig api/tsconfig.json tools/staging-reset.ts --expect-account <12 digits> --expect-role <task role name> [--dry-run]
// Run by hand from main on staging only (the row: the lane builds and tests it, never runs it on staging).
// Refused before any write (stagingResetRefusal, the first thing the run does; the database is not opened until it
// passes), each on this task's own facts, never a flag alone:
//   1. environment: this process's PLATFORM_ENVIRONMENT must be "test" (staging); production or anything else is refused;
//   2. account: the AWS account of the task's own role must be --expect-account (the staging account, given by hand);
//   3. role: the task's own role name must be --expect-role, name staging and never production.
// The account and role are read from the task's role ARN (ECS's container credentials endpoint; only RoleArn is kept,
// the keys in that answer are dropped unread and never printed). No endpoint (not an ECS task) → refused.
// Writes (Sample data only, AGENTS rule 4), each the app's own code, as the demo's reset and start.sh run them:
//   a. the Sample firms, staff and grants (PF-3's seedSampleFirms; idempotent), each then marked check-only (STAGING-NO-SEED-DEMO,
//      P-1100 (3): kept for automated checks, never shown in a demo; api/src/platform/check-only.ts; idempotent);
//   b. their front office (seedSampleFirmsFrontOffice: pipeline stages, booking types, sales setup; idempotent);
//   c. their seed settings (resetSampleFirmSettings: each change audited, actor "system", reason "demo reset");
//   d. the five provincial streams through the app's own endpoints (loadStream, as tools/demo-provincial-streams.ts does on
//      the Mac), as staging's three Sample content staff (their sessions; STAGING-RESET-PROVINCIAL below), never a
//      simulated person: the service's own server is started inside this task on 127.0.0.1 only (a free
//      port; never reachable from outside the task), the streams are loaded, and it is stopped. A stream already
//      released is left as it is. That server is the whole service, so while it runs it also works staging's background
//      jobs (its pg-boss worker and schedules), as a second service task would (review N1; unlike first-owner.ts, which
//      runs no job worker).
// Not done here (P-951 makes the Mac demo's reset an offline backup only; DEMO-OFF, Lead 43 on #5518): no configuration
// is emptied and no case is deleted; the six are not reloaded. A stream that cannot load because staging has no
// Provincial nominees program says so (exit 1) and nothing else is changed by that stream.
// --dry-run: the refusals, then reads only (which Sample firms and streams are there); writes nothing.
// Exit 0 done (or, dry, would do), 2 refused, 1 a step failed (its words name it). Prints no key, token or secret. US$0.
import { execFileSync, spawn, spawnSync, type ChildProcess } from "node:child_process";
import { request } from "node:http";
import { createServer } from "node:net";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { PrismaClient } from "@prisma/client";
import { loadStream, streamFiles, type Res } from "./provincial-streams-load.ts";

/** `stripeSetup` (TRIAL-START staging part, Lead 21 on #7890): instead of the reset, after the same refusals, the task
 *  runs api/src/platform/billing/stripe-setup.ts (its own refusals: a test key only, never production), with
 *  --dry-run when the reset is dry; the reset's steps are not run. */
export type ResetArgs = { expectAccount: string; expectRole: string; dryRun: boolean; stripeSetup?: true };
/** The task's own facts the refusals read. account and role are null when they could not be read. */
export type TaskFacts = { environment: string; account: string | null; role: string | null };

const USAGE = "usage: staging-reset.ts --expect-account <12 digits> --expect-role <task role name> [--dry-run] [--stripe-setup]";
export function resetArgsOf(argv: string[]): ResetArgs | string {
  // any argument starting with "-" that is not a known flag is refused (a "-dry-run" never becomes a real run)
  const value = (flag: string) => { const i = argv.indexOf(flag); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("-") ? argv[i + 1] : undefined; };
  const known = new Set(["--expect-account", "--expect-role", "--dry-run", "--stripe-setup"]);
  const expectAccount = value("--expect-account"), expectRole = value("--expect-role");
  if (argv.some((a) => a.startsWith("-") && !known.has(a)) || !expectAccount || !expectRole) return USAGE;
  if (!/^\d{12}$/.test(expectAccount)) return `${USAGE}\n--expect-account is an AWS account id: 12 digits.`;
  return { expectAccount, expectRole, dryRun: argv.includes("--dry-run"), ...(argv.includes("--stripe-setup") ? { stripeSetup: true as const } : {}) };
}
/** The Stripe set-up's command line in this task (--stripe-setup): the dry run passes on as its --dry-run. */
export const stripeSetupArgs = (a: ResetArgs) => ["--tsconfig", "api/tsconfig.json", "api/src/platform/billing/stripe-setup.ts", ...(a.dryRun ? ["--dry-run"] : [])];

const PRODUCTION = /prod/i;
/** Why this task may not reset, from its own facts, else null. Checked before the database is opened. */
export function stagingResetRefusal(t: TaskFacts, a: ResetArgs): string | null {
  if (t.environment !== "test") return `Refused (environment): the staging reset runs only where PLATFORM_ENVIRONMENT is test (staging); here it is ${t.environment || "unset"}. Nothing was written.`;
  if (!t.account || t.account !== a.expectAccount) return `Refused (account): this task's AWS account is ${t.account ?? "not readable"}, not the staging account given (--expect-account). Nothing was written.`;
  if (!t.role || PRODUCTION.test(t.role) || !/staging/i.test(t.role) || t.role !== a.expectRole) return `Refused (role): this task's role is ${t.role ?? "not readable"}; the reset runs only under the staging task role given (--expect-role), whose name says staging and never production. Nothing was written.`;
  return null;
}

/** account and role name from an IAM role ARN (arn:aws:iam::<account>:role/<path/>name, or an assumed-role ARN). */
export function roleOf(arn: unknown): { account: string; role: string } | null {
  const m = /^arn:aws[a-z-]*:(iam|sts)::(\d{12}):(role|assumed-role)\/([\w+=,.@/-]+)$/.exec(String(arn ?? ""));
  if (!m) return null;
  const parts = m[4].split("/").filter(Boolean);
  // a role ARN: its last part is the name (any parts before are its path); an assumed role: role name, then the session
  const role = m[3] === "role" ? parts.at(-1) : parts.length === 2 ? parts[0] : undefined;
  return role && /^[\w+=,.@-]+$/.test(role) ? { account: m[2], role } : null;
}

/** The task's own facts: its environment from its settings, its account and role from ECS's credentials endpoint. */
export async function taskFacts(env: NodeJS.ProcessEnv, fetchJson: (url: string) => Promise<unknown> = getJson): Promise<TaskFacts> {
  const environment = (env.PLATFORM_ENVIRONMENT ?? "").trim();
  const rel = env.AWS_CONTAINER_CREDENTIALS_RELATIVE_URI;
  if (!rel || !rel.startsWith("/")) return { environment, account: null, role: null };
  let arn: unknown;
  try { arn = ((await fetchJson(`http://169.254.170.2${rel}`)) as { RoleArn?: unknown })?.RoleArn; } catch { arn = null; }   // only RoleArn is kept
  const r = roleOf(arn);
  return { environment, account: r?.account ?? null, role: r?.role ?? null };
}
function getJson(url: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const req = request(url, { timeout: 5_000 }, (res) => { const c: Buffer[] = []; res.on("data", (x: Buffer) => c.push(x)); res.on("end", () => { try { resolve(JSON.parse(Buffer.concat(c).toString("utf8"))); } catch (e) { reject(e); } }); });
    req.on("timeout", () => req.destroy(new Error("timeout"))); req.on("error", reject); req.end();
  });
}

export type ResetSteps = {
  /** a: the Sample firms, staff and grants. */ firms: () => Promise<string>;
  /** b: their front office. */ frontOffice: () => Promise<string>;
  /** c: their seed settings. */ settings: () => Promise<string>;
  /** d: the five streams; returns each stream's line and how many did not load. */ streams: () => Promise<{ lines: string[]; bad: number }>;
  /** --dry-run: what is there now (reads only). */ survey: () => Promise<string[]>;
};
export type ResetResult = { code: 0 | 1 | 2; lines: string[] };

/** The reset: the refusals first (nothing is called before they pass), then the steps in order; a failed step stops it. */
export async function stagingReset(facts: TaskFacts, a: ResetArgs, steps: () => ResetSteps): Promise<ResetResult> {
  const why = stagingResetRefusal(facts, a);
  if (why) return { code: 2, lines: [why] };
  const s = steps(), lines: string[] = [];
  if (a.dryRun) return { code: 0, lines: [...await s.survey(), "Dry run: a real run would seed the Sample firms, their front office and settings, and load the five provincial streams as the three Sample content staff (their sessions, never a simulated person). Nothing was written."] };
  for (const [name, step] of [["Sample firms", s.firms], ["front office", s.frontOffice], ["settings", s.settings]] as const) {
    try { lines.push(`${name}: ${await step()}`); }
    catch (e) { lines.push(`FAIL ${name}: ${e instanceof Error ? e.message.slice(0, 300) : "error"} (the steps after it did not run)`); return { code: 1, lines }; }
  }
  // Review I1: a failure in step d (its server, a read) is named here and the lines of a-c are kept; only the error's
  // own message is shown, never a command line (syncSql's child reads DATABASE_URL from its environment, never argv).
  let st: { lines: string[]; bad: number };
  try { st = await s.streams(); }
  catch (e) { lines.push(`FAIL provincial streams: ${e instanceof Error ? e.message.split("\n")[0].slice(0, 300) : "error"}`); return { code: 1, lines }; }
  lines.push(...st.lines, `provincial streams: ${st.bad ? `${st.bad} not loaded` : "all loaded"}`);
  return { code: st.bad ? 1 : 0, lines };
}

// ---- the real steps (only in the task; the test gives its own) ----
const STUDIO = join(import.meta.dirname, "..");

/** A read whose answer loadStream needs at once (it reads like psql -At): one query in a child node process, in a
 *  read-only transaction (review N2). The database address reaches the child only through its environment (review I1:
 *  an execFileSync error quotes its command line, which therefore holds no secret). */
const READ_CHILD = `const { Client } = require("pg"); let i = ""; process.stdin.on("data", (d) => i += d).on("end", async () => { const c = new Client({ connectionString: process.env.DATABASE_URL }); await c.connect(); try { await c.query("begin transaction read only"); const r = await c.query({ text: i, rowMode: "array" }); await c.query("rollback"); process.stdout.write(r.rows.map((x) => x.join("|")).join("\\n")); } finally { await c.end(); } });`;
export function readOnlySql(q: string): string | null {
  return /^\s*select\b/i.test(q) && !q.includes(";") ? q : null;
}
function syncSql(url: string) {
  return (q: string) => {
    if (!readOnlySql(q)) throw new Error("the stream loader asked for something other than one select through its read door");
    try { return execFileSync(process.execPath, ["-e", READ_CHILD], { cwd: STUDIO, input: q, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, DATABASE_URL: url } }).trim(); }
    catch { throw new Error("a read for the stream loader failed (the database's answer is not shown: run --dry-run to see what is there)"); }
  };
}

const freePort = () => new Promise<number>((resolve, reject) => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = (s.address() as { port: number }).port; s.close(() => resolve(p)); }); s.on("error", reject); });

const withoutSessions = (env: NodeJS.ProcessEnv) => { const e = { ...env }; delete e[SESSIONS_ENV]; return e; };
/** The service's own server, inside this task on 127.0.0.1 only, until the streams are loaded. */
async function loopbackServer(): Promise<{ port: number; child: ChildProcess }> {
  const port = await freePort();
  const child = spawn(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", "api/tsconfig.json", "api/src/main.ts"], { cwd: STUDIO, env: { ...withoutSessions(process.env), STUDIO_PORT: String(port) }, stdio: ["ignore", "ignore", "inherit"] });
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`the service's server stopped while starting (exit ${child.exitCode})`);
    const up = await new Promise<boolean>((r) => { const q = request({ host: "127.0.0.1", port, path: "/api/health", timeout: 2_000 }, (res) => { res.resume(); r((res.statusCode ?? 0) > 0); }); q.on("error", () => r(false)); q.on("timeout", () => { q.destroy(); r(false); }); q.end(); });
    if (up) return { port, child };
    await new Promise((r) => setTimeout(r, 1_000));
  }
  child.kill("SIGTERM");
  throw new Error("the service's server did not answer on its loopback port within 2 minutes");
}

// STAGING-RESET-PROVINCIAL (R1.1; run 49305975887 failed all five streams with ACTOR_HEADER_REFUSED, core.ts
// refuseActorHeader): off a local copy a simulated person (`x-actor`) is refused on every Studio route, and it stays so.
// The streams are therefore loaded as staging's three real Sample content staff (IJ-4's author, reviewer, approver, made
// by tools/staging-content-staff.sh): the job signs each in with Cognito (password, then authenticator code) and hands
// their access tokens to this task in its environment (SESSIONS_ENV, never its command line); each call carries one of
// them as `x-system-session`, the Studio door's header (features/studio-staff-door.ts), and never `x-actor`. The task
// ends those sessions when the streams are done (sessionsEndedAt, which the guard checks on every call), so a token
// seen in the task's description is refused from then on.
export const SESSIONS_ENV = "STAGING_RESET_CONTENT_SESSIONS";
export type ContentSessions = { author: string; reviewer: string; approver: string };
/** The simulated people loadStream names (provincial-streams-load.ts AUTHOR, REVIEWER, APPROVER) → whose session acts. */
export const CONTENT_ROLE_OF: Readonly<Record<string, keyof ContentSessions>> = Object.freeze({ "user-A": "author", "user-C": "reviewer", "user-B": "approver" });
/** The three Sample content staff's emails, by role (sample-staff.ts; the job signs in these three only). */
export const CONTENT_EMAIL_OF: Readonly<Record<keyof ContentSessions, string>> = Object.freeze({ author: "content.author.sample@expatready.example.com", reviewer: "content.reviewer.sample@expatready.example.com", approver: "content.approver.sample@expatready.example.com" });
const TOKEN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
/** The three sessions from the job's JSON, or why not (never echoing a value). */
export function contentSessionsOf(raw: string | undefined): ContentSessions | string {
  if (!raw) return `no content staff sessions were given (${SESSIONS_ENV} is empty): the job signs the three Sample content staff in first (tools/staging-reset-task.sh)`;
  let j: unknown; try { j = JSON.parse(raw); } catch { return `${SESSIONS_ENV} is not JSON`; }
  const o = (j ?? {}) as Record<string, unknown>, out: Partial<ContentSessions> = {};
  for (const k of ["author", "reviewer", "approver"] as const) {
    const t = o[k];
    if (typeof t !== "string" || t.length > 8192 || !TOKEN.test(t)) return `${SESSIONS_ENV} has no ${k}'s session (a signed-in token)`;
    out[k] = t;
  }
  if (new Set(Object.values(out)).size !== 3) return `${SESSIONS_ENV} gives one session to two people`;
  return out as ContentSessions;
}
/** One call's headers: the session of the content staff member who acts, never `x-actor` (refused off a local copy). */
export function callHeaders(actor: string | null | undefined, sessions: ContentSessions, length?: number): Record<string, string | number> {
  const role = CONTENT_ROLE_OF[actor ?? "user-A"];
  if (!role) throw new Error(`the stream loader asked to act as ${String(actor)}, who is none of the three Sample content staff`);
  return { "content-type": "application/json", ...(length !== undefined ? { "content-length": length } : {}), "x-system-session": sessions[role] };
}

/** The app's own routes on host:port, each call as the content staff member whose step it is. */
export function sessionCall(port: number, sessions: ContentSessions, host = "127.0.0.1") {
  return (method: string, path: string, body?: unknown, actor: string | null = "user-A"): Promise<Res> => new Promise((resolve, reject) => {
    const data = body === undefined ? undefined : Buffer.from(JSON.stringify(body));
    const headers = callHeaders(actor, sessions, data?.length);
    const req = request({ host, port, path: `/api${path}`, method, headers, agent: false }, (res) => {
      const c: Buffer[] = []; res.on("data", (x: Buffer) => c.push(x));
      res.on("end", () => { const t = Buffer.concat(c).toString("utf8"); let j: unknown = t; try { j = JSON.parse(t); } catch { /* not JSON */ } resolve({ status: res.statusCode ?? 0, body: j }); });
    });
    req.on("error", reject); if (data) req.write(data); req.end();
  });
}

type SessionsDb = { platSystemStaff: Pick<PrismaClient["platSystemStaff"], "updateMany"> };
/** Ends the three Sample content staff's sessions now (the guard refuses a session that started at or before this). */
export async function endContentSessions(db: SessionsDb, now = new Date()): Promise<number> {
  const r = await db.platSystemStaff.updateMany({ where: { email: { in: Object.values(CONTENT_EMAIL_OF) } }, data: { sessionsEndedAt: now } });
  return r.count;
}

export function realSteps(db: PrismaClient, url: string, sessions: ContentSessions | string): ResetSteps {
  const sql = syncSql(url);
  return {
    firms: async () => { const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts"); const r = await seedSampleFirms(db); const { markCheckOnly } = await import("../api/src/platform/check-only.ts"); const marked = await markCheckOnly(db); return `${r.firmsAdded} firms, ${r.staffAdded} staff, ${r.grantsAdded} role grants added (the rest were there); ${marked.length ? `marked check-only: ${marked.join(", ")}` : "every seeded firm already check-only"}`; },
    frontOffice: async () => {
      const { seedSampleFirmsFrontOffice } = await import("../api/src/front-office/firm-seed.ts");
      const r = await seedSampleFirmsFrontOffice(db);
      if (r.failed.length || r.missing.length) throw new Error(`front office: ${r.missing.length ? `missing ${r.missing.join(", ")}; ` : ""}${r.failed.map((f) => f.error).join("; ")}`);
      return `${r.results.length} Sample firms seeded`;
    },
    settings: async () => { const { resetSampleFirmSettings } = await import("../api/src/platform/identity/demo-reset.ts"); const r = await resetSampleFirmSettings(db); return `${r.changed.length} settings put back to their seed values (each audited)`; },
    streams: async () => {
      // STAGING-RESET-PROVINCIAL: no sessions → the step fails in words before the server starts (never a simulated person)
      if (typeof sessions === "string") throw new Error(sessions);
      const { port, child } = await loopbackServer();
      const call = sessionCall(port, sessions), lines: string[] = [];
      let bad = 0;
      try {
        for (const { name, file } of streamFiles()) {
          const r = await loadStream(call, sql, file);
          if (r.problems.length) { bad++; lines.push(`FAIL ${name}: ${file.label} — ${r.problems.join("; ")}`); }
          else lines.push(`${name}: ${file.label} released (combination ${r.combination})`);
        }
      } finally { child.kill("SIGTERM"); }
      return { lines, bad };
    },
    survey: async () => {
      const firms = await db.platformFirm.findMany({ where: { key: { in: (await import("../api/src/platform/seed-sample-firms.ts")).sampleFirmKeys() } }, select: { key: true } });
      const released: string[] = [];
      for (const { name, file } of streamFiles()) {
        const ids = (await db.combination.findMany({ where: { combinationKey: file.combination_key }, select: { id: true } })).map((c) => c.id);
        const n = ids.length ? await db.configRelease.count({ where: { combinationId: { in: ids }, status: "RELEASED" } }) : 0;
        released.push(`${name}: ${file.label} ${n ? "released" : "not released"}`);
      }
      return [`Sample firms here: ${firms.map((f) => f.key).sort().join(", ") || "none"}`, ...released];
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = resetArgsOf(process.argv.slice(2));
  if (typeof args === "string") { console.error(args); process.exit(2); }
  const facts = await taskFacts(process.env);
  // The refusals before anything else: the database is opened only once they pass (inside steps()).
  const why = stagingResetRefusal(facts, args);
  if (why) { console.error(why); process.exit(2); }
  if (args.stripeSetup) {
    // The refusals passed: the Stripe set-up alone, with this task's own settings (no content session reaches it).
    const r = spawnSync(join(STUDIO, "node_modules", ".bin", "tsx"), stripeSetupArgs(args), { cwd: STUDIO, env: withoutSessions(process.env), stdio: "inherit" });
    process.exit(r.status ?? 1);
  }
  const { Db } = await import("../api/src/core.ts");
  const db = new Db(), url = process.env.DATABASE_URL ?? "";
  // STAGING-RESET-PROVINCIAL: the sessions are read once and taken out of this process's environment (no child sees them)
  const sessions = contentSessionsOf(process.env[SESSIONS_ENV]);
  delete process.env[SESSIONS_ENV];
  try {
    const r = await stagingReset(facts, args, () => realSteps(db, url, sessions));
    for (const l of r.lines) (r.code ? console.error : console.log)(l);
    process.exitCode = r.code;
  } catch (e) { console.error(`staging reset failed (${e instanceof Error ? e.name : "error"})`); process.exitCode = 1; }
  finally {
    // STAGING-RESET-PROVINCIAL: whatever happened above, sessions handed to this task end with it (a failed step too)
    if (typeof sessions !== "string") {
      try { console.log(`content staff sessions: ${await endContentSessions(db)} of 3 ended (their tokens are refused from now on)`); }
      catch { console.error("FAIL content staff sessions: they could not be ended (they lapse within the hour)"); process.exitCode = process.exitCode || 1; }
    }
    await db.$disconnect();
  }
}
