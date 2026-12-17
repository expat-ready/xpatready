// FO-3s6 (R1.43; concept screens/FO-3s6/concept-draft.md BR-1..BR-4, challenge B1, M1, M2): the Google calendar adapter
// (FO-3s2) bound on a server off `local` (calendar/adapter.ts makeCalendarBinding), and a permission unticked on Google's
// page named as its own outcome. Google's token and calendar-list answers are recorded shapes served in process (the field
// names of google-auth-library 11.3.4 and @googleapis/calendar 20.2.0, as check_fo3s2): no network, no Google account, no
// secret, no model call (US$0). A scratch database (every migration), dropped at the end. Each Done-when line, a pass and a fail:
//   1  env test + Google pair + key ring + https STUDIO_PUBLIC_URL → a GoogleCalendarAdapter, providers ["GOOGLE"], redirect =
//      that origin + the callback path; STUDIO_PUBLIC_URL unset, http or unreadable off local → NOT_BOUND (never a localhost
//      redirect); the pair without the ring (or half a pair) → NOT_BOUND
//   2  env production with no Google pair → NOT_BOUND; the fake is never returned off local
//   3  a recorded token reply missing calendar.events → callback 303 to /account/calendar?calendar=partial, no
//      fo_calendar_connection row; full scopes → connected, one row
//   4  off local the stored token is AES-GCM ciphertext from the key ring (sb1.v…), never the fake box's, and opens only with that ring
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo3s6_google_binding.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fakeAudit, type AuditPort } from "../ports/audit.ts";
import { systemClock } from "../ports/clock.ts";
import type { StaffContext } from "../ports/staff.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo3s6_${process.pid}`, DB_URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [DB_URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = DB_URL;

const { makeCalendarBinding, NOT_BOUND, CALENDAR_CALLBACK_PATH } = await import("../api/src/front-office/calendar/adapter.ts");
const { GoogleCalendarAdapter, GOOGLE_CALENDAR_SCOPES } = await import("../api/src/front-office/calendar/google.adapter.ts");
const { CalendarConnections, ownerOf } = await import("../api/src/front-office/calendar/connections.ts");
const { MyCalendar, CalendarCallbackController, SIGNIN_COOKIE } = await import("../api/src/front-office/calendar/routes.ts");
const { Secret } = await import("../api/src/platform/config/secret.ts");
const { aesGcmSecretBox } = await import("../api/src/platform/secret-box/aes-gcm.ts");
type FetchLike = import("../api/src/platform/oauth/oauth.ts").FetchLike;

const ringOf = (b64: string) => ({ current: 1, keys: new Map([[1, new Secret("PLATFORM_SECRET_BOX_KEYS v1", b64)]]) });
const RING = ringOf(Buffer.alloc(32, 11).toString("base64")), OTHER_RING = ringOf(Buffer.alloc(32, 13).toString("base64"));
const GOOGLE = { clientId: "123456789012-samplefo3s6client.apps.googleusercontent.com", clientSecret: new Secret("PLATFORM_GOOGLE_CLIENT_SECRET", "sample-client-secret-fo3s6-0123456789") };
const ORIGIN = "https://staging.sample.example";
const HTTPS = { STUDIO_PUBLIC_URL: `${ORIGIN}/` } as NodeJS.ProcessEnv;
const LOCAL_URL = "http://localhost:4400";

/** Google as recorded shapes: the token endpoint (the scopes it grants are set per test) and calendarList. */
function googleStandIn() {
  let granted = GOOGLE_CALENDAR_SCOPES.join(" "), n = 0;
  const tokenBodies: URLSearchParams[] = [];
  const reply = (status: number, data: unknown) => ({ status, json: async () => data, text: async () => JSON.stringify(data) });
  const f: FetchLike = async (url, init) => {
    if (url === "https://oauth2.googleapis.com/token") {
      tokenBodies.push(new URLSearchParams(init.body ?? ""));
      n++;
      return reply(200, { access_token: `ya29.sample-access-fo3s6-${n}`, refresh_token: `1//sample-refresh-fo3s6-${n}`, expires_in: 3599, scope: granted, token_type: "Bearer" });
    }
    if (url.startsWith("https://www.googleapis.com/calendar/v3/users/me/calendarList")) return reply(200, { items: [{ id: "host@sample.example", summary: "My calendar (Sample)", primary: true, accessRole: "owner" }] });
    return reply(404, { error: "not recorded" });
  };
  return { f, tokenBodies, grant: (scopes: readonly string[]) => { granted = scopes.join(" "); } };
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DB_URL, options: "-c TimeZone=UTC" }) });
try {
  // ------------------------------------------------------------------------------------------------ 1 and 2: binding
  const bound = makeCalendarBinding({ environment: "test", ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: HTTPS });
  const auth = bound.port ? new URL((await bound.port.authUrl("GOOGLE", { firm_id: "00000000-0000-4000-8000-00000000f306", staff_id: "00000000-0000-4000-8000-00000000a306" })).url) : null;
  ok("FO-3s6 (1) pass: env test with the pair, the ring and an https address binds the Google adapter, providers [GOOGLE], no fake",
    bound.port instanceof GoogleCalendarAdapter && JSON.stringify(bound.providers) === '["GOOGLE"]' && bound.fake === null && bound.notReady === null && !!bound.signinKey && bound.origin === ORIGIN, { providers: bound.providers, notReady: bound.notReady, origin: bound.origin });
  ok("FO-3s6 (1) pass: the redirect Google is sent is that origin + the callback path, exactly",
    auth?.origin === "https://accounts.google.com" && auth.searchParams.get("redirect_uri") === `${ORIGIN}/api/public/calendar/callback` && auth.searchParams.get("client_id") === GOOGLE.clientId, auth?.searchParams.get("redirect_uri"));
  const routesSrc = readFileSync(join(STUDIO, "api", "src", "front-office", "calendar", "routes.ts"), "utf8");
  ok("FO-3s6 (1): the callback path is the controller's own route (api/public/calendar + callback)",
    CALENDAR_CALLBACK_PATH === "/api/public/calendar/callback" && routesSrc.includes('@Controller("api/public/calendar")') && /@Get\("callback"\) async callback/.test(routesSrc));

  const offs: [string, Parameters<typeof makeCalendarBinding>[0]][] = [
    ["STUDIO_PUBLIC_URL unset", { environment: "test", ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: {} as NodeJS.ProcessEnv }],
    ["STUDIO_PUBLIC_URL http", { environment: "test", ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: { STUDIO_PUBLIC_URL: "http://staging.sample.example" } as NodeJS.ProcessEnv }],
    ["STUDIO_PUBLIC_URL http localhost", { environment: "test", ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: { STUDIO_PUBLIC_URL: LOCAL_URL } as NodeJS.ProcessEnv }],
    ["STUDIO_PUBLIC_URL https localhost (review r1 Nit 1)", { environment: "test", ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: { STUDIO_PUBLIC_URL: "https://localhost:4400" } as NodeJS.ProcessEnv }],
    ["STUDIO_PUBLIC_URL https 127.0.0.1", { environment: "test", ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: { STUDIO_PUBLIC_URL: "https://127.0.0.1" } as NodeJS.ProcessEnv }],
    ["STUDIO_PUBLIC_URL https [::1]", { environment: "test", ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: { STUDIO_PUBLIC_URL: "https://[::1]:8443" } as NodeJS.ProcessEnv }],
    ["STUDIO_PUBLIC_URL https 0 (break r1 m1)", { environment: "test", ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: { STUDIO_PUBLIC_URL: "https://0" } as NodeJS.ProcessEnv }],
    ["STUDIO_PUBLIC_URL https wildcard host", { environment: "test", ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: { STUDIO_PUBLIC_URL: "https://*.x" } as NodeJS.ProcessEnv }],
    ["STUDIO_PUBLIC_URL with a user part naming another host", { environment: "test", ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: { STUDIO_PUBLIC_URL: "https://staging.x%2F@evil.example" } as NodeJS.ProcessEnv }],
    ["STUDIO_PUBLIC_URL https public IP", { environment: "test", ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: { STUDIO_PUBLIC_URL: "https://203.0.113.7" } as NodeJS.ProcessEnv }],
    ["STUDIO_PUBLIC_URL not an address", { environment: "test", ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: { STUDIO_PUBLIC_URL: "staging" } as NodeJS.ProcessEnv }],
    ["pair without the ring", { environment: "test", ring: null, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: HTTPS }],
    ["client id without the secret", { environment: "test", ring: RING, appUrl: LOCAL_URL, google: { clientId: GOOGLE.clientId, clientSecret: null }, publicEnv: HTTPS }],
    ["no environment", { environment: undefined, ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: HTTPS }],
  ];
  for (const [what, s] of offs) {
    const b = makeCalendarBinding(s);
    ok(`FO-3s6 (1) fail: ${what} → NOT_BOUND (no port, no box, no fake, no provider, no origin)`, b.port === null && b.box === null && b.fake === null && b.providers.length === 0 && b.notReady === NOT_BOUND && b.origin === null, { notReady: b.notReady, origin: b.origin });
  }

  const prodOff = makeCalendarBinding({ environment: "production", ring: RING, appUrl: LOCAL_URL, google: { clientId: null, clientSecret: null }, publicEnv: HTTPS });
  const prodNone = makeCalendarBinding({ environment: "production", ring: RING, appUrl: LOCAL_URL, publicEnv: HTTPS });
  const cloud = ["https://d111111abcdef8.cloudfront.net", "https://xr-staging-lb-123456789.ca-central-1.elb.amazonaws.com", "https://staging.expatready.com/", "https://XN--BCHER-KVA.example"].map((u) => makeCalendarBinding({ environment: "test", ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: { STUDIO_PUBLIC_URL: u } as NodeJS.ProcessEnv }));
  ok("FO-3s6 (1) pass (break r1 m1): the stack's real address kinds bind (CloudFront, load balancer, domain, punycode)", cloud.every((b) => b.port instanceof GoogleCalendarAdapter), cloud.map((b) => b.origin));
  ok("FO-3s6 (2) fail: production with no Google pair → NOT_BOUND (unset pair, or no pair handed over)", [prodOff, prodNone].every((b) => b.port === null && b.notReady === NOT_BOUND && b.providers.length === 0));
  const prodOn = makeCalendarBinding({ environment: "production", ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: HTTPS });
  ok("FO-3s6 (2) pass: production with the pair, the ring and an https address binds Google (the pair is the founder's step, after PF-19gg)", prodOn.port instanceof GoogleCalendarAdapter && prodOn.fake === null);
  ok("FO-3s6 (2): the fake is never returned off local (every binding above: fake null, port null or the Google adapter)",
    [bound, prodOff, prodNone, prodOn, ...offs.map(([, s]) => makeCalendarBinding(s))].every((b) => b.fake === null && (b.port === null || b.port instanceof GoogleCalendarAdapter)));
  const local = makeCalendarBinding({ environment: "local", ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: HTTPS });
  ok("FO-3s6 (2): a local copy keeps the fake and its stand-in pages, Google's pair or not (unchanged)", local.fake !== null && !(local.port instanceof GoogleCalendarAdapter) && local.origin === LOCAL_URL);

  // ----------------------------------------------------------------------------------------- 3 and 4: callback, sealing
  const firm = await db.platformFirm.create({ data: { key: "fo3s6-a", operatingName: "Sample fo3s6", countryCode: "CA", status: "ACTIVE", contactEmail: "fo3s6@firm.example" } });
  const host = await db.platformStaff.create({ data: { firmId: firm.id, email: "host@staff.example", displayName: "Sample host" } });
  const g = googleStandIn();
  const b = makeCalendarBinding({ environment: "test", ring: RING, appUrl: LOCAL_URL, google: GOOGLE, publicEnv: HTTPS, fetch: g.f });
  const connections = new CalendarConnections({ db, calendar: b.port!, box: b.box!, clock: systemClock, audit: fakeAudit() as AuditPort<never>, warn: () => undefined });
  const my = new MyCalendar(() => ({ port: b.port, connections, providers: b.providers, notReady: b.notReady, signinKey: b.signinKey }));
  const callbackRoute = new CalendarCallbackController(my);
  const ctx: StaffContext = { staffId: host.id, firmId: firm.id, firmKey: firm.key, roles: ["OWNER"], keys: [], duties: [], authTime: Date.now(), via: "cognito" };
  /** Connect → Google's page → back: the browser carries the sign-in cookie the connect route set. */
  const signIn = async () => {
    const state = new URL((await my.connectUrl(ctx, "google", {})).url).searchParams.get("state") ?? "";
    const out: { status?: number; to?: string } = {};
    await callbackRoute.callback({ headers: { cookie: `${SIGNIN_COOKIE}=${encodeURIComponent(my.mark(state))}` }, secure: true }, { code: `4/sample-code-${state.slice(0, 8)}`, state },
      { redirect: (status: number, to: string) => { out.status = status; out.to = to; }, setHeader: () => undefined });
    return out;
  };
  const rows = () => db.foCalendarConnection.count({ where: { firmId: firm.id, staffId: host.id } });

  g.grant(GOOGLE_CALENDAR_SCOPES.filter((s) => !s.endsWith("/calendar.events")));
  const partial = await signIn();
  ok("FO-3s6 (3) fail: Google's reply without calendar.events → 303 to /account/calendar?calendar=partial&missing=events (CONNECT-PARTIAL-GRANT names it), no connection row",
    partial.status === 303 && partial.to === "/account/calendar?calendar=partial&missing=events" && (await rows()) === 0, { partial, rows: await rows() });
  ok("FO-3s6 (3): the token request carried the https redirect, never a localhost one", g.tokenBodies.at(-1)?.get("redirect_uri") === `${ORIGIN}/api/public/calendar/callback`);

  // CONNECT-PARTIAL-GRANT: Google's granular page with no box ticked answers access_denied: the page is told to say "tick
  // every box" with Try again (no-permission), never "the sign-in was not finished"; two boxes unticked are both named.
  const startState = async () => new URL((await my.connectUrl(ctx, "google", {})).url).searchParams.get("state") ?? "";
  const sNone = await startState(), none: { status?: number; to?: string } = {};
  await callbackRoute.callback({ headers: { cookie: `${SIGNIN_COOKIE}=${encodeURIComponent(my.mark(sNone))}` }, secure: true }, { error: "access_denied", state: sNone },
    { redirect: (status: number, to: string) => { none.status = status; none.to = to; }, setHeader: () => undefined });
  ok("CONNECT-PARTIAL-GRANT fail: nothing ticked (access_denied) → 303 to /account/calendar?calendar=no-permission, no connection row",
    none.status === 303 && none.to === "/account/calendar?calendar=no-permission" && (await rows()) === 0, { none, rows: await rows() });
  g.grant(GOOGLE_CALENDAR_SCOPES.filter((s) => s.endsWith("/calendar.events")));
  const two = await signIn();
  ok("CONNECT-PARTIAL-GRANT fail: only events ticked → partial naming busy and calendars, no connection row",
    two.to === "/account/calendar?calendar=partial&missing=busy,calendars" && (await rows()) === 0, { two, rows: await rows() });

  g.grant(GOOGLE_CALENDAR_SCOPES);
  const full = await signIn();   // the 3rd token exchange (partial, events only, this one): its refresh token ends -3
  ok("FO-3s6 (3) pass: every permission allowed → 303 to ?calendar=connected, one connection row", full.status === 303 && full.to === "/account/calendar?calendar=connected" && (await rows()) === 1, { full, rows: await rows() });

  const row = await db.foCalendarConnection.findFirstOrThrow({ where: { firmId: firm.id, staffId: host.id } });
  const sealed = row.tokenCredential;
  const opened = (() => { try { return aesGcmSecretBox(RING).open(ownerOf(firm.id, host.id), sealed); } catch { return null; } })();
  ok("FO-3s6 (4) pass: the stored token is the ring's AES-GCM ciphertext (sb1.v1.…), holding no token in clear, and opens with that ring",
    /^sb1\.v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(sealed) && !/sample-(access|refresh)/.test(sealed) && !!opened && opened.includes("1//sample-refresh-fo3s6-3"), sealed.slice(0, 12));
  const otherOpens = (() => { try { aesGcmSecretBox(OTHER_RING).open(ownerOf(firm.id, host.id), sealed); return true; } catch { return false; } })();
  ok("FO-3s6 (4) fail: never the fake box's (fake1.…), and another key ring cannot open it", !sealed.startsWith("fake1.") && !otherOpens);
} finally {
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* next run drops it */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
