// FO-3s1 (R1.43 two-way calendar sync; BACKLOG row FO-3s1; AG-4-40, AG-4-41, AG-4-42, AG-4-43, AG-16-16, AG-16-18): the
// calendar connection tables and CalendarPort with its fake. Each Done-when rule with a passing and a failing case:
//   DW1 a second connection for the same person is refused by the database
//   DW2 a token column holding text that is not SecretBoxPort ciphertext is refused by the check
//   DW3 busy()'s result type has no title field (a compile-time test: the TypeScript compiler run on two snippets)
//   DW4 firm A's connection is invisible under firm B's app.firm_id (PF-12's wall)
//   DW5 a fo_calendar_event pointing at another firm's booking is refused by the composite key
//   DW6 the migration re-stamps cleanly (P-600 (d), rev 16.7): measured right after its own migration, never assuming it
//       is the newest; its rollback runs in one transaction and clears its own row; it applies again; later ones apply on top
//   plus: the sealed-store registry and PF-8s's CHECK proof; event and list shape checks; the fake's switches and log.
// One scratch database, no app, no network, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo3s1_calendar_schema.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { loadPlatformConfig } from "../api/src/platform/config/settings.ts";
import { aesGcmSecretBox } from "../api/src/platform/secret-box/aes-gcm.ts";
import { registryFindings, sealedCheckFindings, STORES } from "../api/src/platform/secret-box/stores.ts";
import { BusyBlock, CalendarEventInput, CalendarGrant, CalendarRefused, healthAfter, tokensFromPlain, tokensToPlain } from "../ports/calendar.port.ts";
import { fakeCalendar } from "../ports/fakes/calendar.fake.ts";
import { fakeSecretBox } from "../ports/secret-box.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo3s1_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const refusedBySql = (q: string, like: RegExp) => { try { sql(q); return false; } catch (e) { return like.test(String((e as { stderr?: unknown }).stderr ?? e)); } };
const psqlFile = (f: string, one = false) => { try { execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", ...(one ? ["-1"] : []), "-f", f], { stdio: ["ignore", "ignore", "pipe"] }); return true; } catch { return false; } };

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const throwsCode = async (f: () => unknown, code: string) => { try { await f(); return false; } catch (e) { return e instanceof CalendarRefused && e.code === code; } };

// ------------------------------------------------------------------------------------- DW3: compile-time, no database
/** Type-checks one snippet against the port; returns the compiler's messages (empty: it compiles). */
function typeErrors(snippet: string): string[] {
  const file = join(STUDIO, "ports", "__fo3s1_snippet.ts");
  const host = ts.createCompilerHost({ strict: true, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, allowImportingTsExtensions: true, skipLibCheck: true });
  const read = host.readFile.bind(host), exists = host.fileExists.bind(host), get = host.getSourceFile.bind(host);
  host.readFile = (f) => (f === file ? snippet : read(f));
  host.fileExists = (f) => f === file || exists(f);
  host.getSourceFile = (f, v, ...rest) => (f === file ? ts.createSourceFile(f, snippet, v) : get(f, v, ...rest));
  const prog = ts.createProgram([file], { strict: true, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, allowImportingTsExtensions: true, skipLibCheck: true }, host);
  return ts.getPreEmitDiagnostics(prog, prog.getSourceFile(file)).map((d) => ts.flattenDiagnosticMessageText(d.messageText, " "));
}
const head = `import type { CalendarPort, CalendarConn } from "./calendar.port.ts";\ndeclare const p: CalendarPort; declare const c: CalendarConn;\nexport async function f() { const [b] = await p.busy(c, ["primary"], "", "");\n`;
const okSnippet = typeErrors(`${head} const s: string = b.start; const e: string = b.end; return [s, e]; }\n`);
ok("FO-3s1 DW3 pass: a busy block's start and end are read (the snippet compiles)", okSnippet.length === 0, okSnippet);
const titleSnippet = typeErrors(`${head} return b.title; }\n`);
ok("FO-3s1 DW3 fail: reading a busy block's title does not compile (no title field in the type)", titleSnippet.some((m) => /Property 'title' does not exist/.test(m)), titleSnippet);
const inputSnippet = typeErrors(`import type { CalendarEventInput } from "./calendar.port.ts";\nexport const e: CalendarEventInput = { booking_id: "", title: "", start: "", end: "", time_zone: "", sequence: 0, open_url: "", meet: false, attendees: ["client@example.com"], description: "intake answers" };\n`);
ok("FO-3s1 fail (AG-4-42 rule 2, AG04-D12): an event cannot name an attendee or carry a description (no such field in the type)", inputSnippet.some((m) => /'attendees' does not exist/.test(m)), inputSnippet);
const extraSnippet = typeErrors(`${head} return [b.summary, b.location, b.attendees, b.description]; }\n`);
ok("FO-3s1 DW3 fail: nor its summary, place, attendees or description", extraSnippet.filter((m) => /does not exist/.test(m)).length === 4, extraSnippet);

// ------------------------------------------------------------------------------------------------- the fake (no database)
{
  const cal = fakeCalendar(), FIRM = randomUUID(), STAFF = randomUUID();
  const { url } = await cal.authUrl("GOOGLE", { firm_id: FIRM, staff_id: STAFF });
  const state = decodeURIComponent(new URL(url).searchParams.get("state") ?? "");
  ok("FO-3s1 fake fail: a state the fake did not give is refused STATE_INVALID", await throwsCode(() => cal.exchange("code-1", "forged"), "STATE_INVALID"));
  const grant = await cal.exchange("code-1", state);
  ok("FO-3s1 fake pass: its own state gives tokens for the person it named", grant.firm_id === FIRM && grant.staff_id === STAFF && grant.tokens.access_token.startsWith("fake-access-"));
  const { url: url2 } = await cal.authUrl("GOOGLE", { firm_id: FIRM, staff_id: STAFF });
  ok("FO-3s1 fake fail: a code used once is refused CODE_USED", await throwsCode(() => cal.exchange("code-1", decodeURIComponent(new URL(url2).searchParams.get("state") ?? "")), "CODE_USED"));
  const conn = { provider: "GOOGLE" as const, tokens: grant.tokens };
  cal.setBusy("primary", [{ start: "2026-12-07T15:00:00Z", end: "2026-12-07T16:00:00Z", title: "Sample private title" }, { start: "2026-12-07T18:00:00Z", end: "2026-12-07T19:00:00Z", free: true }]);
  cal.setBusy("work", [{ start: "2026-12-07T20:00:00Z", end: "2026-12-07T21:00:00Z" }]);
  const busy = await cal.busy(conn, ["primary", "work"], "2026-12-07T00:00:00Z", "2026-12-08T00:00:00Z");
  ok("FO-3s1 fake pass: busy over two ticked calendars returns both blocks, times only (the title dropped, the free one left out)", busy.length === 2 && busy.every((b) => Object.keys(b).join() === "start,end"), busy);
  const w = await cal.upsertEvent(conn, "primary", { booking_id: randomUUID(), title: "Consultation (Sample)", start: "2026-12-08T15:00:00Z", end: "2026-12-08T15:30:00Z", time_zone: "America/Toronto", sequence: 0, open_url: "https://app.example/front-office/bookings/sample", meet: false });
  ok("FO-3s1 fake pass: an event written returns its id, and no join link when no meeting was chosen", /^fake-event-/.test(w.external_event_id) && w.join_url === undefined);
  cal.revoke();
  ok("FO-3s1 fake fail: the forced-revoke switch refuses every call REVOKED and health reads FAILED",
    await throwsCode(() => cal.busy(conn, ["primary"], "2026-12-07T00:00:00Z", "2026-12-08T00:00:00Z"), "REVOKED") && (await cal.health(conn)) === "FAILED");
  cal.stall();
  ok("FO-3s1 fake fail: no answer is TIMEOUT and health reads DEGRADED", await throwsCode(() => cal.listCalendars(conn), "TIMEOUT") && (await cal.health(conn)) === "DEGRADED");
  cal.restore();
  ok("FO-3s1 pass (AG-4-43): REVOKED → FAILED, TIMEOUT → DEGRADED, anything else keeps the health it had",
    healthAfter(new CalendarRefused("REVOKED", "x"), "CONNECTED") === "FAILED" && healthAfter(new CalendarRefused("TIMEOUT", "x"), "CONNECTED") === "DEGRADED" && healthAfter(new Error("x"), "DEGRADED") === "DEGRADED");
  const badBusy = await Promise.all([
    () => cal.busy(conn, ["primary"], "2026-12-08T00:00:00Z", "2026-12-07T00:00:00Z"), () => cal.busy(conn, ["primary"], "not a time", "2026-12-07T00:00:00Z"),
    () => cal.busy(conn, ["a b"], "2026-12-07T00:00:00Z", "2026-12-08T00:00:00Z"), () => cal.busy(conn, ["primary"], "2026-01-01T00:00:00Z", "2026-12-08T00:00:00Z"),
  ].map(async (f) => { try { await f(); return false; } catch { return true; } }));
  ok("FO-3s1 fail (break m7): a reversed, unreadable or over-62-day range, or a calendar id with a space, is refused (never read as free)", badBusy.every(Boolean), badBusy);
  const ev = { booking_id: randomUUID(), title: "Consultation (Sample)", start: "2026-12-08T15:00:00Z", end: "2026-12-08T15:30:00Z", time_zone: "America/Toronto", sequence: 0, open_url: "https://app.example/b/1", meet: false };
  const evBad = { blank: { title: "  " }, lineBreak: { title: "Consultation\n+1 416 555 0199" }, zone: { time_zone: "Mars/Olympus" }, seq: { sequence: 2 ** 40 }, userinfo: { open_url: "https://user:pw@app.example/b/1" }, userinfoCase: { open_url: "HTTPS://user:pw@app.example/b/1" }, nel: { title: "a\u0085b" }, nul: { title: "a\u0000b" }, esc: { title: "\u001b" }, offset: { time_zone: "+05:00" }, lowerZone: { time_zone: "america/toronto" }, js: { open_url: "javascript:alert(1)" }, locationBreak: { location: "Room 1\r\nX-Header: y" } };
  const evIn = Object.entries(evBad).filter(([, o]) => CalendarEventInput.safeParse({ ...ev, ...o }).success).map(([k]) => k);
  ok("FO-3s1 fail (break m8): a blank or two-line title, an unknown zone, a sequence over 32 bits, a link with a password or not http(s), a two-line place are refused", evIn.length === 0, evIn);
  ok("FO-3s1 pass (break m8): the event as a booking writes it, with a place, is accepted", CalendarEventInput.safeParse({ ...ev, location: "Sample office, 100 King St W" }).success);
  ok("FO-3s1 fail (break m9): a busy block ending before it starts, and a grant naming a scope twice, are refused",
    !BusyBlock.safeParse({ start: "2026-12-07T16:00:00Z", end: "2026-12-07T15:00:00Z" }).success && !CalendarGrant.safeParse({ ...grant, granted_scopes: ["a", "a"] }).success && CalendarGrant.safeParse(grant).success);
  const logged = JSON.stringify(cal.calls);
  ok("FO-3s1 fake pass: the call log names each call and never a token or a code", cal.calls.length >= 8 && !logged.includes(grant.tokens.access_token) && !logged.includes(grant.tokens.refresh_token) && !logged.includes("code-1"), logged.slice(0, 300));
  const leak = (() => { try { tokensFromPlain("ya29.SECRET-not-json"); return "nothing thrown"; } catch (e) { return e instanceof CalendarRefused ? e.message : String(e); } })();
  ok("FO-3s1 fail (break m3): unreadable stored tokens are refused without repeating any of them", !leak.includes("ya29") && !leak.includes("SECRET") && leak !== "nothing thrown", leak);
  ok("FO-3s1 fail (review nit 2): tokens too long to seal are refused before sealing (the JSON stays under SecretBoxPort's 8,192)", (() => { try { tokensToPlain({ access_token: "a".repeat(5000), refresh_token: "r", expires_at: "2030-01-01T00:00:00Z" }); return false; } catch { return true; } })()
    && tokensToPlain({ access_token: "a".repeat(4000), refresh_token: "r".repeat(3000), expires_at: "2030-01-01T00:00:00.000Z" }).length < 8192);
  ok("FO-3s1 fail: tokens that are not the port's shape are refused before sealing", (() => { try { tokensToPlain({ access_token: "", refresh_token: "r", expires_at: "soon" } as never); return false; } catch { return true; } })()
    && tokensFromPlain(tokensToPlain(grant.tokens)).refresh_token === grant.tokens.refresh_token);
}

// --------------------------------------------------------------------------------------------------- the database
const ALL = readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort();
const OWN = ALL.find((x) => /^\d{14}_[a-z-]+__fo3s1_calendar$/.test(x)) ?? "";
execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
const own = ALL.indexOf(OWN);
for (const d of own < 0 ? ALL : ALL.slice(0, own + 1)) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });

try {
  ok("FO-3s1 setup: its migration folder is on disk (<stamp>_<area>__fo3s1_calendar)", own >= 0, { found: OWN || "none" });
  const tables = sql(`select coalesce(string_agg(table_name, ',' order by table_name), '') from information_schema.tables where table_schema = 'public' and table_name like 'fo_calendar%'`);
  ok("FO-3s1 setup: both tables exist right after its own migration", tables === "fo_calendar_connection,fo_calendar_event", tables);
  if (own < 0) throw new Error("no FO-3s1 migration: nothing more to check");

  let n = 0;
  const firm = (key: string) => sql(`insert into platform_firm (id, key, operating_name, country_code, status, contact_email, updated_at) values (gen_random_uuid(), '${key}', 'Sample ${key}', 'CA', 'ACTIVE', '${key}@firm.example', now()) returning id`);
  const staff = (f: string) => sql(`insert into platform_staff (id, firm_id, email, display_name, updated_at) values (gen_random_uuid(), '${f}', 'fo3s1.staff${++n}@example.com', 'Staff ${n} (Sample)', now()) returning id`);
  const [A, B] = [firm("fo3s1-a"), firm("fo3s1-b")];
  const [SA, SA2, SB] = [staff(A), staff(A), staff(B)];
  const booking = (f: string, host: string) => {
    const type = sql(`insert into fo_consultation_type (id, firm_id, slug, name, modes, host_staff_ids, minutes, updated_at) values (gen_random_uuid(), '${f}', 'free-${++n}', 'Free consultation', '{VIDEO}', '{${host}}', 30, now()) returning id`);
    const s = new Date(Date.UTC(2027, 0, 4, 15, 0) + n * 3_600_000);
    return sql(`insert into fo_booking (id, firm_id, type_id, staff_id, mode, starts_at, ends_at, visitor_time_zone, updated_at) values (gen_random_uuid(), '${f}', '${type}', '${host}', 'VIDEO', '${s.toISOString()}', '${new Date(+s + 1_800_000).toISOString()}', 'America/Toronto', now()) returning id`);
  };
  const [BA, BB] = [booking(A, SA), booking(B, SB)];

  // The real box (AES-256-GCM) and the test box, each sealing for the person, purpose "calendar".
  const ring = loadPlatformConfig({ PLATFORM_ENVIRONMENT: "local", PLATFORM_SECRET_BOX_KEYS: `1:${randomBytes(32).toString("base64")}`, PLATFORM_SECRET_BOX_KEY_VERSION: "1" }).secretBox!;
  const real = aesGcmSecretBox(ring), fake = fakeSecretBox();
  const tokens = tokensToPlain({ access_token: "sample-access", refresh_token: "sample-refresh", expires_at: "2030-01-01T00:00:00.000Z" });
  const sealedA = real.seal({ firmId: A, personId: SA, purpose: "calendar" }, tokens);
  const connect = (f: string, s: string, token: string, extra = "") =>
    `insert into fo_calendar_connection (firm_id, staff_id, provider, token_credential${extra ? ", granted_scopes, busy_calendar_ids" : ""}) values ('${f}', '${s}', 'GOOGLE', '${token.replace(/'/g, "''")}'${extra}) returning id`;
  const CA = sql(connect(A, SA, sealedA, `, '{https://www.googleapis.com/auth/calendar.freebusy}', '{primary,sample@group.calendar.google.com}'`));
  ok("FO-3s1 DW2 pass: the real box's sealed tokens are stored, and open again only for that person and purpose",
    !!CA && real.open({ firmId: A, personId: SA, purpose: "calendar" }, sql(`select token_credential from fo_calendar_connection where id = '${CA}'`)) === tokens
    && (() => { try { real.open({ firmId: A, personId: SA2, purpose: "calendar" }, sealedA); return false; } catch { return true; } })());
  const CB = sql(connect(B, SB, fake.seal({ firmId: B, personId: SB, purpose: "calendar" }, tokens)));
  ok("FO-3s1 DW2 pass: the test box's sealed value (fake1) is stored too (tests only; PF-8s's report refuses it in production)", !!CB);

  // DW1
  ok("FO-3s1 DW1 fail: a second connection for the same person is refused by the database", refusedBySql(connect(A, SA, real.seal({ firmId: A, personId: SA, purpose: "calendar" }, tokens)), /fo_calendar_connection_firm_id_staff_id_key/));
  ok("FO-3s1 DW1 pass: another person in the same firm connects their own", !!sql(connect(A, SA2, real.seal({ firmId: A, personId: SA2, purpose: "calendar" }, tokens))));
  ok("FO-3s1 DW1 fail: a connection for another firm's person is refused by the composite key", refusedBySql(connect(A, SB, sealedA), /fo_calendar_connection_firm_id_staff_id_fkey/));

  // DW2
  sql(`delete from fo_calendar_connection where staff_id = '${SA2}'`);
  const PLAIN = [tokens, "ya29.sample-access-token", "sb1.v1.short", "SB1.v1.AAAAAAAAAAAAAAAAAAAAAA", " " + sealedA, sealedA + " ", "fake1.v0.AAAA", "", `fake1.v1.${"A".repeat(48001)}`];
  const plainIn = PLAIN.filter((p) => !refusedBySql(connect(A, SA2, p), /fo_calendar_connection_token_check/));
  ok("FO-3s1 DW2 fail: a token column holding plain tokens, a look-alike or an over-long value is refused by the check", plainIn.length === 0, plainIn.map((p) => p.slice(0, 40)));
  ok("FO-3s1 DW2 fail: an update to plain text is refused too", refusedBySql(`update fo_calendar_connection set token_credential = 'plain-refresh-token' where id = '${CA}'`, /fo_calendar_connection_token_check/));
  const registry = registryFindings({ schemas: readdirSync(join(STUDIO, "prisma", "schema")).map((f) => readFileSync(join(STUDIO, "prisma", "schema", f), "utf8")) });
  ok("FO-3s1 DW2 pass (PF-8s): fo_calendar_connection.token_credential is in the sealed-store registry and the registry holds", registry.length === 0 && STORES.some((s) => s.table === "fo_calendar_connection" && s.column === "token_credential"), registry);
  const pg = (await import("pg")).default;
  const reader = new pg.Client({ connectionString: urlOf(DB) }); await reader.connect();
  const proof = await sealedCheckFindings(reader, STORES.filter((s) => s.table === "fo_calendar_connection")); await reader.end();
  ok("FO-3s1 DW2 pass (PF-8s's proof on the migrated database): the column's CHECK refuses every unsealed value and admits sb1 and fake1", proof.length === 0, proof);

  // List and event shapes.
  const listBad = ["'{\"\"}'", "'{\"a b\"}'", "'{primary,primary}'", "array_fill('x'::text, array[101])", "null", "'{{a},{b}}'"].filter((v) => !refusedBySql(`update fo_calendar_connection set busy_calendar_ids = ${v} where id = '${CA}'`, /fo_calendar_connection_lists_check/));
  ok("FO-3s1 fail: a blank, spaced, repeated, nested or NULL calendar list, or one over 100, is refused", listBad.length === 0, listBad);
  ok("FO-3s1 pass: the person ticks other calendars and picks the booking one", (sql(`update fo_calendar_connection set busy_calendar_ids = '{primary}', booking_calendar_id = 'primary' where id = '${CA}'`), sql(`select booking_calendar_id from fo_calendar_connection where id = '${CA}'`) === "primary"));
  ok("FO-3s1 fail: a booking calendar id with a space or a line break is refused", refusedBySql(`update fo_calendar_connection set booking_calendar_id = E'a\\nb' where id = '${CA}'`, /booking_calendar_check/));

  const event = (f: string, b: string, host: string, conn: string, extra = "") => `insert into fo_calendar_event (firm_id, booking_id, host_staff_id, connection_id${extra ? ", state, external_event_id" : ""}) values ('${f}', '${b}', '${host}', '${conn}'${extra}) returning id`;
  // DW5
  ok("FO-3s1 DW5 fail: an event pointing at another firm's booking is refused by the composite key", refusedBySql(event(A, BB, SA, CA), /fo_calendar_event_firm_id_booking_id_fkey/));
  ok("FO-3s1 DW5 fail: an event on another firm's connection is refused by the composite key", refusedBySql(event(A, BA, SA, CB), /fo_calendar_event_firm_id_connection_id_host_staff_id_fkey/));
  const CA2 = sql(connect(A, SA2, real.seal({ firmId: A, personId: SA2, purpose: "calendar" }, tokens)));
  ok("FO-3s1 fail: an event for one host written to another person's connection is refused", refusedBySql(event(A, BA, SA, CA2), /fo_calendar_event_firm_id_connection_id_host_staff_id_fkey/));
  const EA = sql(event(A, BA, SA, CA));
  ok("FO-3s1 DW5 pass: the firm's own booking, host and connection: stored PENDING with 0 attempts and SEQUENCE 0", sql(`select state || ' ' || attempts || ' ' || sequence from fo_calendar_event where id = '${EA}'`) === "PENDING 0 0");
  ok("FO-3s1 fail: a second event for the same booking and host is refused", refusedBySql(event(A, BA, SA, CA), /fo_calendar_event_firm_id_booking_id_host_staff_id_key/));
  ok("FO-3s1 fail: WRITTEN without the provider's id, a negative SEQUENCE or attempts are refused",
    refusedBySql(`update fo_calendar_event set state = 'WRITTEN' where id = '${EA}'`, /fo_calendar_event_written_check/)
    && refusedBySql(`update fo_calendar_event set sequence = -1 where id = '${EA}'`, /fo_calendar_event_counts_check/)
    && refusedBySql(`update fo_calendar_event set attempts = -1 where id = '${EA}'`, /fo_calendar_event_counts_check/));
  ok("FO-3s1 pass: WRITTEN with its id and the next SEQUENCE", (sql(`update fo_calendar_event set state = 'WRITTEN', external_event_id = 'samplegoogleid0123', sequence = 1, attempts = 1 where id = '${EA}'`), sql(`select state from fo_calendar_event where id = '${EA}'`) === "WRITTEN"));
  ok("FO-3s1 fail (review nit 1): the connection cannot be removed while its event is kept", refusedBySql(`delete from fo_calendar_connection where id = '${CA}'`, /fo_calendar_event_firm_id_connection_id_host_staff_id_fkey/));
  ok("FO-3s1 fail (review nit 1): nor the booking, nor the host (the database refuses; another rule may answer first)", refusedBySql(`delete from fo_booking where id = '${BA}'`, /ERROR/) && refusedBySql(`delete from platform_staff where id = '${SA}'`, /ERROR/));
  // Round 2 nit 6: which key refuses first is the database's choice, so the event's own keys are read by name.
  const eventKeys = sql(`select string_agg(conname || ':' || confdeltype::text, ',' order by conname) from pg_constraint where conrelid = 'fo_calendar_event'::regclass and contype = 'f'`);
  ok("FO-3s1 pass (round 2 nit 6): the event's three keys (booking, host, the host's connection) each refuse a delete (RESTRICT)", eventKeys === "fo_calendar_event_firm_id_booking_id_fkey:r,fo_calendar_event_firm_id_connection_id_host_staff_id_fkey:r,fo_calendar_event_firm_id_host_staff_id_fkey:r", eventKeys);
  const BA2 = booking(A, SA);
  ok("FO-3s1 fail (break m2): a second booking's event with the same provider id on the same connection is refused", refusedBySql(event(A, BA2, SA, CA, `, 'WRITTEN', 'samplegoogleid0123'`), /fo_calendar_event_connection_id_external_event_id_key/));
  ok("FO-3s1 pass (break m2): another provider id for the second booking is stored", !!sql(event(A, BA2, SA, CA, `, 'WRITTEN', 'samplegoogleid0456'`)));
  sql(event(B, BB, SB, CB));

  // DW4: PF-12's wall, as the app's data role.
  const wallName = sql(`select pg_get_functiondef('platform_session_firm'::regproc)`).match(/current_setting\('([^']+)'/)?.[1] ?? "app.firm_id";
  const seen = (f: string | null, t: string) => sql(`begin; set local role xr_data; ${f ? `select set_config('${wallName}', '${f}', true);` : ""} select count(*) from ${t}; commit`).split("\n").filter((l) => /^\d+$/.test(l)).at(-1);
  ok("FO-3s1 DW4 pass: firm A's session sees its own two connections and two events", seen(A, "fo_calendar_connection") === "2" && seen(A, "fo_calendar_event") === "2", { c: seen(A, "fo_calendar_connection"), e: seen(A, "fo_calendar_event") });
  ok("FO-3s1 DW4 fail: firm A's connection is invisible under firm B's app.firm_id",
    sql(`begin; set local role xr_data; select set_config('${wallName}', '${B}', true); select count(*) from fo_calendar_connection where firm_id = '${A}'; commit`).split("\n").at(-1) === "0" && seen(B, "fo_calendar_connection") === "1");
  ok("FO-3s1 DW4 fail: with no firm the app's data role reads nothing", seen(null, "fo_calendar_connection") === "0" && seen(null, "fo_calendar_event") === "0");
  const SA3 = staff(A);
  ok("FO-3s1 DW4 fail (review nit 1): under firm B, writing firm A's row for a person with no connection is refused by the wall", refusedBySql(`begin; set local role xr_data; select set_config('${wallName}', '${B}', true); ${connect(A, SA3, sealedA)}; commit`, /row-level security/i));
  ok("FO-3s1 DW4 pass: the same row under firm A's own session is stored", !!sql(`begin; set local role xr_data; select set_config('${wallName}', '${A}', true); ${connect(A, SA3, real.seal({ firmId: A, personId: SA3, purpose: "calendar" }, tokens))}; commit`).split("\n").find((l) => /^[0-9a-f-]{36}$/.test(l)));

  // DW6: the stamp and the rollback (P-600 (d), rev 16.7).
  const stamp = OWN.slice(0, 14), before = ALL.slice(0, own);
  ok("FO-3s1 DW6 pass: the stamp is later than every migration before it and unique", before.every((x) => x.slice(0, 14) < stamp) && ALL.filter((x) => x.slice(0, 14) === stamp).length === 1, { OWN, prev: before.at(-1) });
  const RB = join(MIG, OWN, "rollback.sql");
  ok("FO-3s1 DW6 pass: the rollback names its own folder as found on disk (a re-stamp that leaves the old name fails here)", existsSync(RB) && readFileSync(RB, "utf8").includes(`'${OWN}'`));
  sql(`create table if not exists "_prisma_migrations" (migration_name text); insert into "_prisma_migrations" (migration_name) values ('${OWN}')`);
  const rolled = psqlFile(RB, true);
  const left = sql(`select (select count(*) from pg_class where relname like 'fo_calendar%' and relkind = 'r') + (select count(*) from pg_proc where proname in ('fo_booking_calendar_id_ok', 'fo_booking_calendar_ids_ok')) + (select count(*) from pg_type where typname like 'FoCalendar%')`);
  ok("FO-3s1 DW6 pass: the rollback runs in one transaction, drops both tables, both functions and the three types, and clears its own row",
    rolled && left === "0" && sql(`select count(*) from "_prisma_migrations" where migration_name = '${OWN}'`) === "0", { rolled, left });
  ok("FO-3s1 DW6 pass: after the rollback the migration applies again", psqlFile(join(MIG, OWN, "migration.sql")) && sql(`select count(*) from information_schema.tables where table_name like 'fo_calendar%'`) === "2");
  ok("FO-3s1 DW6 fail: applied twice it is refused (it is not silently re-run)", !psqlFile(join(MIG, OWN, "migration.sql"), true));
  const later = ALL.slice(own + 1);
  let laterOk = true;
  for (const d of later) laterOk = laterOk && psqlFile(join(MIG, d, "migration.sql"));
  ok(`FO-3s1 pass (rev 16.7): the ${later.length} later migration(s) apply on top of it`, laterOk);
} catch (e) {
  ok("FO-3s1: the suite ran to its end", false, String((e as { stderr?: unknown }).stderr ?? e).slice(0, 300));
} finally {
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the next run's drop */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
