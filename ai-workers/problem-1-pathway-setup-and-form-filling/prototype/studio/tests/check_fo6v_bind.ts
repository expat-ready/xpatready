// FO-6v part 2 (R1.54; QA-851; P-561, P-563, P-916): BoldSign bound through the e-signature chooser
// (api/src/front-office/signing/choose.ts), the webhook secret setting (PLATFORM_BOLDSIGN_WEBHOOK_SECRET, config/settings.ts)
// and the webhook door reading the raw body (`signingRawBody`, mounted in main.ts), so the signature is checked on the
// bytes BoldSign sent. On one scratch database (every migration, PF-3's and FO-1a's Sample seeds) and a real HTTP server
// on a free loopback port, a retainer goes to the BoldSign adapter, which answers from the stand-in vendor
// (tests/lib/boldsign-stand-in.ts, the shapes of BoldSign's own SDK, boldsign@4.0.0); no recorded sandbox answer exists yet,
// the one sandbox run is owed on the Mac. Each rule has a pass and a fail: a valid signed webhook stores the signed file
// and evidence on the person; a bad signature is refused and stores nothing; a replayed event is ignored; no key, secret
// or signature reaches a log line. No vendor call, no network beyond loopback, no model call (US$0). Every value is Sample.
//   tsx studio/tests/check_fo6v_bind.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fakeMail } from "../ports/mail.ts";
import { sha256Hex } from "../ports/files.ts";
import { LocalFiles } from "../api/src/front-office/files.ts";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { buildDocx } from "../api/src/front-office/retainers/docx.ts";
import { Retainers } from "../api/src/front-office/retainers/service.ts";
import { Leads } from "../api/src/front-office/sales/leads.ts";
import { Prospects } from "../api/src/front-office/sales/prospects.ts";
import { BOLDSIGN_SIGN_PAGE } from "../api/src/front-office/signing/adapters/boldsign.ts";
import { chooseSigning, signingChoiceOf, signingFrameOrigin } from "../api/src/front-office/signing/choose.ts";
import { signingPort, useSigningMail, useSigningPort } from "../api/src/front-office/signing/handlers.ts";
import { SigningHooksController, signingRawBody } from "../api/src/front-office/signing/hooks.ts";
import type { SigningHookCall } from "../api/src/front-office/signing/port.ts";
import { Signing } from "../api/src/front-office/signing/service.ts";
import { auditEvent, platformAuditWorkspaceId } from "../api/src/platform/audit/audit-event.ts";
import { ConfigRefused, loadPlatformConfig } from "../api/src/platform/config/settings.ts";
import { Secret } from "../api/src/platform/config/secret.ts";
import { dutiesOf, type StaffContext } from "../api/src/platform/identity/keys.ts";
import { ConsentStore } from "../api/src/platform/messages/consent/consent-store.ts";
import { observe } from "../api/src/platform/observability/hook.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { EVERYONE_SEES_ALL, writeSetting } from "../api/src/platform/settings.ts";
import { HOOK_KEY, KEY, vendor } from "./lib/boldsign-stand-in.ts";
import { clearingConflicts } from "./lib/conflict-clear.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo6vbind_${process.pid}`, URL_ = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const WORK = join(STUDIO, "var", `fo6vbind-check-${process.pid}`);
const CONSENT = "sign-electronically-v1";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; process.stdout.write(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}\n`); };   // not console: PF-23's observe patches it into JSON lines

// Every line anything writes while the suite runs (console, the PF-23 logger's sink, stdout and stderr), to look for secrets in.
const logged: string[] = [];
for (const stream of [process.stdout, process.stderr]) {
  const write = stream.write.bind(stream);
  stream.write = ((chunk: string | Uint8Array, ...rest: unknown[]) => { logged.push(typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8")); return (write as (...a: unknown[]) => boolean)(chunk, ...rest); }) as typeof stream.write;
}

// ------------------------------------------------------------- S: the setting (PF-24's loader), no database
const LOCAL = { PLATFORM_ENVIRONMENT: "local" };
const refusal = (env: Record<string, string>) => { try { loadPlatformConfig(env); return null; } catch (e) { return e instanceof ConfigRefused ? e : null; } };
{
  const c = loadPlatformConfig({ ...LOCAL, PLATFORM_BOLDSIGN_API_KEY: KEY, PLATFORM_BOLDSIGN_WEBHOOK_SECRET: HOOK_KEY });
  ok("FO-6v2 S1 pass: the webhook secret loads as a Secret beside the API key, and prints as its name only",
    c.boldsign.webhookSecret?.reveal() === HOOK_KEY && String(c.boldsign.webhookSecret) === "[secret PLATFORM_BOLDSIGN_WEBHOOK_SECRET]" && !JSON.stringify(c).includes(HOOK_KEY) && !JSON.stringify(c).includes(KEY));
  ok("FO-6v2 S1 pass: unset, the webhook secret is null and the server starts (optional: the deploy does not supply it yet)",
    loadPlatformConfig({ ...LOCAL, PLATFORM_BOLDSIGN_API_KEY: KEY }).boldsign.webhookSecret === null);
  const alone = refusal({ ...LOCAL, PLATFORM_BOLDSIGN_WEBHOOK_SECRET: HOOK_KEY });
  ok("FO-6v2 S2 fail: a webhook secret without the API key stops the start-up, naming PLATFORM_BOLDSIGN_API_KEY, never the value",
    !!alone && alone.missing.includes("PLATFORM_BOLDSIGN_API_KEY") && !alone.message.includes(HOOK_KEY), alone?.message);
  const same = refusal({ ...LOCAL, PLATFORM_BOLDSIGN_API_KEY: KEY, PLATFORM_BOLDSIGN_WEBHOOK_SECRET: KEY });
  ok("FO-6v2 S2 fail: the webhook secret equal to the API key is refused by name, never the value",
    !!same && same.invalid.some((i) => i.name === "PLATFORM_BOLDSIGN_WEBHOOK_SECRET") && !same.message.includes(KEY), same?.message);
  const spaced = refusal({ ...LOCAL, PLATFORM_BOLDSIGN_API_KEY: KEY, PLATFORM_BOLDSIGN_WEBHOOK_SECRET: "has a space in it 0123456789" });
  const short = refusal({ ...LOCAL, PLATFORM_BOLDSIGN_API_KEY: KEY, PLATFORM_BOLDSIGN_WEBHOOK_SECRET: "short" });
  ok("FO-6v2 S2 fail: a secret with a space or under 16 characters is refused by name, never the value",
    !!spaced && !!short && [spaced, short].every((r) => r.invalid.some((i) => i.name === "PLATFORM_BOLDSIGN_WEBHOOK_SECRET") && !r.message.includes("has a space") && !r.message.includes("short")));
}

// ------------------------------------------------------------- C: the chooser, no database
{
  const both = { apiKey: new Secret("PLATFORM_BOLDSIGN_API_KEY", KEY), webhookSecret: new Secret("PLATFORM_BOLDSIGN_WEBHOOK_SECRET", HOOK_KEY) };
  const keyOnly = { apiKey: both.apiKey, webhookSecret: null };
  const o = { now: () => new Date(), linkBase: () => "http://127.0.0.1:1" };
  ok("FO-6v2 C1 pass: the API key and the webhook secret set → BoldSign, in local, test and production alike",
    ["local", "test", "production"].every((e) => { const ch = signingChoiceOf(e, both); return ch.adapter === "boldsign" && ch.note === null && chooseSigning(ch, both, o)?.provider === "BOLDSIGN"; }));
  const kl = signingChoiceOf("local", keyOnly), kt = signingChoiceOf("test", keyOnly), kp = signingChoiceOf("production", keyOnly);
  ok("FO-6v2 C1 fail: the API key without the webhook secret → not BoldSign (the stand-in), with one note naming the missing setting and no value",
    kl.adapter === "fake-page" && kt.adapter === "fake-page" && kp.adapter === "fake" && chooseSigning(kp, keyOnly, o) === null
      && chooseSigning(kl, keyOnly, o)?.provider === "FAKE" && chooseSigning(kt, keyOnly, o)?.provider === "FAKE"
      && /PLATFORM_BOLDSIGN_WEBHOOK_SECRET is not set/.test(kl.note ?? "") && !(kl.note ?? "").includes(KEY) && !(kt.note ?? "").includes(KEY), { kl, kt, kp });
  ok("FO-6v2 C1 pass: nothing set → the stand-in (local and test: the fake with its stand-in page; production or unset: the process's default), no note",
    signingChoiceOf("local", null).adapter === "fake-page" && signingChoiceOf("test", null).adapter === "fake-page" && signingChoiceOf("production", null).adapter === "fake"
      && signingChoiceOf(undefined, { apiKey: null, webhookSecret: null }).adapter === "fake" && signingChoiceOf(undefined, { apiKey: null, webhookSecret: null }).note === null);
  // STAGING-STAND-IN-SIGNING (Lead 15, 18 Dec; P-1102): staging runs as `test` (deploy/cdk/lib/service.ts) with no BoldSign
  // webhook secret, so it binds the stand-in page whose links open; production never does; BoldSign still wins when set.
  // Mutation for Done when: `test` → "fake" in signingChoiceOf makes ST1 fail.
  const none = { apiKey: null, webhookSecret: null };
  ok("STAGING-STAND-IN-SIGNING ST1 pass: test (staging) → fake-page, and its port is the fake whose links open the server's stand-in page",
    signingChoiceOf("test", null).adapter === "fake-page" && signingChoiceOf("test", none).adapter === "fake-page"
      && /\/api\/public\/sign-fake\//.test(await (async () => { const port = chooseSigning(signingChoiceOf("test", none), none, { now: () => new Date(), linkBase: () => "https://staging.example.invalid" })!;
        const f = randomUUID(), s = randomUUID();
        const d = (await port.send({ firmId: f, requestId: randomUUID(), title: "Retainer (Sample)", document: { bytes: new Uint8Array([1]), contentType: "application/pdf" }, signers: [{ signerId: s, role: "CLIENT", name: "Client Sample" }] })).providerDocumentId;
        return (await port.embeddedLink(f, d, s)).url; })()), signingChoiceOf("test", none));
  ok("STAGING-STAND-IN-SIGNING ST2 pass: local (a lane copy) → fake-page, as before", signingChoiceOf("local", null).adapter === "fake-page" && signingChoiceOf("local", none).adapter === "fake-page");
  ok("STAGING-STAND-IN-SIGNING ST3 fail: production → never fake-page (no secret, the key alone, or unset environment), and no frame origin for it",
    [null, none, keyOnly].every((b) => signingChoiceOf("production", b).adapter === "fake" && signingChoiceOf(undefined, b).adapter === "fake")
      && chooseSigning(signingChoiceOf("production", null), null, o) === null && signingFrameOrigin(signingChoiceOf("production", null)) === null);
  ok("STAGING-STAND-IN-SIGNING ST4 pass: both BoldSign secrets → boldsign in test, local and production (the stand-in never wins over it)",
    ["test", "local", "production"].every((e) => signingChoiceOf(e, both).adapter === "boldsign"));
  ok("STAGING-STAND-IN-SIGNING ST5 pass (SEC-2c): the stand-in page is same-origin, so test adds no frame-src origin; BoldSign's page is the only one",
    signingFrameOrigin(signingChoiceOf("test", null)) === null && signingFrameOrigin(signingChoiceOf("local", null)) === null && signingFrameOrigin(signingChoiceOf("test", both)) === BOLDSIGN_SIGN_PAGE);
  let thrown = "";
  try { chooseSigning({ adapter: "boldsign", note: null }, keyOnly, o); } catch (e) { thrown = String((e as Error).message); }
  ok("FO-6v2 C1 fail (review nit 2): a BoldSign choice with a secret missing throws, naming the settings, never a value",
    /PLATFORM_BOLDSIGN_WEBHOOK_SECRET/.test(thrown) && !thrown.includes(KEY), thrown);
  // Review nit 3: the server's own start-up (main.ts) mounts the raw body for this door, before the app's JSON parser.
  const main = readFileSync(join(STUDIO, "api", "src", "main.ts"), "utf8"), mount = main.indexOf(".signingRawBody(app)"), parser = main.indexOf('app.useBodyParser("json"');
  ok("FO-6v2 C3 pass (review nit 3): main.ts mounts signingRawBody once, before the app's JSON parser",
    mount > 0 && parser > mount && main.indexOf(".signingRawBody(app)", mount + 1) === -1, { mount, parser });
  process.env.PLATFORM_ENVIRONMENT ??= "local";   // the feature imports the platform's mail feature, which reads the settings at load
  const { signingFeatureFor } = await import("../api/src/features/front-office-signing.ts");
  const { FakeSigningPageController } = await import("../api/src/front-office/signing/fake-page.ts");
  const has = (f: { controllers: unknown[] }) => f.controllers.includes(FakeSigningPageController);
  ok("FO-6v2 C2 pass: on a lane copy with BoldSign bound the stand-in page is not registered; with the fake it is (FO-6 part 4c unchanged)",
    !has(signingFeatureFor("local", both)) && has(signingFeatureFor("local", keyOnly)) && has(signingFeatureFor("local")) && !has(signingFeatureFor("test", both)));
  ok("STAGING-STAND-IN-SIGNING ST6 pass: on staging (test) without BoldSign the feature registers the stand-in page and starts; production does not register it",
    has(signingFeatureFor("test")) && has(signingFeatureFor("test", keyOnly)) && !has(signingFeatureFor("production")) && !has(signingFeatureFor("production", keyOnly)));
  const f = signingFeatureFor("local", both) as unknown as { providers: { provide?: unknown; useFactory?: (...a: unknown[]) => unknown }[] };
  const was = useSigningPort(null);
  f.providers.find((p) => p.provide === Signing)!.useFactory!({}, {}, { now: () => Date.now() }, fakeMail(), undefined);
  ok("FO-6v2 C2 pass: the feature's Signing factory binds the BoldSign adapter as the process's SigningPort", signingPort().provider === "BOLDSIGN");
  useSigningPort(was);
}

// ------------------------------------------------------------- E: end to end over HTTP, on a scratch database
execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL_, options: "-c TimeZone=UTC" }) });
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL_, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
const count = (t: string, where = "true") => Number(sql(`select count(*) from ${t} where ${where}`));
let app: Awaited<ReturnType<typeof NestFactory.create>> | null = null;
const sinkLines: string[] = [];
try {
  for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [URL_, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
  await seedSampleFirms(db);
  ok("FO-6v2 setup: the Sample firms have their pipelines", (await seedSampleFirmsFrontOffice(db)).failed.length === 0);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`);
  const [staffId, firmId] = sql(`select id || '|' || firm_id from platform_staff where actor_id = 'user-R'`).split("|");
  const roles = sql(`select string_agg(role::text, ',') from platform_role_grant where staff_id = '${staffId}'`).split(",");
  const keys = sql(`select string_agg(distinct permission_key, ',') from platform_role_permission where role::text = any(string_to_array('${roles.join(",")}', ','))`).split(",");
  const R: StaffContext = { staffId, firmId, firmKey: "sample-firm", roles, keys, duties: dutiesOf(new Set(keys)), authTime: 0, via: "local" };
  await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "system:test", workspaceId: await platformAuditWorkspaceId(db as never) });

  // The BoldSign adapter as the app binds it (the chooser, both secrets), answering from the stand-in vendor.
  const v = vendor();
  const settings = { apiKey: new Secret("PLATFORM_BOLDSIGN_API_KEY", KEY), webhookSecret: new Secret("PLATFORM_BOLDSIGN_WEBHOOK_SECRET", HOOK_KEY) };
  useSigningPort(chooseSigning(signingChoiceOf("local", settings), settings, { now: () => new Date(), linkBase: () => null, fetch: v.fetch }));
  useSigningMail(fakeMail());
  const files = new LocalFiles(join(WORK, "files")), clock = { now: () => Date.now() };
  const svc = new Retainers(db, files, clock), api = new Signing(db, files);
  clearingConflicts(db, { retainers: Retainers.prototype, prospects: Prospects.prototype });
  const salesPorts = { audit: auditEvent, consent: new ConsentStore(auditEvent), publicOrigin: "http://localhost:4400" };
  const leads = new Leads(db, salesPorts), pros = new Prospects(db, salesPorts);

  // The door on a real server: the raw-body mount as main.ts orders it (before the JSON parser), and PF-23's logger.
  @Module({ controllers: [SigningHooksController], providers: [{ provide: Signing, useValue: api }] })
  class HookApp {}
  app = await NestFactory.create(HookApp, { logger: false });
  const obs = observe(app as never, { sink: (line) => { sinkLines.push(line); } });
  signingRawBody(app);
  (app as unknown as { useBodyParser: (t: string, o: unknown) => void }).useBodyParser("json", { limit: "5mb" });
  await app.listen(0, "127.0.0.1");
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  const post = async (c: SigningHookCall, provider = "boldsign") => {
    const r = await fetch(`${base}/api/hooks/signing/${provider}`, { method: "POST", headers: c.headers as Record<string, string>, body: Buffer.from(c.body) });
    return { status: r.status, body: await r.json().catch(() => null) as Record<string, unknown> | null };
  };
  /** The same event as BoldSign might format it (indented, other spacing), signed on those bytes, as the vendor signs. */
  const respaced = (c: SigningHookCall, secret = HOOK_KEY, at = new Date()): SigningHookCall => {
    const body = new TextEncoder().encode(JSON.stringify(JSON.parse(new TextDecoder().decode(c.body)), null, 2));
    const t = String(Math.floor(at.getTime() / 1000)), s0 = createHmac("sha256", secret).update(`${t}.`).update(body).digest("hex");
    return { headers: { ...c.headers, "x-boldsign-signature": `t=${t}, s0=${s0}` }, body };
  };

  const tpl = await svc.uploadTemplate(R, { name: "FO-6v part 2 retainer (Sample)" }, { bytes: buildDocx(["Client {client.name}", "{#fees}", "{label}: {amount}", "{/fees}"]), size: 1000 });
  const l = (await leads.add(R, { requestId: randomUUID(), givenNames: "Dana", familyName: "Sample", email: "dana.fo6v2@example.com", source: "Phone call" })) as { id: string; person: { id: string } };
  const p = await pros.engage(R, l.id);
  const rid = (await svc.draft(R, p.id, { templateId: tpl.id, fees: [{ label: "Deposit on signing", amountMinor: 150000, when: "ON_SIGNING" }] })).id;
  await svc.send(R, rid, { expectedVersion: 1 });
  const [q, doc] = sql(`select id || '|' || provider_document_id from fo_signature_request where document_id = '${rid}'`).split("|");
  const signer = (role: string) => sql(`select id from fo_signer where request_id = '${q}' and role = '${role}'`);
  const sends = v.requests.filter((r) => r.url.pathname === "/v1/document/send");
  ok("FO-6v2 E1 pass: Send goes to BoldSign through the bound adapter: one request with provider BOLDSIGN, one send to the Canada region with vendor emails off",
    sql(`select provider from fo_signature_request where id = '${q}'`) === "BOLDSIGN" && v.docs.has(doc) && sends.length === 1 && sends[0].form?.get("disableEmails") === "true", { sends: sends.length });
  sql(`update fo_signer set consented_at = now(), consent_text_version = '${CONSENT}' where request_id = '${q}'`);

  // E2: a bad signature is refused and stores nothing.
  const [clientSigned] = v.act(A, doc, signer("CLIENT"), "signed");
  const receipts0 = count("fo_signing_hook_receipt");
  const wrongKey = await post(respaced(clientSigned, "not-the-webhook-secret-0f6v2"));
  const altered = await post({ headers: clientSigned.headers, body: new TextEncoder().encode(new TextDecoder().decode(clientSigned.body).replace('"Signed"', '"Viewed"')) });
  const unsigned = await post({ headers: { "content-type": "application/json" }, body: clientSigned.body });
  ok("FO-6v2 E2 fail: a wrong secret, an altered body or no signature → 400 SIGNATURE, nothing stored, the client unsigned",
    [wrongKey, altered, unsigned].every((r) => r.status === 400 && r.body?.code === "SIGNATURE") && count("fo_signing_hook_receipt") === receipts0
      && sql(`select signed_at is null from fo_signer where id = '${signer("CLIENT")}'`) === "t", { wrongKey, altered, unsigned });
  // Without the raw body (the JSON parser's object written back), BoldSign's own spacing no longer verifies.
  const hooks = new SigningHooksController(api), c2 = respaced(clientSigned);
  const viaJson = await hooks.receive("boldsign", { ip: "10.9.9.9", headers: c2.headers, body: JSON.parse(new TextDecoder().decode(c2.body)) }).then(() => 200, (e: { getStatus?: () => number }) => e.getStatus?.() ?? 0);
  ok("FO-6v2 E2 fail (why the raw body): the same signed call, re-serialised by a JSON parser, is refused 400 and stores nothing", viaJson === 400 && count("fo_signing_hook_receipt") === receipts0, viaJson);
  const old = await post(respaced(clientSigned, HOOK_KEY, new Date(Date.now() - 10 * 60_000)));
  ok("FO-6v2 E2 fail: a correctly signed call 10 minutes old (outside the 5-minute window) → 400, nothing stored", old.status === 400 && count("fo_signing_hook_receipt") === receipts0, old);

  // E3: valid signed webhooks, on BoldSign's exact bytes (indented), store the signed file and evidence.
  const cs = await post(c2);
  ok("FO-6v2 E3 pass: the client's Signed event, verified on its raw bytes → 200 applied, CLIENT_SIGNED",
    cs.status === 200 && cs.body?.applied === true && sql(`select status from fo_signature_request where id = '${q}'`) === "CLIENT_SIGNED", cs);
  const [firmSigned, completed] = v.act(A, doc, signer("FIRM"), "signed");
  const fs = await post(respaced(firmSigned)), done = await post(respaced(completed));
  const ev = sql(`select sealed_file_key || '|' || sealed_sha256 || '|' || audit_file_key || '|' || audit_sha256 || '|' || consent_text_version from fo_signing_evidence where request_id = '${q}'`).split("|");
  const sealed = ev[0] ? await files.get(A, ev[0]) : null, auditFile = ev[2] ? await files.get(A, ev[2]) : null;
  ok("FO-6v2 E3 pass: Completed fetches BoldSign's sealed file and audit trail and stores both with us, each sha256 matching its bytes",
    fs.status === 200 && done.status === 200 && done.body?.applied === true && !!sealed && !!auditFile
      && new TextDecoder().decode(sealed!.bytes) === `%PDF-1.7 SAMPLE SEALED ${doc}` && new TextDecoder().decode(auditFile!.bytes) === `%PDF-1.7 SAMPLE AUDIT TRAIL ${doc}`
      && (await sha256Hex(sealed!.bytes)) === ev[1] && (await sha256Hex(auditFile!.bytes)) === ev[3] && ev[4] === CONSENT, { fs, done, ev });
  ok("FO-6v2 E3 pass: the request and the retainer are SIGNED and the evidence is on the person (the client signer is the retainer's person)",
    sql(`select status from fo_signature_request where id = '${q}'`) === "SIGNED" && sql(`select status from fo_retainer where id = '${rid}'`) === "SIGNED"
      && sql(`select count(*) from fo_signing_evidence e join fo_signer s on s.request_id = e.request_id and s.role = 'CLIENT' where s.person_id = '${l.person.id}'`) === "1");

  ok("FO-6v2 E3 pass: each BoldSign event is kept once in the receipts, its name in the table's lower case (Signed → signed)",
    sql(`select string_agg(event_type, ',' order by received_at, event_type) from fo_signing_hook_receipt where request_id = '${q}'`) === "signed,signed,completed"
      && count("fo_signing_hook_receipt", `request_id = '${q}' and provider = 'BOLDSIGN'`) === 3, sql(`select string_agg(event_type, ',') from fo_signing_hook_receipt where request_id = '${q}'`));
  const oddId = (() => { const j = JSON.parse(new TextDecoder().decode(clientSigned.body)); j.event.id = "evt id/with spaces"; return respaced({ headers: clientSigned.headers, body: new TextEncoder().encode(JSON.stringify(j)) }); })();
  const odd = await post(oddId);
  ok("FO-6v2 E3 fail: a signed call whose event id the receipts cannot hold (a space, a slash) → 400, nothing stored (never a 409 the vendor retries for ever)",
    odd.status === 400 && count("fo_signing_hook_receipt", `request_id = '${q}'`) === 3, odd);

  // E4: a replayed event is ignored.
  const downloads = v.requests.filter((r) => /download/i.test(r.url.pathname)).length, receipts1 = count("fo_signing_hook_receipt", `request_id = '${q}'`);
  const again = await post(respaced(completed)), againClient = await post(c2);
  ok("FO-6v2 E4 fail: the Completed event replayed → 200 duplicate, nothing applied: still one evidence row, no second download, no new receipt",
    again.status === 200 && again.body?.duplicate === true && again.body?.applied === false && count("fo_signing_evidence", `request_id = '${q}'`) === 1
      && v.requests.filter((r) => /download/i.test(r.url.pathname)).length === downloads && count("fo_signing_hook_receipt", `request_id = '${q}'`) === receipts1, again);
  ok("FO-6v2 E4 fail: the client's Signed event replayed → 200 duplicate, not applied again (two signature audit lines: the client's and the firm's)",
    againClient.status === 200 && againClient.body?.duplicate === true && againClient.body?.applied === false && count("audit_event", `entity_key = '${q}' and action = 'signing.signed'`) === 2, againClient);
  const fakeDoor = await post(c2, "fake");
  ok("FO-6v2 E4 fail: with BoldSign bound, the fake's door is not found (404), nothing stored", fakeDoor.status === 404 && count("fo_signing_hook_receipt", `request_id = '${q}'`) === receipts1, fakeDoor);

  // E6 (break m1): a correctly signed call with no Content-Type is read raw and taken.
  const ping = v.other(doc), bare = Object.fromEntries(Object.entries(ping.headers).filter(([k]) => k !== "content-type"));
  const noType = await post({ headers: bare, body: ping.body });
  ok("FO-6v2 E6 pass (break m1): a signed call with no Content-Type → 200 received (stored once as an other event)",
    noType.status === 200 && noType.body?.received === true && count("fo_signing_hook_receipt", `request_id = '${q}' and event_type = 'sent'`) === 1, noType);
  // E7 (break M1): a flood of unsigned calls from one address (behind the load balancer, every caller's) meets 429, yet
  // BoldSign's genuinely signed call from that address is still taken.
  const junk: number[] = [];
  for (let i = 0; i < 130; i++) junk.push((await post({ headers: { "content-type": "application/json", "x-boldsign-signature": "t=1,s0=00" }, body: new TextEncoder().encode(`{"n":${i}}`) })).status);
  const genuine = await post(v.other(doc));
  ok("FO-6v2 E7 fail (break M1): 130 unsigned calls from one address → 429 once over the limit (400 before), nothing stored",
    junk.includes(429) && junk.every((x) => x === 400 || x === 429) && junk.slice(junk.indexOf(429)).every((x) => x === 429), { first429: junk.indexOf(429) });
  ok("FO-6v2 E7 pass (break M1): over the limit, BoldSign's correctly signed call from the same address → 200, stored",
    genuine.status === 200 && genuine.body?.received === true && count("fo_signing_hook_receipt", `request_id = '${q}' and event_type = 'sent'`) === 2, genuine);

  // E5: nothing logged holds the key, the webhook secret or a signature.
  obs.restore();
  const signatures = v.requests.length ? [c2, respaced(completed)].map((c) => /s0=([0-9a-f]{64})/.exec(c.headers["x-boldsign-signature"]!)![1]) : [];
  const all = [...logged, ...sinkLines].join("\n");
  ok("FO-6v2 E5 pass: the PF-23 logger wrote request lines for the door (the capture works)", sinkLines.some((x) => x.includes("/api/hooks/signing")), sinkLines.slice(0, 2));
  ok("FO-6v2 E5 fail: no log line (console, logger, stdout, stderr) holds the API key, the webhook secret, a signature or an X-API-KEY header",
    !all.includes(KEY) && !all.includes(HOOK_KEY) && !signatures.some((s) => all.includes(s)) && !/x-api-key/i.test(all), [KEY, HOOK_KEY].filter((k) => all.includes(k)).length);
} finally {
  await app?.close();
  await db.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
  rmSync(WORK, { recursive: true, force: true });
}
process.stdout.write(`\n${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
