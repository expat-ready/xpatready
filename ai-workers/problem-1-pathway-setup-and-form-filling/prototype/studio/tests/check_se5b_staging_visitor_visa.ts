// SE-5b (R1.80; brief night/briefs/2026-12-19-1.md): the staging reset's step e loads the Visitor visa program (vv.single)
// with releases 1 and 2, made by the configured checkpoint's own program steps, as staging's three Sample content staff.
// A copy that behaves like staging: PLATFORM_ENVIRONMENT=test, every setting made by this run, our staff's and the firms'
// sign-in on Cognito (a test key set, cacheJwks: never the network), a scratch database migrated with every migration,
// the Sample firms seeded as staging has them (seedSampleFirms) and the three content staff linked to their pool users
// as staging's job links them (tools/staging-content-staff.ts linkContentStaff). The whole service runs in this process
// (main.ts appContext, as the task runs it) and answers on 127.0.0.1 for the firm's calls. One pass and one fail per rule:
//   1. before step e, a Sample firm staff member's GET /api/runtime/openable lists no startable Visitor visa (the line
//      that fails without the step); the dry run's read says "not here";
//   2. step e (tools/staging-reset.ts loadProgram) with the three sessions: Visitor visa with 2 releases (1 superseded,
//      2 released), made by the three content staff (their ourstaff ids on the releases, never user-A/B/C), and
//      openable then lists "Visitor visa" with startable: true;
//   3. a second run changes nothing (says "already here", the release, combination, form and audit counts unchanged);
//      the dry run's read says "here with 2 releases";
//   4. the sessions are checked as the Studio door checks them: the approver's session given as the author's is refused,
//      a token of another pool is refused, a missing session never falls back to a simulated person; nothing is written;
//   5. program content only: no case, client or firm person is added by the step; the five provincial streams' own check
//      and the refusal test are their own suites (tests/qa/check_qa908_demo_streams.ts, tests/check_staging_reset_refusals.ts);
//   6. (review I2) staging's content as it stands first: the six (the Structure the streams load under) and the five
//      provincial streams loaded by step d's own loader (loadStream, the content staff's sessions); the Visitor visa is
//      then the six's untouched draft and step e carries on from it; the streams' releases and forms are unchanged after
//      step e and no program, sub-category or combination is made twice;
//   7. (review I1) undecided work of someone else in the workspace (a library change waiting for approval) makes step e
//      refuse before any write, in words; it runs once that work is decided;
//   8. (review I3, Done when 2) on this copy the Sample firm's signed-in Owner opens a Visitor visa case for a family
//      through the screens' own calls (the client's offer, open-case, add spouse and child) and the case then has its
//      forms (IMM 5257 among them) and its questions per person (the Agent view's questionnaire).
//   9. (Lead 21 on #7865) a run that stops halfway is finished by the next run (a middle step fails once, then release
//      2's step fails once after release 1; the third run ends with two releases); someone else's submission refuses it.
// SE5B_FROM_NOTHING=1 skips 6 (the step from an empty workspace: the six's Visitor visa only, loadSix's `only`).
// Mutation (named in the PR): stagingReset without step e (or loadProgram returning early) → line 2's openable line fails.
// No AWS, no network beyond 127.0.0.1, no model call (saved AI answers replay), US$0.
//   tsx --tsconfig api/tsconfig.json tests/check_se5b_staging_visitor_visa.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { createSign, generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, "..");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_se5b_scratch_${process.pid}`;
const URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
execFileSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "deploy"], { cwd: STUDIO, env: { ...process.env, DATABASE_URL: URL }, stdio: ["ignore", "ignore", "pipe"] });
// working files under the studio's own var/ (a saved answer in parts is assembled under the workspace's files there)
mkdirSync(join(STUDIO, "var"), { recursive: true });
const VAR = mkdtempSync(join(STUDIO, "var", "se5b-scratch-"));

// staging's settings shape (the test environment), every value made by this run, before any app module loads
const rand = (k: number) => randomBytes(k).toString("hex").slice(0, k);
const FIRM_POOL = `ca-central-1_${rand(9)}`, FIRM_CLIENT = rand(26), STAFF_POOL = `ca-central-1_${rand(9)}`, STAFF_CLIENT = rand(26);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k) || k === "STUDIO_WORKSPACE_KEY") delete process.env[k];
Object.assign(process.env, {
  PLATFORM_ENVIRONMENT: "test", PLATFORM_IDENTITY: "cognito", PLATFORM_COGNITO_USER_POOL_ID: FIRM_POOL, PLATFORM_COGNITO_CLIENT_ID: FIRM_CLIENT,
  PLATFORM_SYSTEM_IDENTITY: "cognito", PLATFORM_SYSTEM_COGNITO_USER_POOL_ID: STAFF_POOL, PLATFORM_SYSTEM_COGNITO_CLIENT_ID: STAFF_CLIENT,
  PLATFORM_STRIPE_SECRET_KEY: ["sk", "test", rand(32)].join("_"), PLATFORM_STRIPE_WEBHOOK_SECRET: ["whsec", rand(32)].join("_"),
  PLATFORM_SES_REGION: "ca-central-1", PLATFORM_SES_SENDER: "no-reply@sample.example", PLATFORM_BOLDSIGN_API_KEY: rand(40),
  PLATFORM_ZOOM_CLIENT_ID: rand(22), PLATFORM_ZOOM_CLIENT_SECRET: rand(32), PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN: rand(22),
  PLATFORM_SECRET_BOX_KEYS: `1:${randomBytes(32).toString("base64")}`, PLATFORM_SECRET_BOX_KEY_VERSION: "1", PLATFORM_FILES: "local",
  DATABASE_URL: URL, STUDIO_VAR: VAR, AI_LIVE: "off", STUDIO_PUBLIC_URL: "https://studio.example.test",
});

// test key sets for both pools (never the network)
const KID = "se5b-kid", firmKeys = generateKeyPairSync("rsa", { modulusLength: 2048 }), staffKeys = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwks = (k: typeof firmKeys) => ({ keys: [{ ...(k.publicKey.export({ format: "jwk" }) as Record<string, string>), kid: KID, alg: "RS256", use: "sig" }] });
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = (k: typeof firmKeys, pool: string, client: string, sub: string) => {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: "RS256", kid: KID, typ: "JWT" })}.${b64({ sub, iss: `https://cognito-idp.ca-central-1.amazonaws.com/${pool}`, client_id: client, token_use: "access", scope: "aws.cognito.signin.user.admin", auth_time: now - 30, iat: now - 30, exp: now + 3600, jti: randomUUID(), origin_jti: randomUUID(), username: sub })}`;
  return `${body}.${createSign("RSA-SHA256").update(body).sign(k.privateKey).toString("base64url")}`;
};

const { Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { platformConfig } = await import("../api/src/platform/config/settings.ts");
const { linkContentStaff, CONTENT_STAFF } = await import("../tools/staging-content-staff.ts");
const reset = await import("../tools/staging-reset.ts");
process.env.STUDIO_APP_CONTEXT = "1";
const { appContext } = await import("../api/src/main.ts");
const { SYSTEM_IDENTITY_PORT } = await import("../api/src/platform/system-identity/service.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { SystemIdentity } = await import("../api/src/platform/system-identity/service.ts");
const { contentActorOf } = await import("../api/src/platform/system-identity/content-staff.ts");
const { checkedInventoryProblem, readerInstalled } = await import("../api/src/sources.ts");
const { Ai } = await import("../api/src/ai.ts");
const { inventoryOf } = await import("../api/src/demo-read-ahead.ts");
const { PY, ROOT } = await import("../api/src/core.ts");
const { Demo } = await import("../api/src/demo.ts");
const { loadStream, streamFiles } = await import("../tools/provincial-streams-load.ts");
const FROM_NOTHING = process.env.SE5B_FROM_NOTHING === "1";
/** SE5B_SIX_NO_READER=1 (Lead 21 on #7865): the six loaded where no reader is installed, then lines S (a) to (c) only. */
const SIX_NO_READER = process.env.SE5B_SIX_NO_READER === "1";
/** The check ends early on purpose (from nothing with no form reader: step e refuses, nothing more to load). */
class EndHere extends Error {}

const db = new Db();
let app: Awaited<ReturnType<typeof appContext>> | null = null;
try {
  // staging's Sample firms and its three content staff, linked to their pool users (as staging's jobs make them)
  await seedSampleFirms(db);
  await reset.realSteps(db, URL, "no sessions (setup)").frontOffice();   // staging's step b: the Sample firms' front office
  const subs = Object.fromEntries(CONTENT_STAFF.map((p) => [p.email, randomUUID()]));
  const linked = await linkContentStaff(db as never, platformConfig(), { expectPool: STAFF_POOL, staff: CONTENT_STAFF.map((p) => ({ email: p.email, sub: subs[p.email] })), dryRun: false });
  ok("setup: the three Sample content staff linked to their pool users (as staging's job does)", linked.code === 0, linked.lines);
  const sessions = { author: token(staffKeys, STAFF_POOL, STAFF_CLIENT, subs[reset.CONTENT_EMAIL_OF.author]), reviewer: token(staffKeys, STAFF_POOL, STAFF_CLIENT, subs[reset.CONTENT_EMAIL_OF.reviewer]), approver: token(staffKeys, STAFF_POOL, STAFF_CLIENT, subs[reset.CONTENT_EMAIL_OF.approver]) };
  // a Sample firm staff member who opens cases (sample-firm's Owner), signed in on the firms' pool
  const owner = sql(`select s.id from platform_staff s join platform_firm f on f.id = s.firm_id join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where f.key = 'sample-firm' and g.role = 'OWNER' order by s.created_at limit 1`);
  const ownerSub = randomUUID();
  sql(`update platform_staff set identity_subject = '${ownerSub}' where id = '${owner}'`);   // test setup: their pool user (the step itself writes no SQL)

  app = await appContext();
  (app.get(SYSTEM_IDENTITY_PORT, { strict: false }) as { cacheJwks: (j: unknown) => void }).cacheJwks(jwks(staffKeys));
  (app.get(IDENTITY_PORT, { strict: false }) as { cacheJwks: (j: unknown) => void }).cacheJwks(jwks(firmKeys));
  await app.listen(0, "127.0.0.1");
  const port = (app.getHttpServer().address() as { port: number }).port;
  const firmToken = token(firmKeys, FIRM_POOL, FIRM_CLIENT, ownerSub);
  await app.get(PlatformIdentity, { strict: false }).signedInAtDoor(firmToken);   // R1.5 PF-4bp-lim: the sign-in door recorded it
  const openable = async () => { const r = await fetch(`http://127.0.0.1:${port}/api/runtime/openable`, { headers: { "x-staff-session": firmToken, connection: "close" } }); return { status: r.status, body: await r.json().catch(() => null) as { combination: string; startable: boolean; version: number }[] | null }; };
  const vvStartable = (o: Awaited<ReturnType<typeof openable>>) => o.status === 200 && (o.body ?? []).some((x) => x.combination === "Visitor visa" && x.startable === true);
  const steps = reset.realSteps(db, URL, sessions);
  const counts = () => sql(`select (select count(*) from config_release) || '/' || (select count(*) from combination) || '/' || (select count(*) from combination_form) || '/' || (select count(*) from program_def) || '/' || (select count(*) from audit_event)`);
  const people = () => sql(`select (select count(*) from runtime_case) || '/' || (select count(*) from case_client) || '/' || (select count(*) from party) || '/' || (select count(*) from platform_staff) || '/' || (select count(*) from platform_firm)`);

  // 6. staging's content as it stands (test setup through the app's own services and step d's own loader, as staging got it)
  const streamKeys = streamFiles().map((f) => `'${f.file.combination_key}'`).join(",");
  const streamsPrint = () => sql(`select coalesce(md5(string_agg(c.combination_key || ':' || r.version || ':' || r.status || ':' || r.id, '|' order by c.combination_key, r.version)), '-') || '/' || (select count(*) from combination_form cf join combination c2 on c2.id = cf.combination_id where c2.combination_key in (${streamKeys})) from config_release r join combination c on c.id = r.combination_id where c.combination_key in (${streamKeys})`);
  // SE5B_SETUP_TOOLS (the image-tree run, Lead 21's ask 3): staging's image installs no Python (studio/Dockerfile), so the
  // tree's own .tools is absent; the content staging already holds was made elsewhere, so only this setup borrows the
  // named .tools (a link), which is removed before step e runs.
  const setupTools = process.env.SE5B_SETUP_TOOLS, toolsLink = join(STUDIO, "..", "..", "..", "..", ".tools");
  if (setupTools) symlinkSync(setupTools, toolsLink);
  if (!FROM_NOTHING) {
    const authorActor = contentActorOf(await app.get(SystemIdentity, { strict: false }).authenticate(sessions.author));
    // SIX_NO_READER (Lead 21 on #7865): the six loaded where no reader is installed, as staging most likely got them: the
    // load stops at its first program and leaves the Structure and the six's drafts without their forms
    const sixSaid = await app.get(Demo, { strict: false }).resetToSix(authorActor, "RESET").then(() => "loaded", (e: Error) => e.message);
    const call = reset.sessionCall(port, sessions), streamLines: string[] = [];
    for (const { name, file } of streamFiles()) { const r = await loadStream(call, sql, file); streamLines.push(r.problems.length ? `FAIL ${name}: ${r.problems.join("; ")}` : `${name}: released`); }
    ok(SIX_NO_READER ? "S. setup: the six loaded with no reader (stops at its first program, as staging most likely got them), then the five streams" : "6. setup: the six and the five provincial streams loaded as step d loads them (staging's content as it stands)",
      streamLines.every((l) => !l.startsWith("FAIL")) && (SIX_NO_READER ? /the six did not fully load/.test(sixSaid) : sixSaid === "loaded"), { sixSaid: sixSaid.slice(0, 300), streamLines });
  }
  if (setupTools) { unlinkSync(toolsLink); ok("image tree: no .tools (no Python) while step e runs, as in the staging image", !existsSync(toolsLink)); }
  if (setupTools && process.env.SE5B_STEP_TOOLS) symlinkSync(process.env.SE5B_STEP_TOOLS, toolsLink);   // a survey: a logging stand-in names each Python call step e makes
  const streams0 = streamsPrint();
  const TWICE_LABELS = `select coalesce(string_agg(coalesce(parent_node_key, '-') || ' › ' || label, '; ' order by parent_node_key, label), '') from (select parent_node_key, label from program_def group by workspace_id, parent_node_key, label having count(*) > 1) x`;
  const labels0 = sql(TWICE_LABELS);
  const othersBefore = sql(`select count(*) from proposal_item p join drafting_job j on j.id = p.run_id join source_attachment a on a.id = j.attachment_id join combination c on c.id = a.combination_id where c.combination_key <> 'vv.single' and p.status = 'waiting'`);

  // S. the six loaded with no reader (Lead 21 on #7865): (a) no reader: refused before any write, the dry run says one
  // thing; (b) a reader present for step e: the draft takes in its listed files, then releases 1 and 2, startable, the
  // streams and the other five combinations unchanged; (c) a second run changes nothing
  if (SIX_NO_READER) {
    const vvLines = (l: string[]) => l.filter((x) => x.startsWith("Visitor visa program:"));
    const others = () => sql(`select md5(coalesce(string_agg(c.combination_key || ':' || (select count(*) from config_release r where r.combination_id = c.id) || ':' || (select count(*) from combination_form f where f.combination_id = c.id) || ':' || (select count(*) from source_attachment a where a.combination_id = c.id) || ':' || (select count(*) from proposal_item p where p.combination_id = c.id), '|' order by c.combination_key), '')) from combination c where c.combination_key <> 'vv.single' and c.combination_key not in (${streamKeys})`);
    const vvForms0 = sql(`select count(*) from combination_form f join combination c on c.id = f.combination_id where c.combination_key = 'vv.single'`);
    const ca = counts(), dryA = await steps.survey();
    const saidA = await reset.loadProgram(app, sessions).then((x) => `ran: ${x.join(" | ")}`, (e: Error) => e.message);
    ok("S. (a) no reader, the Visitor visa's draft without its forms: refused before any write, in words; the dry run says one thing (one Visitor visa line, the refusal)",
      !readerInstalled() && vvForms0 === "0" && /no form reader is installed here.*the Visitor visa's draft lacks \d+ of its listed files.*Nothing was changed/.test(saidA) && counts() === ca
      && vvLines(dryA).length === 1 && /^Visitor visa program: a real run refuses it before any write: no form reader is installed here and the Visitor visa's draft lacks/.test(vvLines(dryA)[0]), { saidA, dryA: vvLines(dryA), vvForms0 });
    const readerTools = process.env.SE5B_READER_TOOLS;
    if (!readerTools) { ok("S. (b) needs SE5B_READER_TOOLS (a reader for step e)", false); throw new EndHere(); }
    symlinkSync(readerTools, toolsLink);
    // review r3 I1: a lacking file the intake does not attach (here: a held copy of IMM 5257 waiting for a person, the
    // intake's own rule) stops step e in words before the finder and field-map replays; once it is gone, a plain retry
    // finishes the draft (below)
    const sha5257 = (JSON.parse(readFileSync(join(STUDIO, "..", "..", "official-sources", "ircc", "manifest.json"), "utf8")).items as { file: string; sha256: string }[]).find((i) => i.file === "imm5257e.pdf")!.sha256;
    const held = sql(`insert into intake_item (id, workspace_id, file_name, stored_path, sha256, bytes, kind, outcome, status, reason, created_by) select gen_random_uuid(), id, 'imm5257e.pdf', 'var/test-held', '${sha5257}', 1, 'form', 'held', 'HELD', 'test setup: held for a person', 'user-A' from workspace where key = 'demo' returning id`);
    const batches0 = sql(`select count(*) from ai_batch where idempotency_key like '%draft-taken-in%'`);
    const saidH = await reset.loadProgram(app, sessions).then((x) => `ran: ${x.join(" | ")}`, (e: Error) => e.message);
    const batchesH = sql(`select count(*) from ai_batch where idempotency_key like '%draft-taken-in%'`), relH = sql(`select count(*) from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single'`);
    sql(`delete from intake_item where id = '${held}'`);   // test setup: the person decided it
    ok("S. (b) a lacking file the intake does not attach stops step e in words before the finder and field-map replays (no run key used, no release)", /could not be attached \(imm5257e\.pdf: Already waiting for a person.*No later step ran/.test(saidH) && batchesH === batches0 && relH === "0", { saidH: saidH.slice(0, 400), batches0, batchesH, relH });
    // break r3-M1: a set-up again that stops between its take-in and its field-map replay (here the replay's launch throws
    // once, as a stopped task would) leaves every file attached; with no reader the next run refuses it before any write
    // ("stopped before it finished"), and with a reader the retry sets it up again and finishes (below)
    const ai = app.get(Ai, { strict: false }) as { launch: (...a: unknown[]) => Promise<unknown> };
    const launch = ai.launch.bind(ai);
    ai.launch = async () => { ai.launch = launch; throw new Error("stopped on purpose before the field-map replay (test)"); };
    const saidM = await reset.loadProgram(app, sessions).then((x) => `ran: ${x.join(" | ")}`, (e: Error) => e.message);
    ai.launch = launch;
    const lackM = sql(`select count(*) from source_attachment a join combination c on c.id = a.combination_id where c.combination_key = 'vv.single'`);
    unlinkSync(toolsLink);
    const cm = counts(), dryM = (await steps.survey()).filter((l) => l.startsWith("Visitor visa program:"));
    const saidM2 = await reset.loadProgram(app, sessions).then(() => "ran", (e: Error) => e.message);
    ok("S. (b) a set-up stopped between its take-in and its replays: with no reader, the next run refuses it before any write; the dry run says so, once", /stopped on purpose before the field-map replay/.test(saidM) && /no form reader is installed here.*draft was being set up again and stopped before it finished.*Nothing was changed/.test(saidM2) && counts() === cm && dryM.length === 1 && /a real run refuses it before any write: .*stopped before it finished/.test(dryM[0]), { saidM: saidM.slice(0, 300), lackM, saidM2, dryM });
    symlinkSync(readerTools, toolsLink);
    const dryR = (await steps.survey()).filter((l) => l.startsWith("Visitor visa program:"));
    ok("S. (b) with the reader back, the dry run says a real run sets the draft up again (once)", dryR.length === 1 && /a real run sets its draft up again \(its last set-up stopped before it finished\)/.test(dryR[0]), dryR);
    const dryB = await steps.survey(), others0 = others(), streamsB = streamsPrint(), people0 = people();
    const saidB = await reset.loadProgram(app, sessions).then((x) => x.join(" | "), (e: Error) => `refused: ${e.message}`);
    const relB = sql(`select coalesce(string_agg(r.version || '#' || r.status, ';' order by r.version), '') from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single'`);
    const formsB = sql(`select count(*) from combination_form f join combination c on c.id = f.combination_id where c.combination_key = 'vv.single'`);
    ok("S. (b) a reader present for step e: the dry run says it takes in the draft's listed files first; step e takes them in, then releases 1 and 2",
      readerInstalled() && vvLines(dryB).length === 1 && /a real run (takes in the \d+ listed files its draft lacks|sets its draft up again)/.test(vvLines(dryB)[0]) && /^Visitor visa program: Visitor visa released \(releases 1 and 2/.test(saidB) && /^1#SUPERSEDED;2#RELEASED$/.test(relB) && Number(formsB) >= 3, { dryB: vvLines(dryB), saidB: saidB.slice(0, 600), relB, formsB });
    const openB = await openable();
    ok("S. (b) the firm's openable lists \"Visitor visa\" with startable: true", vvStartable(openB), openB);
    ok("S. (b) the five streams and the other five combinations unchanged; no case, client, party, firm staff or firm added", streamsPrint() === streamsB && others() === others0 && people() === people0, { streams: [streamsB, streamsPrint()], others: [others0, others()] });
    const cc = counts();
    const saidC = await reset.loadProgram(app, sessions);
    ok("S. (c) a second run changes nothing", /already here with 2 releases; nothing changed/.test(saidC[0] ?? "") && counts() === cc, { saidC, cc, now: counts() });
    unlinkSync(toolsLink);
    throw new EndHere();
  }

  // 1. before the step
  const before = await openable();
  ok("1. fail without the step: the firm's openable lists no startable Visitor visa (staging today: assessment only or nothing)", before.status === 200 && !vvStartable(before), before);
  const dry0 = await steps.survey();
  // with no reader installed and nothing here, the dry run says one thing: that a real run refuses it (Lead 21 on #7865)
  const noReaderNothing = FROM_NOTHING && !readerInstalled();
  ok(`1. the dry run's read says the Visitor visa is ${noReaderNothing ? "not here and a real run refuses it (no reader), once" : FROM_NOTHING ? "not here" : "here as the six's draft"}`,
    noReaderNothing ? dry0.filter((l) => l.startsWith("Visitor visa program:")).length === 1 && dry0.some((l) => /^Visitor visa program: a real run refuses it before any write: no form reader is installed here and the Visitor visa is not here yet/.test(l))
      : dry0.some((l) => FROM_NOTHING ? /^Visitor visa program: not here/.test(l) : /^Visitor visa program: Visitor visa here as a draft with no release and no submission/.test(l)), dry0);

  // Fresh review I1 (#7865): from nothing with no form reader installed, step e refuses before any write (loading the program
  // from nothing reads its official forms) and the dry run says so; the rest of the check needs the program loaded
  if (FROM_NOTHING && !readerInstalled()) {
    const cn = counts(), pn = sql(`select count(*) || '/' || (select count(*) from source_attachment) from program_def`);
    const said = await reset.loadProgram(app, sessions).then(() => "ran", (e: Error) => e.message);
    const dryN = await steps.survey();
    ok("R. from nothing with no form reader: refused in words before any write; the dry run says a real run refuses it", /no form reader is installed here \(the staging image has no Python\) and the Visitor visa is not here yet.*Nothing was changed/.test(said) && counts() === cn && sql(`select count(*) || '/' || (select count(*) from source_attachment) from program_def`) === pn && dryN.some((l) => /^Visitor visa program: a real run refuses it before any write: no form reader is installed here and the Visitor visa is not here yet/.test(l)), { said, dryN });
    throw new EndHere();
  }

  // break r4-M1 (#7865): a load from nothing that stops between its take-in and its field-map replay (the replay's launch
  // throws once, as a stopped task would) is marked unfinished, so the dry run says a real run sets its draft up again and
  // the next run (line 9's first, below) does so, never carrying on from a half set-up draft
  if (FROM_NOTHING) {
    const ai = app.get(Ai, { strict: false }) as { launch: (...a: unknown[]) => Promise<unknown> };
    const launch = ai.launch.bind(ai);
    ai.launch = async () => { ai.launch = launch; throw new Error("stopped on purpose before the field-map replay (test)"); };
    const saidN = await reset.loadProgram(app, sessions).then((x) => `ran: ${x.join(" | ")}`, (e: Error) => e.message);
    ai.launch = launch;
    const marksN = sql(`select coalesce(string_agg(action, ',' order by at), '') from audit_event where entity = 'program draft set-up' and entity_key = 'vv.single'`);
    const dryN = (await steps.survey()).filter((l) => l.startsWith("Visitor visa program:"));
    ok("R. from nothing, a load stopped between its take-in and its replays is marked unfinished: the dry run says a real run sets its draft up again (once)", /stopped on purpose before the field-map replay/.test(saidN) && marksN === "started" && dryN.length === 1 && /a real run sets its draft up again \(its last set-up stopped before it finished\)/.test(dryN[0]), { saidN: saidN.slice(0, 300), marksN, dryN });
  }

  // R (Lead 21's ruling on #7865): with no reader installed, step 030 takes the committed reading of irm0002e.pdf only when the
  // official file and that reading have the same SHA-256. (c) a changed checksum: refused in words, nothing written. The
  // committed reading is changed only in the image-tree run, whose tree is a throwaway copy, and put back at once.
  const reader = readerInstalled();
  if (!reader) {
    const inv = inventoryOf("irm0002e.pdf"), kept = readFileSync(inv, "utf8"), changed = JSON.parse(kept);
    changed.summary.sha256 = "0".repeat(64);
    const cr = counts(), ca = sql(`select count(*) from source_attachment`);
    writeFileSync(inv, JSON.stringify(changed));
    const said = await reset.loadProgram(app, sessions).then(() => "ran", (e: Error) => e.message).finally(() => writeFileSync(inv, kept));
    ok("R. (c) no reader and a committed reading for another version of irm0002e.pdf (a changed SHA-256): refused in words, nothing written", /no form reader is installed here \(the staging image has no Python\) and the committed reading of irm0002e\.pdf is for another version of it.*Nothing was changed/.test(said) && counts() === cr && sql(`select count(*) from source_attachment`) === ca && checkedInventoryProblem("irm0002e.pdf") === null, said);
    // break r2-m1, Lead 21: a failed earlier reading of another of its forms is no reason to refuse (no program step reads
    // it again): the dry run, which writes nothing, gives no refusal line for it; irm0002e's own is tested after line 9's stop
    const vvAtt = sql(`select a.id || '#' || a.status from source_attachment a join combination c on c.id = a.combination_id where c.combination_key = 'vv.single' and a.kind = 'Form' and coalesce(a.official_file, '') <> 'irm0002e.pdf' order by a.created_at limit 1`);
    const [attId, attStatus] = vvAtt.split("#");
    const cf = counts();
    sql(`update source_attachment set status = 'READ_FAILED' where id = '${attId}'`);   // test setup: as a person's read on staging leaves it
    const dryF = await steps.survey();
    sql(`update source_attachment set status = '${attStatus}' where id = '${attId}'`);
    ok("R. no reader and a failed earlier reading of another of its forms (not irm0002e): no refusal for it (the dry run says the step carries on)", !!attId && !dryF.some((l) => /a real run refuses it/.test(l)) && dryF.some((l) => /^Visitor visa program: Visitor visa here as a draft/.test(l)), dryF);
    const irmSha = JSON.parse(readFileSync(inventoryOf("irm0002e.pdf"), "utf8")).summary.sha256 as string;
    const edIds = sql(`select string_agg(id::text, ',') from form_edition where sha256 = '${irmSha}'`);
    sql(`update form_edition set sha256 = 'se5b-test-${irmSha.slice(0, 8)}' where sha256 = '${irmSha}'`);   // test setup: a library without it
    const libSaid = await reset.loadProgram(app, sessions).then(() => "ran", (e: Error) => e.message).finally(() => sql(`update form_edition set sha256 = '${irmSha}' where sha256 = 'se5b-test-${irmSha.slice(0, 8)}'`));
    ok("R. no reader and a library that does not hold irm0002e.pdf's file: refused in words before any write", !!edIds && /no form reader is installed here.*the library does not hold irm0002e\.pdf's official file.*Nothing was changed/.test(libSaid) && counts() === cf, libSaid);
  } else {
    // (b) where the reader is installed, it reads irm0002e.pdf and its fields and groups equal the committed reading
    // (read_form.py compares them itself and writes nothing when the reading is there)
    const out = JSON.parse(execFileSync(PY, ["-I", join(STUDIO, "tools", "read_form.py"), "irm0002e.pdf"], { cwd: ROOT, encoding: "utf8", timeout: 120_000 }).trim().split("\n").pop()!);
    ok("R. (b) the real reader reads irm0002e.pdf: its fields and groups equal the committed reading", out.ok === true && out.status === "existing inventory confirmed identical" && out.summary?.sha256 === JSON.parse(readFileSync(inventoryOf("irm0002e.pdf"), "utf8")).summary.sha256, out);
  }

  // 7. someone else's undecided work: step e refuses before any write (review I1)
  const cw = counts(), lc = sql(`insert into library_change (id, workspace_id, kind, key, label, action, status, proposed_by) select gen_random_uuid(), id, 'field', 'se5b.someone_elses_field', 'Someone else''s field (test setup)', 'ADD', 'WAITING', 'ourstaff:00000000-0000-4000-8000-000000000000' from workspace where key = 'demo' returning id`);
  const waits = await reset.loadProgram(app, sessions).then(() => "ran", (e: Error) => e.message);
  ok("7. a library change waiting for someone else's approval: step e refuses in words, nothing written, the change still waiting", /undecided work.*1 library change waiting for approval.*Nothing was changed/.test(waits) && counts() === cw && sql(`select status from library_change where id = '${lc}'`) === "WAITING", waits);
  sql(`delete from library_change where id = '${lc}'`);   // test setup: the person decided it elsewhere

  // 4. sessions checked as the Studio door checks them (before the real run, so nothing is written by a refusal)
  const c0 = counts();
  const swapped = await reset.loadProgram(app, { ...sessions, author: sessions.approver }).then(() => "ran", (e: Error) => e.message);
  ok("4. the approver's session given as the author's is refused (another person's), nothing written", /session is another person's/.test(swapped) && counts() === c0, swapped);
  const refusedLine = sql(`select count(*) from plat_system_audit where outcome = 'REFUSED' and code = 'NOT_THE_SAMPLE_CONTENT_STAFF' and route = 'staging-reset step e (author)'`);
  ok("4. the refusal writes one REFUSED line in our staff's audit, as the Studio door does (SA-7-20)", refusedLine === "1", refusedLine);
  const otherPool = await reset.loadProgram(app, { ...sessions, reviewer: token(firmKeys, FIRM_POOL, FIRM_CLIENT, ownerSub) }).then(() => "ran", (e: Error) => e.message);
  ok("4. a firm pool's token as the reviewer's is refused by the sign-in check, nothing written", /reviewer's session was refused by the sign-in check/.test(otherPool) && counts() === c0, otherPool);
  const none = await reset.realSteps(db, URL, reset.contentSessionsOf(undefined)).program().then(() => "ran", (e: Error) => e.message);
  ok("4. no sessions: step e fails in words, never a simulated person, nothing written", /no content staff sessions were given/.test(none) && counts() === c0, none);

  // 2. step e
  // 9. (Lead 21 on #7865, ask 1) a run that stops halfway is finished by the next run: a middle step (095) fails once,
  //    then release 2's step (130) fails once after release 1 went out; the third run ends with two releases. A
  //    submission by anyone but the three content staff makes it refuse, for a person to look.
  const p0 = people();
  const demoSteps = (app.get(Demo, { strict: false }) as unknown as { steps: { file?: string; run: (c: unknown) => Promise<void> }[] }).steps;
  const failOnce = (file: string) => { const st = demoSteps.find((x) => x.file === file)!, run = st.run; st.run = async () => { st.run = run; throw new Error(`stopped on purpose in ${file} (test)`); }; };
  const vvRel = () => sql(`select coalesce(string_agg(r.version || '#' || r.status, ';' order by r.version), '') from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single'`);
  failOnce("095-questionnaire.ts");
  const stop1 = await reset.loadProgram(app, sessions).then((l) => l.join(" "), (e: Error) => e.message);
  ok("9. a run stopped in a middle step (095) fails in words and leaves no release", /stopped on purpose in 095-questionnaire\.ts/.test(stop1) && vvRel() === "", { stop1, rel: vvRel() });
  if (!reader) {
    // break M2, narrowed (Lead 21): irm0002e's reading failed before (now attached by the stopped run's step 030): with no
    // reader installed, refused in words before any write; the dry run says so (one Visitor visa line)
    const irmAtt = sql(`select a.id || '#' || a.status from source_attachment a join combination c on c.id = a.combination_id where c.combination_key = 'vv.single' and a.official_file = 'irm0002e.pdf' order by a.created_at desc limit 1`);
    const [irmId, irmStatus] = irmAtt.split("#");
    const ci = counts();
    sql(`update source_attachment set status = 'READ_FAILED' where id = '${irmId}'`);   // test setup: as a person's read on staging leaves it
    const irmSaid = await reset.loadProgram(app, sessions).then(() => "ran", (e: Error) => e.message);
    const dryI = (await steps.survey()).filter((l) => l.startsWith("Visitor visa program:"));
    sql(`update source_attachment set status = '${irmStatus}' where id = '${irmId}'`);
    ok("R. no reader and irm0002e's reading failed before: refused in words before any write; the dry run says so, once", !!irmId && /no form reader is installed here.*the reading of irm0002e\.pdf failed before.*Nothing was changed/.test(irmSaid) && counts() === ci && dryI.length === 1 && /a real run refuses it before any write: .*irm0002e\.pdf failed before/.test(dryI[0]), { irmSaid, dryI });
  }
  // review r2 I1: a field-map item on its forms decided by someone else is a person's work: refused before any write
  const item = sql(`select p.id || '|' || p.status || '|' || coalesce(p.decided_by, '') || '|' || coalesce(p.decided_at::text, '') from proposal_item p join drafting_job j on j.id = p.run_id join source_attachment a on a.id = j.attachment_id join combination c on c.id = a.combination_id where c.combination_key = 'vv.single' order by p.id limit 1`);
  const [itemId, itemStatus, itemBy, itemAt] = item.split("|");
  sql(`update proposal_item set status = 'accepted', decided_by = 'ourstaff:00000000-0000-4000-8000-000000000001', decided_at = now() where id = '${itemId}'`);   // test setup: another person decided it
  const cp = counts(), dryP = await steps.survey();
  const personSaid = await reset.loadProgram(app, sessions).then((l) => l.join(" "), (e: Error) => e.message);
  ok("9. a field-map item on its forms decided by someone else: refused in words, nothing written; the dry run says so", !!itemId && /worked on by 1 other person.*Nothing was changed/.test(personSaid) && counts() === cp && dryP.some((l) => /worked on by someone other than the three content staff/.test(l)), { personSaid, dryP });
  sql(`update proposal_item set status = '${itemStatus}', decided_by = ${itemBy ? `'${itemBy}'` : "null"}, decided_at = ${itemAt ? `'${itemAt}'` : "null"} where id = '${itemId}'`);   // test setup: taken back
  failOnce("130-release-two.ts");
  const stop2 = await reset.loadProgram(app, sessions).then((l) => l.join(" "), (e: Error) => e.message);
  ok("9. the next run carries on from that draft; stopped in release 2's step, release 1 is out", /stopped on purpose in 130-release-two\.ts/.test(stop2) && vvRel() === "1#RELEASED", { stop2, rel: vvRel() });
  const cs = counts(), other = sql(`insert into review_submission (id, workspace_id, combination_id, draft_sha256, submitted_by, status, change_summary) select gen_random_uuid(), c.workspace_id, c.id, 'se5b-test', 'ourstaff:00000000-0000-4000-8000-000000000000', 'SUBMITTED', '[]' from combination c where c.combination_key = 'vv.single' returning id`);
  const otherSaid = await reset.loadProgram(app, sessions).then((l) => l.join(" "), (e: Error) => e.message);
  ok("9. a submission by someone else on it: refused in words for a person to look, nothing written", /worked on by 1 other person.*Nothing was changed/.test(otherSaid) && counts() === cs && vvRel() === "1#RELEASED", otherSaid);
  sql(`delete from review_submission where id = '${other}'`);   // test setup: that person's work taken back
  const t0 = Date.now();
  const lines = await reset.loadProgram(app, sessions);
  ok(`2. 9. the third run finishes it: releases 1 and 2, carried on from release 1 (${Math.round((Date.now() - t0) / 1000)} s)`, /^Visitor visa program: Visitor visa released \(releases 1 and 2, carried on from release 1/.test(lines[0] ?? ""), lines);
  ok("6. the five streams' releases and forms are unchanged by step e", streamsPrint() === streams0, { before: streams0, after: streamsPrint() });
  const readJob = sql(`select j.mode || '#' || j.status || '#' || j.message from drafting_job j join source_attachment a on a.id = j.attachment_id join combination c on c.id = a.combination_id where c.combination_key = 'vv.single' and a.official_file = 'irm0002e.pdf' and j.kind = 'read_form' order by j.started_at desc limit 1`);
  const readAudit = sql(`select count(*) from audit_event where action = 'read' and entity = 'form' and entity_key = 'irm0002e.pdf' and summary like '%no reader ran here%'`);
  ok(reader ? "R. with the reader installed, step 030 ran the reader as always (no stored reading taken)" : "R. (a) no reader: step 030 took the committed reading, said on its job and its audit line (\"no reader ran here\")",
    reader ? /^LOCAL#COMPLETED#/.test(readJob) && readAudit === "0" : /^STORED#COMPLETED#.*the reading already checked for this exact file was used; no reader ran here/.test(readJob) && readAudit === "1", { readJob, readAudit });
  const othersAfter = sql(`select count(*) from proposal_item p join drafting_job j on j.id = p.run_id join source_attachment a on a.id = j.attachment_id join combination c on c.id = a.combination_id where c.combination_key <> 'vv.single' and p.status = 'waiting'`);
  ok(`6. the six's other programs' field-map drafts stay waiting for a person (${othersAfter}; review I1: step 040 decides only the Visitor visa's own)`, FROM_NOTHING || (Number(othersAfter) > 0 && othersAfter === othersBefore), { othersBefore, othersAfter });
  const twice = sql(`select (select count(*) from combination where combination_key = 'vv.single') || '/' || (select count(*) from (select 1 from program_def group by workspace_id, program_node_key having count(*) > 1) x) || '/' || (${TWICE_LABELS})`);
  ok("6. nothing made twice: one Visitor visa combination, no program node key twice, no label twice under one parent that was not so before", twice === `1/0/${labels0}`, { twice, before: labels0 });
  const rel = sql(`select string_agg(r.version || '#' || r.status || '#' || r.author_id || '#' || coalesce(r.submitter_id, '') || '#' || r.approver_id, ';' order by r.version) from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single'`);
  ok("2. two releases: 1 superseded, 2 released", /^1#SUPERSEDED#[^;]+;2#RELEASED#/.test(rel), rel);
  ok("2. made by the content staff themselves (ourstaff ids), never a simulated person", !!rel && rel.split(";").every((r) => r.split("#").slice(2).join(",").split(",").filter(Boolean).every((w) => /^ourstaff:[0-9a-f-]{36}$/.test(w))) && !/user-[A-Z]/.test(rel), rel);
  const after = await openable();
  ok("2. pass with the step: the firm's openable lists \"Visitor visa\" with startable: true", vvStartable(after), after);
  ok("5. program content only: no case, client, party, firm staff or firm added", people() === p0, { before: p0, after: people() });

  // 8. Done when 2: the Owner opens a Visitor visa case for a family (the screens' own calls; the lead is test setup, as j_62.ts)
  // as the screens send it: the front office's and the client page's calls carry the session as a bearer (staffApi), the
  // case page's as x-staff-session (on a case route a bearer is a person's own link)
  const fo = async (m: string, path: string, body?: unknown) => { const r = await fetch(`http://127.0.0.1:${port}/api${path}`, { method: m, headers: { "content-type": "application/json", ...(/^\/(front-office|runtime\/clients)\//.test(path) ? { authorization: `Bearer ${firmToken}` } : { "x-staff-session": firmToken }), connection: "close" }, body: body === undefined ? undefined : JSON.stringify(body) }); const t = await r.text(); let j: any = null; try { j = JSON.parse(t); } catch { j = t; } return { status: r.status, body: j }; };
  const firmA = sql(`select id from platform_firm where key = 'sample-firm'`), vvId = sql(`select id from combination where combination_key = 'vv.single'`);
  const service = sql(`select id from fo_service where firm_id = '${firmA}' and combination_id = '${vvId}'`) || sql(`insert into fo_service (id, firm_id, label, combination_id, sort_order, created_by) values (gen_random_uuid(), '${firmA}', 'Visitor visa (Sample service)', '${vvId}', 900, 'seed:se5b-check') returning id`);
  const person = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firmA}', 'Morgan', 'Sample', 'se5b.morgan@example.org', 'seed:se5b-check', now()) returning id`);
  const lead = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, interested_in_service_id, created_by, updated_at) values (gen_random_uuid(), '${firmA}', '${person}', 'MANUAL', 'Phone call', '${owner}', '${service}', 'seed:se5b-check', now()) returning id`);
  const engaged = await fo("POST", `/front-office/leads/${lead}/engage`);
  const prospectId = engaged.body?.id as string;
  const cc = await fo("POST", "/front-office/conflict-checks", { prospectId, requestId: randomUUID(), result: "NO_CONFLICT" });
  const cv = await fo("POST", `/front-office/prospects/${prospectId}/convert`, {});
  let client = ""; for (let i = 0; i < 60 && !client; i++) { client = sql(`select id from case_client where prospect_id = '${prospectId}'`); if (!client) await new Promise((r) => setTimeout(r, 500)); }
  ok("8. setup: the Owner engages the lead, clears the conflict check and converts it to a client (front office's own routes)", engaged.status < 300 && cc.status < 300 && cv.status < 300 && !!client, { engaged, cc, cv });
  const offer = await fo("GET", `/runtime/clients/${client}/offer`);
  const opened = await fo("POST", `/runtime/clients/${client}/open-case`, { clientActor: "user-P", principal: { displayName: "Morgan Sample" } });
  const caseId = opened.body?.id as string;
  ok("8. the Owner opens the Visitor visa case from the client's offer", offer.status === 200 && JSON.stringify(offer.body).includes("Visitor visa") && opened.status < 300 && !!caseId && sql(`select c.combination_key from runtime_case k join combination c on c.id = k.combination_id where k.id = '${caseId}'`) === "vv.single", { offer: JSON.stringify(offer.body).slice(0, 300), opened });
  const spouse = await fo("POST", `/runtime/cases/${caseId}/people`, { role: "spouse_or_partner", displayName: "Riley Sample", idempotencyKey: randomUUID() });
  const child = await fo("POST", `/runtime/cases/${caseId}/people`, { role: "child", displayName: "Jamie Sample", idempotencyKey: randomUUID() });
  ok("8. the Owner adds the family: a spouse and a child", spouse.status < 300 && child.status < 300, { spouse, child });
  const forms = await fo("GET", `/runtime/cases/${caseId}/forms`), formsText = JSON.stringify(forms.body);
  const formNames = [...new Set(formsText.match(/IMM ?\d{4}( ?SCH ?1)?/g) ?? [])];
  ok(`8. the case shows its forms (${formNames.join(", ")})`, forms.status === 200 && formNames.some((f) => /IMM ?5257/.test(f)) && formNames.length >= 3, formsText.slice(0, 400));
  const qs = await fo("GET", `/runtime/cases/${caseId}/questionnaire?mode=agent`), qsText = JSON.stringify(qs.body);
  ok("8. the case shows its questions for each person (the Agent view's questionnaire names the spouse and the child)", qs.status === 200 && /\?/.test(qsText) && /Riley Sample/.test(qsText) && /Jamie Sample/.test(qsText), qsText.slice(0, 400));

  // 3. a second run changes nothing
  const c1 = counts();
  const again = await reset.loadProgram(app, sessions);
  ok("3. a second run says it is already here and changes nothing (releases, combinations, forms, names, audit lines)", /already here with 2 releases; nothing changed/.test(again[0] ?? "") && counts() === c1, { again, c1, now: counts() });
  const dry1 = await steps.survey();
  ok("3. the dry run's read says it is here with 2 releases", dry1.some((l) => /^Visitor visa program: Visitor visa here with 2 releases/.test(l)), dry1);

  // R. (d) the same read through a person's route still runs the reader: with none installed it fails in its own words
  const att = sql(`select a.id from source_attachment a join combination c on c.id = a.combination_id where c.combination_key = 'vv.single' and a.official_file = 'irm0002e.pdf' order by a.created_at desc limit 1`);
  const personRead = await reset.sessionCall(port, sessions)("POST", `/attachments/${att}/read`);
  const personJob = sql(`select j.mode || '#' || j.status from drafting_job j where j.attachment_id = '${att}' and j.kind = 'read_form' order by j.started_at desc limit 1`);
  ok(`R. (d) a person's read of the same file still runs the reader (${reader ? "it reads" : "none here: \"Reading failed\", never the stored reading"})`,
    reader ? personRead.status < 300 && personJob === "LOCAL#COMPLETED" : personRead.status === 422 && /Reading failed/.test(JSON.stringify(personRead.body)) && personJob === "LOCAL#FAILED", { personRead, personJob });
} catch (e) {
  if (!(e instanceof EndHere)) ok("the check ran to the end", false, e instanceof Error ? `${e.message}\n${e.stack?.split("\n").slice(1, 4).join(" | ")}` : String(e));
} finally {
  await app?.close().catch(() => undefined);
  await db.$disconnect().catch(() => undefined);
  if (!process.env.SE5B_KEEP) try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for prune-test-dbs.sh */ }
  rmSync(VAR, { recursive: true, force: true });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
