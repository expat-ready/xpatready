// FO-11 parts (b) and (c) (BACKLOG row FO-11, runtime L-11a PR 2; P-574 (4); AG-16-18; Lead 47, 7 Dec answers 1-3): a
// firm connects its own WhatsApp Business account and its templates are synced. Each rule with a passing and a failing case:
//   C1 WhatsAppPort's contract, run by the fake and by Meta's adapter on recorded Meta answers (no network)
//   C2 the adapter: the token only in the Authorization header, never a URL; the app secret only on the code exchange;
//      Meta's error codes read as the port's refusals; a next-page link off Meta's host refused; an unknown status OTHER
//   C3 the schema: the credential column refuses anything but a SecretBoxPort sealed value; one account per firm; PF-12's
//      wall hides firm A's account from firm B; the sealed-store registry and its count function know the new store
//   C4 connect: the token is stored sealed only (never plain in any column, audit line or answer); Canada storage when
//      Meta offers it, and plain words (connect panel, privacy line) when it does not; a used code saves nothing; a number
//      outside the account saves nothing; firm A's account never answers for firm B
//   C5 templates: synced on connect and on demand; a revoked token marks the account FAILED and keeps the templates
//   C6 the routes' rules: step-up for connect and disconnect, strict bodies, 503 when not bound, the binding off local
//      only with our Meta app pair and the key ring
// One scratch database, no app server, no network, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo11_whatsapp.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { runContract } from "../ports/contracts/contract.ts";
import { whatsAppPortContract } from "../ports/contracts/whats-app-port.contract.ts";
import { fakeAudit } from "../ports/audit.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeSecretBox } from "../ports/secret-box.ts";
import type { StaffContext } from "../ports/staff.ts";
import { credentialFromPlain, fakeWhatsApp, WhatsAppRefused } from "../ports/whatsapp.ts";
import { loadPlatformConfig } from "../api/src/platform/config/settings.ts";
import { Secret } from "../api/src/platform/config/secret.ts";
import { aesGcmSecretBox } from "../api/src/platform/secret-box/aes-gcm.ts";
import { COUNT_FN, registryFindings, sealedCheckFindings, STORES } from "../api/src/platform/secret-box/stores.ts";
import { MAX_PAGES, MetaWhatsAppAdapter, refusalOf, safeNext } from "../api/src/front-office/whatsapp/meta.adapter.ts";
import { makeWhatsAppBinding } from "../api/src/front-office/whatsapp/binding.ts";
import { APP_ID, APP_SECRET, metaServer, PHONE, PHONE_B, TOKEN, WABA } from "./fixtures/fo11-whatsapp/meta-server.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo11_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const refusedBySql = (q: string, like: RegExp) => { try { sql(q); return false; } catch (e) { return like.test(String((e as { stderr?: unknown }).stderr ?? e)); } };

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const refusal = async (f: () => unknown) => { try { await f(); return "none"; } catch (e) { return e instanceof WhatsAppRefused ? e.code : String(e); } };
const status = (e: unknown) => (e as { getStatus?: () => number })?.getStatus?.() ?? 0;
const bodyOf = (e: unknown) => (e as { getResponse?: () => Record<string, unknown> })?.getResponse?.() ?? {};
const httpOf = async (f: () => unknown) => { try { await f(); return { status: 200, body: {} as Record<string, unknown> }; } catch (e) { return { status: status(e), body: bodyOf(e) }; } };

const metaHarness = (timeoutMs = 200) => {
  const s = metaServer();
  return { server: s, port: new MetaWhatsAppAdapter({ appId: APP_ID, appSecret: new Secret("PLATFORM_META_APP_SECRET", APP_SECRET), fetch: s.fetch, timeoutMs }) };
};

// ------------------------------------------------------------------------------------------ C1: the contract, both adapters
await runContract(whatsAppPortContract, "fakeWhatsApp", () => { const f = fakeWhatsApp(); return { port: f, account: f.account, code: () => f.issueCode(), offerCanada: (on) => f.offerCanada(on), revoke: () => f.revoke(), stall: () => f.stall(), restore: () => f.restore() }; }, ok);
await runContract(whatsAppPortContract, "MetaWhatsAppAdapter", () => { const { server, port } = metaHarness(); return { port, account: { wabaId: WABA, phoneNumberId: PHONE }, code: () => server.code(), offerCanada: (on) => server.offerCanada(on), revoke: () => server.revoke(), stall: () => server.stall(), restore: () => server.restore() }; }, ok);

// ------------------------------------------------------------------------------------------------- C2: the adapter itself
{
  const { server, port } = metaHarness();
  const c = server.code();
  const { accessToken } = await port.exchangeCode(c);
  await port.readNumber(accessToken, WABA, PHONE);
  await port.register(accessToken, PHONE, "123456", "CA");
  await port.subscribe(accessToken, WABA);
  const templates = await port.templates(accessToken, WABA);
  const exchange = server.log.filter((l) => l.url.includes("/oauth/access_token")), rest = server.log.filter((l) => !l.url.includes("/oauth/access_token"));
  const named = templates.find((t) => t.name === "welcome_named");
  ok("FO-11 C2 fail (review I3): a template with named parameters is never read as taking none: distinct names, in order", named?.bodyParams === 2 && JSON.stringify(named.namedParams) === JSON.stringify(["first_name", "file_number"]), named);
  ok("FO-11 C2 pass: a numbered template has no named parameters", templates.find((t) => t.name === "consultation_reminder")?.namedParams.length === 0);
  {
    const h = metaHarness(), { accessToken: tk } = await h.port.exchangeCode(h.server.code());
    h.server.error500();
    const r5 = await refusal(() => h.port.register(tk, PHONE, "123456", "CA"));
    ok("FO-11 C2 fail (review I1): Meta's 5xx on the Canada register is REFUSED, never a second register without Canada storage", r5 === "REFUSED" && h.server.log.filter((l) => l.url.endsWith("/register")).length === 1, { r5, n: h.server.log.filter((l) => l.url.endsWith("/register")).length });
    h.server.restore(); h.server.holdPin(PHONE, "111111");
    const rp = await refusal(() => h.port.register(tk, PHONE, "123456", "CA"));
    ok("FO-11 C2 fail (review I2): a number holding another PIN is PIN_MISMATCH (Meta's 133005), never a register without Canada storage", rp === "PIN_MISMATCH" && h.server.log.filter((l) => l.url.endsWith("/register")).length === 2, rp);
    h.server.stall();
    const rt = await refusal(() => h.port.register(tk, PHONE_B, "123456", "CA"));
    ok("FO-11 C2 fail (review I1): no answer on the Canada register is TIMEOUT, never a quiet fallback", rt === "TIMEOUT" && h.server.log.filter((l) => l.url.endsWith(`${PHONE_B}/register`)).length === 1, rt);
  }
  ok("FO-11 C2 pass: every call after the exchange carries the token in the Authorization header", rest.length >= 6 && rest.every((l) => l.headers.authorization === `Bearer ${TOKEN}`), rest.map((l) => l.url));
  ok("FO-11 C2 fail: the token is in no URL and no body, ever", server.log.every((l) => !l.url.includes(TOKEN) && !(l.body ?? "").includes(TOKEN)));
  ok("FO-11 C2 fail: our app secret is sent only on the code exchange, never on another call", exchange.length === 1 && exchange[0].url.includes(APP_SECRET) && rest.every((l) => !l.url.includes(APP_SECRET) && !JSON.stringify(l.headers).includes(APP_SECRET)));
  ok("FO-11 C2 pass: the register call asks Canada storage with the PIN (Lead 47 answer 2)", rest.some((l) => l.url.endsWith(`/${PHONE}/register`) && JSON.parse(l.body ?? "{}").data_localization_region === "CA" && JSON.parse(l.body ?? "{}").pin === "123456"));
  ok("FO-11 C2 pass: two template pages are read; Meta's status we do not know reads OTHER; body parameters counted", templates.length === 5 && templates.find((t) => t.name === "intake_followup")?.status === "OTHER" && templates.find((t) => t.name === "consultation_reminder")?.bodyParams === 2 && templates.find((t) => t.name === "news_update")?.language === "fr_CA", templates);
  ok("FO-11 C2 pass: Meta's error codes read as the port's refusals (190 revoked, 80007 and 4 rate limit, 100/33 not found, else refused)",
    refusalOf(401, { error: { code: 190 } }) === "TOKEN_REVOKED" && refusalOf(400, { error: { code: 80007 } }) === "RATE_LIMITED" && refusalOf(400, { error: { code: 4 } }) === "RATE_LIMITED"
    && refusalOf(400, { error: { code: 100, error_subcode: 33 } }) === "NOT_FOUND" && refusalOf(400, { error: { code: 100 } }) === "REFUSED" && refusalOf(500, "not json") === "REFUSED");
  ok("FO-11 C2 fail: a next-page link off Meta's Graph host, not https, or with a user part is refused",
    safeNext("https://evil.example/v24.0/x") === null && safeNext("http://graph.facebook.com/v24.0/x") === null && safeNext("https://u:p@graph.facebook.com/v24.0/x") === null && safeNext("https://graph.facebook.com:8443/x") === null && safeNext("https://graph.facebook.com/v24.0/x?after=1") !== null);
  const evil = new MetaWhatsAppAdapter({ appId: APP_ID, appSecret: new Secret("PLATFORM_META_APP_SECRET", APP_SECRET), fetch: async (u, init) => {
    if (u.includes("message_templates") && !u.includes("evil")) return { status: 200, json: async () => ({ data: [], paging: { next: "https://evil.example/steal" } }), text: async () => "" };
    return server.fetch(u, init);
  } });
  const before = server.log.length;
  ok("FO-11 C2 fail: a template page whose next link leaves Meta's host is BAD_ANSWER, and the token never travels there", (await refusal(() => evil.templates(accessToken, WABA))) === "BAD_ANSWER" && server.log.length === before);
  ok("FO-11 C2 fail (break m3): Meta's next link repeats the token; it is taken out before the link is followed (the token is in no URL)",
    !safeNext(`https://graph.facebook.com/v24.0/x?access_token=${TOKEN}&after=1&client_secret=${APP_SECRET}&appsecret_proof=abc`)!.match(/access_token|client_secret|appsecret_proof/) && safeNext(`https://graph.facebook.com/v24.0/x?access_token=${TOKEN}&after=1`)!.includes("after=1"));
  const answering = (body: (u: string) => unknown) => new MetaWhatsAppAdapter({ appId: APP_ID, appSecret: new Secret("PLATFORM_META_APP_SECRET", APP_SECRET), fetch: async (u) => ({ status: 200, json: async () => body(u), text: async () => "" }) });
  const huge = answering(() => ({ data: [{ name: "big", language: "en", status: "APPROVED", category: "UTILITY", components: [{ type: "BODY", text: "{{1}}".repeat(400_000) }] }] }));
  ok("FO-11 C2 fail (break m1): a template body past Meta's 4096 characters is BAD_ANSWER, never a stack overflow", (await refusal(() => huge.templates(accessToken, WABA))) === "BAD_ANSWER");
  const oddName = (name: string) => answering((u) => (u.includes("phone_numbers") ? { data: [{ id: PHONE }] } : { id: PHONE, display_phone_number: "+1 416-555-0199", verified_name: name }));
  ok("FO-11 C2 fail (break m2): a number's name with a line break or a control character is BAD_ANSWER (the port's one-line rule)",
    (await refusal(() => oddName("Sample\nFirm").readNumber(accessToken, WABA, PHONE))) === "BAD_ANSWER" && (await refusal(() => oddName("A\u0007B").readNumber(accessToken, WABA, PHONE))) === "BAD_ANSWER" && (await refusal(() => oddName("Sample Firm").readNumber(accessToken, WABA, PHONE))) === "none");
  let served = 0;
  const pager = (pages: number) => answering((u) => { served++; const n = Number(new globalThis.URL(u).searchParams.get("after") ?? 0) + 1;
    return { data: [{ name: `t_${n}`, language: "en", status: "APPROVED", category: "UTILITY", components: [] }], ...(n < pages ? { paging: { next: `https://graph.facebook.com/v24.0/${WABA}/message_templates?after=${n}` } } : {}) }; });
  const many = await pager(21).templates(accessToken, WABA).catch(() => []);
  ok("FO-11 C2 pass (break m4): 21 pages of templates are read in full (more than the old cap of 20)", many.length === 21 && served === 21, { n: many.length, served });
  served = 0;
  const endless = await refusal(() => pager(1_000_000).templates(accessToken, WABA));
  ok(`FO-11 C2 fail (break m4): pages that never end stop at ${MAX_PAGES} as BAD_ANSWER`, endless === "BAD_ANSWER" && served === MAX_PAGES && MAX_PAGES === 100, { endless, served });
  const shape = new MetaWhatsAppAdapter({ appId: APP_ID, appSecret: new Secret("PLATFORM_META_APP_SECRET", APP_SECRET), fetch: async () => ({ status: 200, json: async () => ({ unexpected: true }), text: async () => "" }) });
  ok("FO-11 C2 fail: an answer not in Meta's shape is BAD_ANSWER, never half-read", (await refusal(() => shape.templates(accessToken, WABA))) === "BAD_ANSWER");
  const limited = new MetaWhatsAppAdapter({ appId: APP_ID, appSecret: new Secret("PLATFORM_META_APP_SECRET", APP_SECRET), fetch: async () => ({ status: 400, json: async () => JSON.parse(readFileSync(join(STUDIO, "tests/fixtures/fo11-whatsapp/rate-limited.json"), "utf8")), text: async () => "" }) });
  ok("FO-11 C2 fail: Meta's rate limit is RATE_LIMITED; on the code exchange it stays RATE_LIMITED (not the code's fault)", (await refusal(() => limited.templates(accessToken, WABA))) === "RATE_LIMITED" && (await refusal(() => limited.exchangeCode("AQSamplecode12345"))) === "RATE_LIMITED");
  const msg = await (async () => { server.revoke(); try { await port.templates(accessToken, WABA); return ""; } catch (e) { return (e as Error).message; } finally { server.restore(); } })();
  ok("FO-11 C2 fail: a refusal's message never repeats the token, the code, the secret or Meta's own words", !!msg && !msg.includes(TOKEN) && !msg.includes(c) && !msg.includes(APP_SECRET) && !msg.includes("authorized application"), msg);
}

// ------------------------------------------------------------------------------------------------------------ the database
execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = URL;
const { WhatsAppAccounts, ownerOf, pinDeriver, STORAGE_WORDS, PRIVACY_LINES } = await import("../api/src/front-office/whatsapp/accounts.ts");
const { WhatsAppSettings, ConnectBody } = await import("../api/src/front-office/whatsapp/routes.ts");
const { parseInput } = await import("../api/src/platform/http/input.ts");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL, options: "-c TimeZone=UTC" }) });

try {
  const firm = (key: string) => db.platformFirm.create({ data: { key, operatingName: `Sample ${key}`, countryCode: "CA", status: "ACTIVE", contactEmail: `${key}@firm.example` } });
  const [A, B] = [await firm("fo11-a"), await firm("fo11-b")];
  const clock = new FakeClock(new Date("2026-12-07T15:00:00Z"));
  const staffOf = (firmId: string, staffId: string): StaffContext => ({ staffId, firmId, firmKey: "k", roles: ["OWNER"], keys: ["agent/integration-whatsapp:manage"], duties: [], authTime: Math.floor(clock.now().getTime() / 1000), via: "local" });
  const ownerA = staffOf(A.id, "0c0c0c0c-0000-4000-8000-0000000011a1"), ownerB = staffOf(B.id, "0c0c0c0c-0000-4000-8000-0000000011b1");
  const ring = loadPlatformConfig({ PLATFORM_ENVIRONMENT: "local", PLATFORM_SECRET_BOX_KEYS: `1:${randomBytes(32).toString("base64")}`, PLATFORM_SECRET_BOX_KEY_VERSION: "1" }).secretBox!;
  const box = aesGcmSecretBox(ring);
  const audit = fakeAudit();
  const { server, port } = metaHarness();
  const derive = pinDeriver(randomBytes(32)), PIN_A = derive(A.id, PHONE), PIN_B = derive(B.id, PHONE_B);
  ok("FO-11 C4 pass (review I2): the derived PIN is six digits, the same every time for a firm and number, and differs across firms",
    /^[0-9]{6}$/.test(PIN_A) && derive(A.id, PHONE) === PIN_A && derive(A.id.toUpperCase(), PHONE) === PIN_A && derive(B.id, PHONE) !== PIN_A && pinDeriver(randomBytes(32))(A.id, PHONE) !== PIN_A);
  const accounts = new WhatsAppAccounts({ db, port, box, clock, audit: audit as never, pinFor: derive });
  const codeOf = async (f: () => unknown) => { try { await f(); return "none"; } catch (e) { return (e as { code?: string }).code ?? String(e); } };

  // ---------------------------------------------------------------------------------------------------- C4: connect
  const usedCode = server.code();
  await port.exchangeCode(usedCode);
  const used = await (async () => { try { await accounts.connect(ownerA, { code: usedCode, wabaId: WABA, phoneNumberId: PHONE }); return "none"; } catch (e) { return (e as { code?: string }).code; } })();
  ok("FO-11 C4 fail: a used sign-up code is refused CODE_INVALID and nothing is saved", used === "CODE_INVALID" && (await db.foWhatsAppAccount.count()) === 0, used);
  const outside = await (async () => { try { await accounts.connect(ownerA, { code: server.code(), wabaId: "999999999999999", phoneNumberId: PHONE }); return "none"; } catch (e) { return (e as { code?: string }).code; } })();
  ok("FO-11 C4 fail: a number outside the account named is refused NUMBER_NOT_IN_ACCOUNT and nothing is saved", outside === "NUMBER_NOT_IN_ACCOUNT" && (await db.foWhatsAppAccount.count()) === 0, outside);

  // Review I2: a later step fails after Meta registered the number with the PIN; the retry registers with the same PIN.
  server.failSubscribe(true);
  const later = await codeOf(() => accounts.connect(ownerA, { code: server.code(), wabaId: WABA, phoneNumberId: PHONE }));
  server.failSubscribe(false);
  ok("FO-11 C4 fail: a later step failing after the register saves nothing (META_UNAVAILABLE)", later === "META_UNAVAILABLE" && (await db.foWhatsAppAccount.count()) === 0 && server.heldPin(PHONE) === PIN_A, later);
  const v = await accounts.connect(ownerA, { code: server.code(), wabaId: WABA, phoneNumberId: PHONE });
  const row = await db.foWhatsAppAccount.findFirstOrThrow({ where: { firmId: A.id } });
  ok("FO-11 C4 pass: connected; the number as Meta shows it; Canada storage taken, said in the panel's words and the privacy line",
    v.connected && v.status === "CONNECTED" && v.displayPhone === "+1 416-555-0199" && v.dataRegion === "CA" && v.storageWords === STORAGE_WORDS.CA && v.privacyLine === PRIVACY_LINES.CA && row.dataRegion === "CA", v);
  ok("FO-11 C4 pass (review I2): the retry after the failed step connected with the PIN Meta already held", v.connected && server.heldPin(PHONE) === PIN_A);
  ok("FO-11 C4 pass: the credential is sealed for (firm, whatsapp) and opens to the token and the PIN", row.credential.startsWith("sb1.v1.") && credentialFromPlain(box.open(ownerOf(A.id), row.credential)).accessToken === TOKEN && credentialFromPlain(box.open(ownerOf(A.id), row.credential)).pin === PIN_A);
  ok("FO-11 C4 fail: the sealed credential never opens for firm B", (() => { try { box.open(ownerOf(B.id), row.credential); return false; } catch { return true; } })());
  const dump = sql(`select coalesce(string_agg(t::text, ' '), '') from (select * from fo_whatsapp_account) t`) + sql(`select coalesce(string_agg(t::text, ' '), '') from (select * from fo_whatsapp_template) t`);
  const auditText = JSON.stringify(audit.entries ?? audit), viewText = JSON.stringify(v);
  ok("FO-11 C4 fail: the token and the PIN appear in no column, no audit line and no answer (AG-16-18)", ![dump, auditText, viewText].some((t) => t.includes(TOKEN) || t.includes(PIN_A)), { dump: dump.slice(0, 200) });
  ok("FO-11 C4 pass: one audit line for the connect, with ids and facts", JSON.stringify(audit).includes("whatsapp.connected"));

  // Review I2: an Owner's own two-step PIN set in WhatsApp Manager: refused in plain words, nothing saved.
  server.holdPin(PHONE_B, "111111");
  const ownPin = await (async () => { try { await accounts.connect(ownerB, { code: server.code(), wabaId: WABA, phoneNumberId: PHONE_B }); return null; } catch (e) { return e as { code?: string; message?: string }; } })();
  ok("FO-11 C4 fail (review I2): a number with the Owner's own two-step PIN says so in plain words (PIN_MISMATCH), saves nothing, and never shows a PIN",
    ownPin?.code === "PIN_MISMATCH" && /two-step verification/.test(ownPin.message ?? "") && !/111111|[0-9]{6}/.test(ownPin.message ?? "") && !(await accounts.view(B.id)).connected, ownPin);
  const viaRoute = await httpOf(() => new WhatsAppSettings(() => ({ accounts, appId: APP_ID, clock, notReady: null })).connect(ownerB, { code: server.code(), wabaId: WABA, phoneNumberId: PHONE_B }));
  ok("FO-11 C6 fail: PIN_MISMATCH answers 409 by code", viaRoute.status === 409 && viaRoute.body.code === "PIN_MISMATCH", viaRoute);
  server.holdPin(PHONE_B, null);
  // Firm B tries firm A's number: refused before Meta is called (review round 2, Important 1), A's PIN untouched.
  const callsBefore = server.log.length;
  const other = await codeOf(() => accounts.connect(ownerB, { code: server.code(), wabaId: WABA, phoneNumberId: PHONE }));
  ok("FO-11 C4 fail: firm B connecting firm A's number is refused NUMBER_IN_USE before any call to Meta, nothing saved", other === "NUMBER_IN_USE" && server.log.length === callsBefore && !(await accounts.view(B.id)).connected && server.heldPin(PHONE) === PIN_A, other);

  // US fallback: firm B, Canada not offered.
  server.offerCanada(false);
  const vb = await accounts.connect(ownerB, { code: server.code(), wabaId: WABA, phoneNumberId: PHONE_B });
  ok("FO-11 C4 pass (Lead 47 answer 2): where Meta does not offer Canada storage, it is registered all the same and said plainly (panel and privacy line)",
    vb.connected && vb.dataRegion === null && vb.storageWords === STORAGE_WORDS.US && vb.privacyLine === PRIVACY_LINES.US && /United States/.test(vb.storageWords ?? "") && /United States/.test(vb.privacyLine ?? ""), vb);
  server.offerCanada(true);
  ok("FO-11 C4 pass (review I2): each firm's number holds that firm's own derived PIN", server.heldPin(PHONE_B) === PIN_B && PIN_B !== PIN_A);
  ok("FO-11 C4 fail: firm A's view never shows firm B's account, and B's never A's", (await accounts.view(A.id)).dataRegion === "CA" && (await accounts.view(B.id)).dataRegion === null);

  // Lead 48, 7 Dec: a token typed in from Meta's app dashboard connects the same way (sealed, never answered).
  const viaToken = await accounts.connect(ownerB, { accessToken: TOKEN, wabaId: WABA, phoneNumberId: PHONE_B });
  ok("FO-11 C4 pass (Lead 48): a token typed in connects (no code exchange), sealed and never answered", viaToken.connected && !JSON.stringify(viaToken).includes(TOKEN) && JSON.stringify(audit).includes("pasted"));
  // A Sample wrong token, built from parts so it never reads as a secret (as check-push-guard-fixtures.sh does).
  const WRONG_TOKEN = ["EAAG", "not-the-firms-", "token-000000"].join("");
  const badToken = await (async () => { try { await accounts.connect(ownerB, { accessToken: WRONG_TOKEN, wabaId: WABA, phoneNumberId: PHONE_B }); return "none"; } catch (e) { return (e as { code?: string }).code; } })();
  ok("FO-11 C4 fail (Lead 48): a token Meta refuses saves nothing new (TOKEN_REVOKED) and the firm keeps its account", badToken === "TOKEN_REVOKED" && (await accounts.view(B.id)).connected, badToken);
  const trimmed = ConnectBody.safeParse({ accessToken: `  ${TOKEN}\n`, wabaId: WABA, phoneNumberId: PHONE });
  ok("FO-11 C6 pass (review nit 2): a typed token with spaces or a line break at its ends is taken trimmed", trimmed.success && (trimmed.data as { accessToken: string }).accessToken === TOKEN);
  const unknownField = (() => { try { parseInput(ConnectBody, { code: "AQSamplecode12345", wabaId: WABA, phoneNumberId: PHONE, pf28Unknown: "x" }); return null; } catch (e) { return (e as { getResponse(): { status: number; fields: Record<string, string> } }).getResponse(); } })();
  ok("FO-11 C6 fail (CI parts 19, PF-28): an unknown field is 422 naming it (one strict object, not a union)", unknownField?.status === 422 && Object.hasOwn(unknownField.fields ?? {}, "pf28Unknown"), unknownField);
  ok("FO-11 C6 fail: a body naming neither a code nor a token is refused", !ConnectBody.safeParse({ wabaId: WABA, phoneNumberId: PHONE }).success);
  ok("FO-11 C6 fail: a body naming both a code and a token is refused", !ConnectBody.safeParse({ code: "AQSamplecode12345", accessToken: TOKEN, wabaId: WABA, phoneNumberId: PHONE }).success);
  // Reconnect replaces, one account per firm.
  const v2 = await accounts.connect(ownerA, { code: server.code(), wabaId: WABA, phoneNumberId: PHONE });
  ok("FO-11 C4 pass: a reconnect keeps one account for the firm (replaced) and writes a reconnected line", v2.connected && (await db.foWhatsAppAccount.count({ where: { firmId: A.id } })) === 1 && JSON.stringify(audit).includes("whatsapp.reconnected"));
  ok("FO-11 C4 pass (review I2): the reconnect registered with the PIN sealed for the number (Meta kept it)", server.heldPin(PHONE) === PIN_A && credentialFromPlain(box.open(ownerOf(A.id), (await db.foWhatsAppAccount.findFirstOrThrow({ where: { firmId: A.id } })).credential)).pin === PIN_A);
  // Review question 2 and round 2, Important 1: one number, one firm, refused BEFORE anything is written at Meta. With
  // the number's two-step verification off, firm B's connect of A's number never reaches Meta's register, so Meta
  // keeps A's PIN and A's reconnect still works.
  server.holdPin(PHONE, null);
  const accountsNoB = await db.foWhatsAppAccount.count({ where: { firmId: B.id } }), metaBefore = server.log.length;
  const inUse = await (async () => { try { await accounts.connect(ownerB, { code: server.code(), wabaId: WABA, phoneNumberId: PHONE }); return null; } catch (e) { return e as { code?: string; message?: string }; } })();
  ok("FO-11 C4 fail (review question 2): a number connected to another firm is refused NUMBER_IN_USE; B keeps its own, A keeps its",
    inUse?.code === "NUMBER_IN_USE" && (await accounts.view(B.id)).phoneNumberId === PHONE_B && (await accounts.view(A.id)).phoneNumberId === PHONE && accountsNoB === 1 && !(inUse.message ?? "").includes(A.id), inUse);
  ok("FO-11 C4 fail (review round 2, Important 1): the refusal comes before any call to Meta (no register, no code exchange)", server.log.length === metaBefore && server.heldPin(PHONE) === null, server.log.slice(metaBefore).map((l) => l.url));
  server.holdPin(PHONE, PIN_A);
  ok("FO-11 C3 pass: the number lookup answers yes or no only, and only for another firm's number",
    sql(`select fo_whatsapp_number_taken('${PHONE}', '${B.id}')::text || fo_whatsapp_number_taken('${PHONE}', '${A.id}')::text || fo_whatsapp_number_taken('299999999999999', '${B.id}')::text`) === "truefalsefalse");
  // Review round 2, Important 2: the PIN sealed for the number wins over the derived one (here: another deriver, as
  // after a key rotation); the reconnect registers with the PIN Meta holds.
  const rotated = new WhatsAppAccounts({ db, port, box, clock, audit: audit as never, pinFor: pinDeriver(randomBytes(32)) });
  const afterRotation = await codeOf(() => rotated.connect(ownerA, { code: server.code(), wabaId: WABA, phoneNumberId: PHONE }));
  ok("FO-11 C4 pass (review round 2, Important 2): with a different derived PIN, a reconnect uses the PIN sealed for the number and Meta keeps it",
    afterRotation === "none" && server.heldPin(PHONE) === PIN_A && credentialFromPlain(box.open(ownerOf(A.id), (await db.foWhatsAppAccount.findFirstOrThrow({ where: { firmId: A.id } })).credential)).pin === PIN_A, afterRotation);

  // ----------------------------------------------------------------------------------------------------- C5: templates
  ok("FO-11 C5 pass: the templates were synced on connect, every status kept (2 approved of 5)", v2.templates.approved === 2 && v2.templates.total === 5 && !!v2.templatesSyncedAt, v2.templates);
  const list = await accounts.templates(A.id);
  ok("FO-11 C5 pass: the stored templates carry name, language, status, category, body and its parameter count", list.length === 5 && list.some((t) => t.name === "welcome_named" && t.bodyParams === 2 && t.namedParams.join() === "first_name,file_number") && list.some((t) => t.name === "consultation_reminder" && t.status === "APPROVED" && t.bodyParams === 2 && /\{\{2\}\}/.test(t.body ?? "")));
  ok("FO-11 C5 fail: firm B's list is its own (firm A's sync changed nothing there)", (await accounts.templates(B.id)).length === 5 && (await db.foWhatsAppTemplate.count({ where: { firmId: B.id } })) === 5);
  clock.advance?.(60_000);
  const synced = await accounts.syncTemplates(A.id, `staff:${ownerA.staffId}`);
  ok("FO-11 C5 pass: Sync again reads Meta's templates and writes one audit line", synced.templates.total === 5 && JSON.stringify(audit).includes("whatsapp.templates_synced"));
  server.revoke();
  const revoked = await (async () => { try { await accounts.syncTemplates(A.id, "system:fo11-sync"); return "none"; } catch (e) { return (e as { code?: string }).code; } })();
  server.restore();
  const afterRevoke = await accounts.view(A.id);
  ok("FO-11 C5 fail: a revoked token answers TOKEN_REVOKED, marks the account FAILED and keeps the templates", revoked === "TOKEN_REVOKED" && afterRevoke.status === "FAILED" && afterRevoke.templates.total === 5, { revoked, s: afterRevoke.status });
  const back = await accounts.syncTemplates(A.id, `staff:${ownerA.staffId}`);
  ok("FO-11 C5 pass: once Meta answers again, a sync sets it CONNECTED", back.status === "CONNECTED");
  const otherRing = loadPlatformConfig({ PLATFORM_ENVIRONMENT: "local", PLATFORM_SECRET_BOX_KEYS: `1:${randomBytes(32).toString("base64")}`, PLATFORM_SECRET_BOX_KEY_VERSION: "1" }).secretBox!;
  const unreadable = await codeOf(() => new WhatsAppAccounts({ db, port, box: aesGcmSecretBox(otherRing), clock, audit: audit as never, pinFor: derive }).syncTemplates(A.id, "system:fo11-sync"));
  ok("FO-11 C5 fail (review nit 3): a stored credential that no longer opens answers TOKEN_REVOKED (connect again), never a 500, and the account shows FAILED", unreadable === "TOKEN_REVOKED" && (await accounts.view(A.id)).status === "FAILED", unreadable);
  await accounts.syncTemplates(A.id, `staff:${ownerA.staffId}`);

  // ------------------------------------------------------------------------------------------------------- C3: schema
  let phoneN = 100;
  const insert = (f: string, cred: string, phone = `2000000000${++phoneN}`) => `insert into fo_whatsapp_account (firm_id, waba_id, phone_number_id, display_phone, credential, connected_by) values ('${f}', '${WABA}', '${phone}', '+1 416-555-0199', '${cred.replace(/'/g, "''")}', '${ownerA.staffId}')`;
  const C = await firm("fo11-c");
  const plainIn = [JSON.stringify({ accessToken: TOKEN, pin: "123456" }), TOKEN, "sb1.v1.short", " " + row.credential, "fake1.v0.AAAA", ""].filter((p) => !refusedBySql(insert(C.id, p), /fo_whatsapp_account_credential_check/));
  ok("FO-11 C3 fail: the credential column refuses a plain token, a look-alike or an empty value", plainIn.length === 0, plainIn.map((p) => p.slice(0, 30)));
  ok("FO-11 C3 fail (review question 2): a number connected to firm A is refused for firm C by the database", refusedBySql(insert(C.id, fakeSecretBox().seal(ownerOf(C.id), "z"), PHONE), /fo_whatsapp_account_phone_number_id_key/));
  ok("FO-11 C3 pass: a sealed value (the test box's fake1) is admitted", !refusedBySql(insert(C.id, fakeSecretBox().seal(ownerOf(C.id), "x")), /check/));
  ok("FO-11 C3 fail: named parameters that are not lower-case names are refused by the database", refusedBySql(`update fo_whatsapp_template set named_params = array['First Name'] where firm_id = '${A.id}'`, /fo_whatsapp_template_shape_check|check/));
  ok("FO-11 C3 fail: a second account for the same firm is refused by the database", refusedBySql(insert(C.id, fakeSecretBox().seal(ownerOf(C.id), "y")), /fo_whatsapp_account_firm_id_key/));
  ok("FO-11 C3 fail: a region other than CA, or a Meta id that is not digits, is refused",
    refusedBySql(`update fo_whatsapp_account set data_region = 'US' where firm_id = '${C.id}'`, /region_check/) && refusedBySql(`update fo_whatsapp_account set waba_id = 'abc' where firm_id = '${C.id}'`, /ids_check/));
  const wallName = sql(`select pg_get_functiondef('platform_session_firm'::regproc)`).match(/current_setting\('([^']+)'/)?.[1] ?? "app.firm_id";
  const seen = (f: string | null, t: string, extra = "") => sql(`begin; set local role xr_data; ${f ? `select set_config('${wallName}', '${f}', true);` : ""} select count(*) from ${t} ${extra}; commit`).split("\n").filter((l) => /^\d+$/.test(l)).at(-1);
  ok("FO-11 C3 pass: firm A's session sees its own account and templates", seen(A.id, "fo_whatsapp_account") === "1" && seen(A.id, "fo_whatsapp_template") === "5");
  ok("FO-11 C3 fail: firm A's account and templates are invisible under firm B's session, and with no firm nothing is read",
    seen(B.id, "fo_whatsapp_account", `where firm_id = '${A.id}'`) === "0" && seen(B.id, "fo_whatsapp_template", `where firm_id = '${A.id}'`) === "0" && seen(null, "fo_whatsapp_account") === "0");
  const registry = registryFindings({ schemas: readdirSync(join(STUDIO, "prisma", "schema")).map((f) => readFileSync(join(STUDIO, "prisma", "schema", f), "utf8")) });
  ok("FO-11 C3 pass (PF-8s): fo_whatsapp_account.credential is in the sealed-store registry and the registry holds", registry.length === 0 && STORES.some((s) => s.table === "fo_whatsapp_account" && s.column === "credential"), registry);
  const pg = (await import("pg")).default, reader = new pg.Client({ connectionString: URL }); await reader.connect();
  const proof = await sealedCheckFindings(reader, STORES.filter((s) => s.table === "fo_whatsapp_account")); await reader.end();
  ok("FO-11 C3 pass (PF-8s's proof on the migrated database): the column's CHECK refuses every unsealed value", proof.length === 0, proof);
  ok(`FO-11 C3 pass (PF-8s part 3): ${COUNT_FN} counts the new store by format only (sb1 and fake1), never a value`, /sb1:1\|2/.test(sql(`select string_agg(kind || '|' || n, ',' order by kind) from ${COUNT_FN}('fo_whatsapp_account.credential')`)) && !sql(`select string_agg(coalesce(array_to_string(other_ids, ';'), ''), ',') from ${COUNT_FN}('fo_whatsapp_account.credential')`).includes("sb1"));

  // ------------------------------------------------------------------------------------------------------ disconnect
  const gone = await accounts.disconnect(ownerB);
  ok("FO-11 C4 pass: disconnect deletes the account and its templates, and writes one line", !gone.connected && (await db.foWhatsAppTemplate.count({ where: { firmId: B.id } })) === 0 && JSON.stringify(audit).includes("whatsapp.disconnected"));
  const again = await (async () => { try { await accounts.disconnect(ownerB); return "none"; } catch (e) { return (e as { code?: string }).code; } })();
  ok("FO-11 C4 fail: disconnecting a firm with nothing connected says NOT_CONNECTED", again === "NOT_CONNECTED");
  ok("FO-11 C4 fail: firm B's disconnect left firm A connected", (await accounts.view(A.id)).connected);

  // ------------------------------------------------------------------------------------------------ C6: the routes' rules
  const settings = new WhatsAppSettings(() => ({ accounts, appId: APP_ID, clock, notReady: null }));
  const stale: StaffContext = { ...ownerA, authTime: Math.floor(clock.now().getTime() / 1000) - 3600 };
  const stepUp = await httpOf(() => settings.connect(stale, { code: server.code(), wabaId: WABA, phoneNumberId: PHONE }));
  ok("FO-11 C6 fail: connect without a sign-in in the last 5 minutes → 401 STEP_UP_REQUIRED, nothing changed", stepUp.status === 401 && stepUp.body.code === "STEP_UP_REQUIRED", stepUp);
  const stepUpOff = await httpOf(() => settings.disconnect(stale, {}));
  ok("FO-11 C6 fail: disconnect without step-up → 401, and the firm stays connected", stepUpOff.status === 401 && (await accounts.view(A.id)).connected);
  const extra = await httpOf(() => settings.connect(ownerA, { code: server.code(), wabaId: WABA, phoneNumberId: PHONE, accessToken: "x" }));
  ok("FO-11 C6 fail: a body with an unknown field (a code and a token both sent) → 422", extra.status === 422, extra);
  ok("FO-11 C6 fail: a waba id that is not digits is refused by the body's schema", !ConnectBody.safeParse({ code: "AQSamplecode12345", wabaId: "../me", phoneNumberId: PHONE }).success);
  const panel = await settings.view(ownerA, {});
  ok("FO-11 C6 pass: the panel answers the connection, our app id for the sign-up page, and no token", panel.available && panel.connected && panel.appId === APP_ID && !JSON.stringify(panel).includes(TOKEN) && typeof panel.keyVersion === "number");
  const off = new WhatsAppSettings(() => ({ accounts: null, appId: null, clock, notReady: "WhatsApp is not available on this server yet (no Meta app is set up here). Nothing was changed." }));
  const offView = await off.view(ownerA, {}), offConnect = await httpOf(() => off.connect(ownerA, { code: "AQSamplecode12345", wabaId: WABA, phoneNumberId: PHONE }));
  ok("FO-11 C6 fail: with nothing bound the panel says not available and connect answers 503 WHATSAPP_NOT_AVAILABLE", !offView.available && offConnect.status === 503 && offConnect.body.code === "WHATSAPP_NOT_AVAILABLE", offConnect);
  const pair = { appId: APP_ID, appSecret: new Secret("PLATFORM_META_APP_SECRET", APP_SECRET) };
  ok("FO-11 C6 pass: off local, Meta's adapter is bound with our app pair and the key ring (sealed by AES-GCM, never the fake box)",
    (() => { const b = makeWhatsAppBinding({ environment: "production", ring, meta: pair }); return b.port instanceof MetaWhatsAppAdapter && !b.fake && b.box?.seal(ownerOf(A.id), "x").startsWith("sb1.") === true; })());
  ok("FO-11 C6 fail: off local without the pair or without the ring nothing is bound (never the fake)",
    [makeWhatsAppBinding({ environment: "production", ring, meta: null }), makeWhatsAppBinding({ environment: "test", ring: null, meta: pair }), makeWhatsAppBinding({ environment: "production", ring, meta: { appId: APP_ID, appSecret: null } })].every((b) => b.port === null && b.fake === null && !!b.notReady));
  ok("FO-11 C6 pass: on local the fake is bound (nothing leaves the machine)", (() => { const b = makeWhatsAppBinding({ environment: "local", ring: null }); return !!b.fake && b.port === b.fake; })());
  const half = (() => { try { loadPlatformConfig({ PLATFORM_ENVIRONMENT: "local", PLATFORM_META_APP_ID: APP_ID }); return "loaded"; } catch (e) { return String((e as Error).message); } })();
  ok("FO-11 C6 fail: half of our Meta app pair stops the start-up, naming the missing half and never a value", half.includes("PLATFORM_META_APP_SECRET") && !half.includes(APP_ID), half);
  const both = loadPlatformConfig({ PLATFORM_ENVIRONMENT: "local", PLATFORM_META_APP_ID: APP_ID, PLATFORM_META_APP_SECRET: APP_SECRET });
  ok("FO-11 C6 pass: the pair loads; the secret is held as a Secret and printed redacted", both.meta.appId === APP_ID && both.meta.appSecret?.reveal() === APP_SECRET && !JSON.stringify(both).includes(APP_SECRET));
} finally {
  await db.$disconnect();
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
