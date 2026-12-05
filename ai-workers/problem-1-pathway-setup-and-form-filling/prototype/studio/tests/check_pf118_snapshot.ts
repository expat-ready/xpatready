// PF-118 part 2 (R1.118; SA-9-1, -1a, -4, -5a, -7, -8, -9a, -13, -21, -23, -25): the nightly Business numbers. Each Done-when
// line a pass and a fail, on a fake clock and seeded firms (a Trial firm, an Active one, one on Payment hold, one in
// Security lock, one created and one cancelled this month, one cancelled and re-subscribed, trials ending converted and
// not, staff signed in 29 and 31 days ago, a demo firm): each number's value; the definitions; demo firms add nothing and
// count again the night after the marker is cleared; one row per number per day; two retries, then the last good night
// kept with its "numbers as of" and the failure in the run table, redacted; the status page's line Not working, then
// Working; the snapshot's columns; one usage event per firm, feature and day, ranked; no money figure; the walls; QA-871's
// Internal (Sample) plan; the migration rolls back and applies again. Scratch database, US$0, no model call.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf118_snapshot.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const THIS = "20261205183000_shared__pf118_analytics";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf118s_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const psqlFile = (f: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-1", "-f", f], { stdio: ["ignore", "ignore", "pipe"] });
const refused = (q: string, re: RegExp) => { try { sql(q); return false; } catch (e) { return re.test(String((e as { stderr?: unknown }).stderr ?? e)); } };

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";
const { Db } = await import("../api/src/core.ts");
const { wallUnscopedQueries } = await import("../api/src/platform/firm-scope.ts");
const { NightlyNumbers, METRICS, STATUS_WHEN_BROKEN, NIGHTLY_CRON, NIGHTLY_TRIES } = await import("../api/src/platform/analytics/nightly.ts");
const { FeatureUsage } = await import("../api/src/platform/analytics/usage.ts");
const { businessNumbersCheck } = await import("../api/src/platform/analytics/status-check.ts");
const { Integrations } = await import("../api/src/platform/integrations/checks.ts");
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
wallUnscopedQueries();
const db = new Db();
try {
  // ------------------------------------------------------------------------------------------------ QA-871: the plan
  const plan = sql(`select code || '|' || name || '|' || monthly_price_cents || '|' || yearly_price_cents || '|' || coalesce(stripe_monthly_price_id, '-') || '|' || coalesce(stripe_yearly_price_id, '-') || '|' || active || '|' || platform_plan_is_free(id) from platform_plan where code = 'internal'`);
  ok("QA-871 pass (SA-2-40): one Internal (Sample) plan, prices 0, no Stripe price, read as Internal ($0), never offered (not active)", plan === "internal|Internal (Sample)|0|0|-|-|false|true", plan);
  const lim = sql(`select string_agg(l.metric || '=' || coalesce(l.limit_value::text, 'unlimited'), ',' order by l.metric) from platform_plan_limit l join platform_plan p on p.id = l.plan_id where p.code = 'internal'`);
  const firmLim = sql(`select string_agg(l.metric || '=' || coalesce(l.limit_value::text, 'unlimited'), ',' order by l.metric) from platform_plan_limit l join platform_plan p on p.id = l.plan_id where p.code = 'firm'`);
  ok("QA-871 / breaker B4 fail: the Internal plan has its case and storage limits (the Firm (Sample) plan's), so a demo firm is not held at 0", lim !== "" && lim === firmLim, { lim, firmLim });
  ok("QA-871 fail: the Sample paid plans are still paid (not Internal)", sql(`select string_agg(code, ',' order by code) from platform_plan where platform_plan_is_free(id)`) === "internal");

  // ------------------------------------------------------------------------------------------------ seeded firms
  const P = { team: sql(`select id from platform_plan where code = 'team'`), internal: sql(`select id from platform_plan where code = 'internal'`) };
  const firm = (key: string, status: string) => {
    const id = sql(`select gen_random_uuid()`);
    sql(`begin; select set_config('app.firm_id', '${id}', true); insert into platform_firm (id, key, operating_name, country_code, status, contact_email, updated_at) values ('${id}', '${key}', 'Sample ${key}', 'CA', '${status}', '${key}@pf118.example', now()); commit`);
    return id;
  };
  const sub = (f: string, status: string, created: string, o: { updated?: string; trialEnds?: string; plan?: string } = {}) =>
    sql(`begin; select set_config('app.firm_id', '${f}', true); insert into platform_subscription (id, firm_id, plan_id, status, created_at, updated_at, trial_ends_at) values (gen_random_uuid(), '${f}', '${o.plan ?? P.team}', '${status}', '${created}', '${o.updated ?? created}', ${o.trialEnds ? `'${o.trialEnds}'` : "null"}); commit`);
  const staff = (f: string, n: string, signedIn: string) => sql(`begin; select set_config('app.firm_id', '${f}', true); insert into platform_staff (id, firm_id, email, display_name, status, last_sign_in_at, updated_at) values (gen_random_uuid(), '${f}', '${n}@pf118.example', 'Sample ${n}', 'ACTIVE', '${signedIn}', now()); commit`);
  const ended = (f: string, at: string) => sql(`begin; select set_config('app.firm_id', '${f}', true); insert into module_event (id, firm_id, type, occurred_at, subject_id, payload) values (gen_random_uuid(), '${f}', 'firm.subscription_changed', '${at}', '${f}', '{"old": "ACTIVE", "new": "ENDED", "reason": "stripe canceled"}'); commit`);
  // Night 1 runs at 03:17 Toronto on 20 Dec (SA-09 BR-15) and counts 19 Dec, cut off at midnight Toronto (CUT1).
  const NIGHT1 = Date.parse("2026-12-20T08:17:00Z"), CUT1 = Date.parse("2026-12-20T05:00:00Z"), DAY = 86_400_000;
  const T = firm("t-trial", "TRIAL"); sub(T, "TRIAL", "2026-12-03T10:00:00Z", { trialEnds: "2027-01-03T10:00:00Z" });
  const A = firm("a-active", "ACTIVE"); sub(A, "ACTIVE", "2026-10-01T10:00:00Z");
  const H = firm("h-hold", "PAYMENT_HOLD"); sub(H, "PAYMENT_HOLD", "2026-09-01T10:00:00Z");
  const L = firm("l-lock", "SECURITY_LOCK"); sub(L, "ACTIVE", "2026-09-01T10:00:00Z");
  const X = firm("x-cancelled", "ACTIVE"); sub(X, "ENDED", "2026-08-01T10:00:00Z", { updated: "2026-12-10T10:00:00Z" }); ended(X, "2026-12-10T10:00:00Z");
  const R = firm("r-resubscribed", "ACTIVE"); sub(R, "ENDED", "2026-07-01T10:00:00Z", { updated: "2026-12-05T10:00:00Z" }); ended(R, "2026-12-05T10:00:00Z"); sub(R, "ACTIVE", "2026-12-06T10:00:00Z");
  // Review I2: cancelled last month; a later billing sync rewrote its row's updated_at this month.
  const Y = firm("y-cancelled-november", "ACTIVE"); sub(Y, "ENDED", "2026-06-01T10:00:00Z", { updated: "2026-12-15T10:00:00Z" }); ended(Y, "2026-11-10T10:00:00Z");
  // Review I3: a sign-up whose Checkout never finished (still in set-up), with a trial ending this month.
  // Breaker B2: first subscribed at 03:00 UTC on 1 Dec, which is 30 Nov in Toronto: new in November, not December.
  const W = firm("w-toronto-30-nov", "ACTIVE"); sub(W, "ACTIVE", "2026-12-01T03:00:00Z");
  const S = firm("s-setup", "PROVISIONING"); sub(S, "TRIAL", "2026-12-04T10:00:00Z", { trialEnds: "2026-12-18T10:00:00Z" });
  const C = firm("c-converted", "ACTIVE"); sub(C, "ACTIVE", "2026-11-28T10:00:00Z", { trialEnds: "2026-12-12T10:00:00Z" });
  const N = firm("n-not-converted", "PAYMENT_HOLD"); sub(N, "PAYMENT_HOLD", "2026-11-30T10:00:00Z", { trialEnds: "2026-12-14T10:00:00Z" });
  const D = firm("d-demo", "ACTIVE"); sub(D, "ACTIVE", "2026-12-02T10:00:00Z", { plan: P.internal, trialEnds: "2026-12-16T10:00:00Z" });
  staff(A, "s29", new Date(CUT1 - 29 * DAY).toISOString()); staff(A, "s31", new Date(CUT1 - 31 * DAY).toISOString()); staff(D, "sdemo", new Date(CUT1 - DAY).toISOString()); staff(S, "ssetup", new Date(CUT1 - DAY).toISOString());
  sql(`insert into platform_firm_demo (firm_id, reason, set_by, set_at) values ('${D}', 'Sample sales demo firm', 'ourstaff:${"0".repeat(8)}-0000-0000-0000-${"0".repeat(12)}', now())`);

  // Usage: A twice the same day (one event), T once, the demo firm once.
  let now = CUT1 - 3 * 3600_000;
  const usage = new FeatureUsage({ db, now: () => new Date(now) });
  await usage.used(A, "case_search"); await usage.used(A, "case_search"); await usage.used(T, "case_search"); await usage.used(D, "case_search"); await usage.used(A, "web_forms");
  const events = sql(`select count(*) from platform_feature_usage where feature = 'case_search' and firm_id = '${A}'`);
  ok("PF-118 SA-9-9a pass/fail: a feature used twice by one firm in a day writes one event (firm, feature, day only)", events === "1" && sql(`select string_agg(column_name, ',' order by ordinal_position) from information_schema.columns where table_name = 'platform_feature_usage'`) === "firm_id,feature,day", events);
  let refusedCode = false; try { await usage.used(A, "Bad Feature!"); } catch { refusedCode = true; }
  ok("PF-118 SA-9-9a fail: a feature code that is not a code is refused", refusedCode);

  // ------------------------------------------------------------------------------------------------ night 1
  now = NIGHT1;
  let failTries = 0, failWords = "";
  const nightly = new NightlyNumbers({ db, now: () => new Date(now), sleep: async () => undefined, beforeTry: () => { if (failTries > 0) { failTries--; throw new Error(failWords); } } });
  const r1 = await nightly.run();
  const night = (day: string) => Object.fromEntries(sql(`select metric || '=' || value from plat_system_analytics_snapshot where day = '${day}' order by metric`).split("\n").filter(Boolean).map((l) => l.split("=")).map(([k, v]) => [k, Number(v)]));
  const n1 = night("2026-12-19");
  const want = { "firms.trial": 1, "firms.active": 4, "firms.payment_hold": 2, "firms.security_lock": 1, "firms.new": 1, "firms.cancelled": 1, "trials.ended": 2, "trials.converted": 1, "users.monthly_active": 1, "usage.case_search": 2, "usage.web_forms": 1 };
  const off = Object.entries(want).filter(([k, v]) => n1[k] !== v);
  ok("PF-118 pass (SA-9-1, -4, -5a, -7, -8): each number counts its seeded case and gives the expected value", r1.written && r1.attempts === 1 && off.length === 0, { r1, off, n1 });
  ok("PF-118 pass: every number of the list has its row (module counts 0 on this data), one row per number", METRICS.every((m) => n1[m] !== undefined) && Number(sql(`select count(*) from plat_system_analytics_snapshot where day = '2026-12-19'`)) === METRICS.length + 2, n1);
  ok("PF-118 BR-1 fail: an Active firm with a cancelled (ended) subscription is not active; a firm in Security lock is not active either", n1["firms.active"] === 4, n1["firms.active"]);
  ok("PF-118 BR-3 pass/fail: a firm that reached Trial this month is new; one that cancelled and re-subscribed this month is active, never also cancelled, and not new", n1["firms.new"] === 1 && n1["firms.cancelled"] === 1, n1);
  ok("PF-118 SA-9-5a: trials that ended this month (2) and the one that converted (1); a trial ending next month is not counted", n1["trials.ended"] === 2 && n1["trials.converted"] === 1, n1);
  ok("PF-118 SA-9-7 pass/fail: staff signed in 29 days ago count, 31 days ago do not (a count only)", n1["users.monthly_active"] === 1, n1["users.monthly_active"]);
  ok("PF-118 review I2 fail: a firm cancelled last month is not cancelled again when a later sync rewrites its row this month", n1["firms.cancelled"] === 1, n1["firms.cancelled"]);
  ok("PF-118 review I3 fail: a sign-up still in set-up is neither a new firm, nor an ended trial, nor its staff an active user", n1["firms.new"] === 1 && n1["trials.ended"] === 2 && n1["users.monthly_active"] === 1, n1);
  ok("PF-118 SA-9-23 fail: the demo firm adds nothing (new, active, trial ended, its staff's sign-in, its feature use)", n1["firms.new"] === 1 && n1["users.monthly_active"] === 1 && n1["usage.case_search"] === 2 && n1["firms.active"] === 4, n1);
  ok("PF-118 breaker B2 fail (SA-09 BR-15): a firm that began on 30 Nov in Toronto (1 Dec UTC) is not new in December", n1["firms.new"] === 1, n1["firms.new"]);
  const latest1 = await nightly.latest();
  ok("PF-118 SA-9-24 / review I1: the night writes the day that ended, its \"numbers as of\" the midnight cut-off", latest1?.day === "2026-12-19" && latest1.asOf === new Date(CUT1).toISOString(), latest1);

  // One row per number per day.
  const before = sql(`select count(*) || ':' || (select count(*) from plat_system_analytics_run) from plat_system_analytics_snapshot`);
  const again = await nightly.run();
  ok("PF-118 SA-9-21 fail: a second run the same night writes no row", again.skipped === true && sql(`select count(*) || ':' || (select count(*) from plat_system_analytics_run) from plat_system_analytics_snapshot`) === before, { again, before });
  ok("PF-118 SA-9-21: the run time is a code constant, nightly", /^\d+ \d+ \* \* \*$/.test(NIGHTLY_CRON) && NIGHTLY_TRIES === 3);
  // Review R2-1 / breaker round 2 R2-1: a local time that the spring-forward day skips (02:xx in Toronto) never fires that day.
  const [cm, ch] = NIGHTLY_CRON.split(" ").map(Number); const hhmm = `${String(ch).padStart(2, "0")}:${String(cm).padStart(2, "0")}`;
  const skipped = (t: string) => Number(sql(`select count(*) from generate_series('2026-01-01'::date, '2028-12-31'::date, '1 day') d where to_char(((d::date + time '${t}') at time zone 'America/Toronto') at time zone 'America/Toronto', 'HH24:MI') <> '${t}'`));
  ok("PF-118 breaker R2-1 fail: the run time exists on every Toronto day, the spring-forward days of 2026-2028 included (02:17 would skip 3)", skipped(hhmm) === 0 && skipped("02:17") === 3, { at: hhmm, missing: skipped(hhmm), at0217: skipped("02:17") });
  const reg: string[] = [];
  await nightly.register({ handle: async (q: string) => { reg.push(`handle ${q}`); }, recurring: async (q: string, cron: string, zone: string) => { reg.push(`recurring ${q} ${cron} ${zone}`); } } as never);
  ok("PF-118 SA-9-21 (review nit): the job is registered on PF-14's runner, nightly at the constant, in the business time zone (America/Toronto)", reg.join("|") === `handle platform.analytics.nightly|recurring platform.analytics.nightly ${NIGHTLY_CRON} America/Toronto`, reg);

  // The status line, after a good night.
  const integrations = new Integrations({ db: owner as never, checks: [businessNumbersCheck(() => nightly.lastRun(), () => new Date(now))], now: () => new Date(now) });
  const line = async () => { await integrations.runAll(); return (await integrations.list()).items[0] as { label: string; state: string; stateWords: string; lastError: { words: string } | null; whatToDo: string | null }; };
  const good1 = await line();
  ok("PF-118 SA-9-13 pass: the status page's \"Nightly Business numbers\" line reads Working after a good night", good1.label === "Nightly Business numbers" && good1.state === "WORKING", good1);

  // ------------------------------------------------------------------------------------------------ night 2: fails three times
  now = NIGHT1 + DAY;
  failTries = 3; failWords = "count failed: connect to postgres://admin" + ":" + "secretpass@db.internal/x for ops.person@pf118.example";
  const r2 = await nightly.run();
  const runRow = sql(`select attempts || '|' || ok || '|' || coalesce(error, '-') || '|' || (finished_at is not null) from plat_system_analytics_run order by started_at desc limit 1`);
  ok("PF-118 SA-9-21 fail: a failing run is tried three times (retried twice); after the third failure no row is written",
    r2.ok === false && r2.attempts === 3 && sql(`select count(*) from plat_system_analytics_snapshot where day = '2026-12-20'`) === "0" && failTries === 0, { r2, failTries });
  ok("PF-118 BR-13: the run table holds the failure with its time and redacted words (no password, no email)", /^3\|false\|count failed/.test(runRow) && !/secretpass|ops\.person@/.test(runRow) && /\|true$/.test(runRow), runRow);
  const latest2 = await nightly.latest();
  ok("PF-118 BR-13 pass: the page still shows the last good night's numbers with that night's \"numbers as of\" time", latest2?.day === "2026-12-19" && latest2.asOf === new Date(CUT1).toISOString() && latest2.numbers.find((x) => x.metric === "firms.active")?.value === 4, latest2);
  const bad = await line();
  ok("PF-118 SA-9-13 fail: the status line reads Not working with that error and the what-to-do line",
    bad.state === "NOT_WORKING" && /count failed/.test(bad.lastError?.words ?? "") && !/secretpass|ops\.person@/.test(JSON.stringify(bad)) && bad.whatToDo === STATUS_WHEN_BROKEN, bad);

  // ------------------------------------------------------------------------------------------------ night 3: two failures, then good; the marker cleared
  sql(`delete from platform_firm_demo where firm_id = '${D}'`);
  now = NIGHT1 + 2 * DAY; failTries = 2; failWords = "a passing fault";
  const r3 = await nightly.run();
  const n3 = night("2026-12-21");
  ok("PF-118 SA-9-21 pass: two failed tries then a good one writes the night's rows (attempts 3)", r3.written && r3.attempts === 3, r3);
  ok("PF-118 SA-9-23 pass: after the marker is cleared the firm counts on the next run (its staff's sign-in too; the 29-day sign-in is now 31 days old)", n3["firms.active"] === 5 && n3["firms.new"] === 2 && n3["users.monthly_active"] === 1 && n3["usage.case_search"] === 3 && n3["trials.ended"] === 3 && n3["trials.converted"] === 2, n3);
  const good3 = await line();
  ok("PF-118 SA-9-13 pass: after the next good night the line reads Working", good3.state === "WORKING" && good3.whatToDo === null, good3);
  ok("PF-118 SA-9-8: Usage is the firms per feature in the last 30 days, ranked (most first)",
    JSON.stringify((await nightly.latest())!.numbers.filter((x) => x.metric.startsWith("usage.")).sort((a, b) => b.value - a.value)) === JSON.stringify([{ metric: "usage.case_search", value: 3 }, { metric: "usage.web_forms", value: 1 }]));
  // Review I1: a cancellation late on 31 Dec is in the 31 Dec row (the 1 Jan run counts the whole of 31 Dec).
  const Z = firm("z-cancelled-31-dec", "ACTIVE"); sub(Z, "ENDED", "2026-05-01T10:00:00Z", { updated: "2026-12-31T22:00:00Z" }); ended(Z, "2026-12-31T22:00:00Z");
  now = Date.parse("2027-01-01T08:17:00Z");
  const both = await Promise.all([nightly.run(), nightly.run()]);
  ok("PF-118 breaker B5 fail: two runs at once both end ok and the day's rows are written once", both.every((r) => r.ok) && both.filter((r) => r.written).length === 1
    && Number(sql(`select count(*) from plat_system_analytics_snapshot where day = '2026-12-31'`)) === Number(sql(`select count(*) from plat_system_analytics_snapshot where day = '2026-12-19'`)), both);
  const dec31 = night("2026-12-31");
  ok("PF-118 review I1 pass: the 1 Jan run writes the 31 Dec row, holding a cancellation at 22:00 on 31 Dec (December's last row covers the whole month)", dec31["firms.cancelled"] === 2, dec31);
  // 31 days later the usage is out of the window.
  now = NIGHT1 + 33 * DAY; await nightly.run();
  const lastAt = Number(sql(`select extract(epoch from max(started_at)) * 1000 from plat_system_analytics_run where finished_at is not null`));
  now = lastAt + 27 * 3600_000;
  const stopped = await line();
  ok("PF-118 breaker B8 fail: with no finished night for 27 hours the line reads Not working (the job has stopped)", stopped.state === "NOT_WORKING" && /has stopped/.test(stopped.lastError?.words ?? ""), stopped);
  now = NIGHT1 + 33 * DAY;
  ok("PF-118 SA-9-8 fail: a use older than 30 days is not counted", night(new Date(now).toISOString().slice(0, 10))["usage.case_search"] === undefined);
  // Breaker round 2 R2-3: the 30 days are Toronto days. The 4 Nov row (cut-off 5 Nov 00:00 EST) reaches back to 6 Oct
  // 00:00 EDT (04:00Z), an hour more than 720 hours: a sign-in at 00:30 on 6 Oct counts, one at 23:30 on 5 Oct does not.
  staff(A, "r2-3-in", "2026-10-06T04:30:00Z"); staff(A, "r2-3-out", "2026-10-06T03:30:00Z");
  // Copilot r4812122881: an automatic message counts once it is sent (msg_outbox.sent_at in the month), not when its step
  // queued it: one sent, one still queued and one failed, each from a SUCCESS step, count 1.
  const autoMsg = (state: string, sentAt: string | null, n: number) => sql(`begin; select set_config('app.firm_id', '${A}', true);
    insert into msg_firm (firm_id) values ('${A}') on conflict do nothing;
    insert into auto_recipe (id, firm_id, module, key, "on", updated_by) values ('00000000-0000-4000-8000-00000000a1${n}0', '${A}', 'sample', 'pf118.recipe${n}', true, 'seed:pf118');
    insert into auto_run (id, firm_id, recipe_id, subject_kind, subject_id, channel, address, enrolled_by) values ('00000000-0000-4000-8000-00000000a1${n}1', '${A}', '00000000-0000-4000-8000-00000000a1${n}0', 'FO_PERSON', gen_random_uuid(), 'EMAIL', 'auto${n}@pf118.example', 'seed:pf118');
    insert into msg_outbox (id, firm_id, channel, address, rendered_hash, class, state, created_at, updated_at, sent_at) values ('00000000-0000-4000-8000-00000000a1${n}2', '${A}', 'EMAIL', 'auto${n}@pf118.example', repeat('a', 64), 'TRANSACTIONAL', '${state}', '2026-11-03T15:00:00Z', now(), ${sentAt ? `'${sentAt}'` : "null"});
    insert into auto_step_run (id, firm_id, run_id, position, due_at, state, outbox_id, done_at) values (gen_random_uuid(), '${A}', '00000000-0000-4000-8000-00000000a1${n}1', 1, '2026-11-03T15:00:00Z', 'SUCCESS', '00000000-0000-4000-8000-00000000a1${n}2', '2026-11-03T15:00:00Z'); commit`);
  autoMsg("SENT", "2026-11-03T15:01:00Z", 1); autoMsg("QUEUED", null, 2); autoMsg("FAILED", null, 3);
  now = Date.parse("2026-11-05T08:17:00Z"); await nightly.run();
  ok("PF-118 Copilot r4812122881 fail: automatic messages sent counts only messages sent (a queued or failed one from a SUCCESS step is not)", night("2026-11-04")["module.automatic_messages_sent"] === 1, night("2026-11-04"));
  ok("PF-118 breaker R2-3 fail: monthly active users counts 30 Toronto days across the clock change (00:30 on day 30 in, 23:30 the evening before out)", night("2026-11-04")["users.monthly_active"] === 1, night("2026-11-04"));

  // ------------------------------------------------------------------------------------------------ columns, money, walls
  const cols = sql(`select string_agg(column_name, ',' order by ordinal_position) from information_schema.columns where table_name = 'plat_system_analytics_snapshot'`);
  ok("PF-118 SA-9-21 pass: the snapshot table has no personal-data column (its columns: day, metric, value, as_of)", cols === "day,metric,value,as_of", cols);
  ok("PF-118 SA-9-21 fail: a column naming a person is refused by the list (the list is exact)", !cols.split(",").some((c) => /email|name|person|staff|user_id|phone/.test(c)));
  const metrics = sql(`select string_agg(distinct metric, ',') from plat_system_analytics_snapshot`);
  ok("PF-118 SA-9-25 pass: no number is a money amount (no MRR, ARR, ARPU, revenue, overdue amount, price)", !/mrr|arr|arpu|revenue|overdue|amount|price|cents|money/i.test(metrics + cols), metrics);
  ok("PF-118 SA-9-25 fail: a money metric is refused by the database", refused(`insert into plat_system_analytics_snapshot (day, metric, value, as_of) values ('2026-01-01', 'firms.mrr', 1, now())`, /check constraint/));
  ok("PF-118 SA-9-21 fail: a snapshot row is never changed by the app's roles", refused(`begin; set local role xr_app; update plat_system_analytics_snapshot set value = 9; commit`, /permission denied/));
  ok("PF-118 breaker B9 fail: a session for no firm cannot forge a snapshot row or a good run (only the job's bypass use writes)",
    refused(`begin; set local role xr_app; insert into plat_system_analytics_snapshot values ('2099-01-01', 'firms.active', 12345, now()); commit`, /permission denied/)
    && refused(`begin; set local role xr_app; update plat_system_analytics_run set ok = true, error = null; commit`, /permission denied/));
  const asFirm = sql(`begin; set local role xr_app; select set_config('app.firm_id', '${A}', true); select (select count(*) from plat_system_analytics_snapshot) || ':' || (select count(*) from platform_feature_usage where firm_id <> '${A}') || ':' || (select count(*) from platform_feature_usage); commit`).split("\n").filter((x) => x.includes(":")).pop();
  ok("PF-12 walls: a firm's session reads no snapshot row and only its own usage events", asFirm === "0:0:2", asFirm);
  ok("PF-12 walls fail: a firm's session cannot write another firm's usage event", refused(`begin; set local role xr_app; select set_config('app.firm_id', '${A}', true); insert into platform_feature_usage values ('${T}', 'x_feature', '2026-12-01'); commit`, /row-level security|firm/i));

  // ------------------------------------------------------------------------------------------------ rollback, apply again
  sql(`create table if not exists "_prisma_migrations" ("migration_name" text); insert into "_prisma_migrations" values ('${THIS}')`);
  let held = false; try { psqlFile(join(MIG, THIS, "rollback.sql")); } catch (e) { held = /violates RESTRICT/.test(String((e as { stderr?: unknown }).stderr ?? e)); }
  ok("PF-118 rollback fail: refused in one piece while a firm is on the Internal plan (nothing dropped)", held && sql(`select to_regclass('plat_system_analytics_snapshot') is not null`) === "t");
  sql(`begin; select set_config('app.firm_id', '${D}', true); update platform_subscription set plan_id = '${P.team}' where firm_id = '${D}'; commit`);
  psqlFile(join(MIG, THIS, "rollback.sql"));
  const gone = sql(`select (to_regclass('plat_system_analytics_snapshot') is null) || ':' || (select count(*) from platform_plan where code = 'internal') || ':' || (select count(*) from "_prisma_migrations")`);
  psqlFile(join(MIG, THIS, "migration.sql"));
  const back = sql(`select (to_regclass('plat_system_analytics_snapshot') is not null) || ':' || (select count(*) from platform_plan where code = 'internal')`);
  ok("PF-118 migration: rollback removes the tables and the Internal plan; the migration applies again", gone === "true:0:0" && back === "true:1", { gone, back });
} finally {
  await db.$disconnect(); await owner.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
