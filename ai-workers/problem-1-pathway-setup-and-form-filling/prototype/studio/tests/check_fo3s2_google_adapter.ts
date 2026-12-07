// FO-3s2 (R1.43; BACKLOG row FO-3s2 with Amendment A; AG-4-40, AG-4-41, AG-4-42, AG-4-43, AG-4-29, AG-16-16): the shared
// OAuth helper (api/src/platform/oauth/oauth.ts) and CalendarPort's Google adapter (api/src/front-office/calendar/
// google.adapter.ts), against Google's answers as recorded shapes, served in process by `googleStandIn` below: the
// token endpoint (authorization_code with PKCE, refresh_token, invalid_grant) and Calendar v3's freeBusy,
// users/me/calendarList and calendars/{id}/events, in the field names Google's own packages document (@googleapis/
// calendar 20.2.0, google-auth-library 11.3.4). No network, no Google account, no secret (US$0). Each Done-when line with
// a pass and a fail:
//   DW1 a forged state → refused, nothing stored (no token request made)
//   DW2 a reused authorisation code → refused
//   DW3 busy over two ticked calendars returns both blocks and drops all titles
//   DW4 an all-day event marked free does not block
//   DW5 insert then patch then delete hit the right calendar with SEQUENCE kept
//   DW6 "token revoked" → FAILED, a 5-second timeout → DEGRADED
//   DW7 a Meet link is returned only when chosen
//   DW8 no token appears in any log line (PF-23's scanner over the lines written while the adapter ran)
//   DW9 (manual, in the PR) one sandbox proof with the Google test account: not here
//   plus: CalendarPort's contract, run by the fake and by the adapter; the least scopes; PKCE S256; one PKCE and state
//   implementation (Amendment A, a grep test); refresh before expiry and once on 401, the new tokens handed back.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo3s2_google_adapter.ts
import { createHash, randomBytes } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { Secret } from "../api/src/platform/config/secret.ts";
import { loadPlatformConfig } from "../api/src/platform/config/settings.ts";
import { aesGcmSecretBox } from "../api/src/platform/secret-box/aes-gcm.ts";
import { GOOGLE_CALENDAR_SCOPES, GoogleCalendarAdapter } from "../api/src/front-office/calendar/google.adapter.ts";
import { JsonLog, useLog } from "../api/src/platform/observability/log.ts";
import { redact, redactText, safeError } from "../api/src/platform/observability/redact.ts";
import { scanText } from "../api/src/platform/observability/scan-logs.ts";
import { memoryNonces, oauthState, OAuthRefused, pkcePair } from "../api/src/platform/oauth/oauth.ts";
import { CalendarRefused, type CalendarConn, type CalendarEventInput, type CalendarTokens } from "../ports/calendar.port.ts";
import { calendarPortContract, type CalendarHarness } from "../ports/contracts/calendar-port.contract.ts";
import { runContract } from "../ports/contracts/contract.ts";
import { fakeCalendar } from "../ports/fakes/calendar.fake.ts";

const STUDIO = join(import.meta.dirname, "..");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const refusedAs = async (f: () => unknown, code: string) => { try { await f(); return "nothing"; } catch (e) { return e instanceof CalendarRefused || e instanceof OAuthRefused ? (e.code === code ? true : e.code) : String(e); } };

// Every log line written while the adapter runs (DW8).
const lines: string[] = [];
useLog(new JsonLog((l) => { lines.push(l); }));

// ------------------------------------------------------------------------------------------ Google, as recorded shapes
const CLIENT_ID = "123456789012-sampleclientidfo3s2.apps.googleusercontent.com", CLIENT_SECRET = "sample-client-secret-fo3s2-0123456789";
const REDIRECT = "http://localhost:4400/api/front-office/me/calendar/callback";
type Held = { calendarId: string; id: string; sequence: number; title: string; body: Record<string, unknown>; meet?: string; meetRequest?: string };
type Req = { method: string; url: string; headers: Record<string, string>; body?: string };

function googleStandIn() {
  const codes = new Map<string, { challenge: string; used: boolean; scope: string }>();
  const access = new Set<string>(), refresh = new Set<string>();
  const busyBy = new Map<string, { start: string; end: string; title?: string; free?: boolean }[]>();
  const events = new Map<string, Held>();
  const requests: Req[] = [];
  let leak = false;
  let mode: "ok" | "revoked" | "stalled" = "ok", n = 0, grantScope: string | null = null, tokenFields: Record<string, unknown> = {};
  const reply = (status: number, data?: unknown) => ({ status, json: async () => (data === undefined ? Promise.reject(new Error("no body")) : data), text: async () => JSON.stringify(data ?? "") });
  const newAccess = () => { const t = `ya29.sample-access-${++n}-${randomBytes(6).toString("hex")}`; access.add(t); return t; };

  async function fetchLike(url: string, init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal }) {
    requests.push({ method: init.method, url, headers: init.headers, body: init.body });
    // Google not answering: the reply waits for the caller's time limit (a held timer keeps the process alive meanwhile:
    // AbortSignal.timeout's own timer does not).
    if (mode === "stalled") return new Promise<never>((_, reject) => { const hold = setTimeout(() => reject(new Error("stand-in: no time limit")), 30_000); init.signal?.addEventListener("abort", () => { clearTimeout(hold); reject(new DOMException("The operation was aborted due to timeout", "TimeoutError")); }); });
    const u = new URL(url);
    if (u.host === "oauth2.googleapis.com" && u.pathname === "/token") {
      const f = new URLSearchParams(init.body ?? "");
      if (f.get("client_id") !== CLIENT_ID || f.get("client_secret") !== CLIENT_SECRET) return reply(401, { error: "invalid_client" });
      if (f.get("grant_type") === "authorization_code") {
        const c = codes.get(f.get("code") ?? "");
        const verifier = f.get("code_verifier") ?? "";
        if (!c || c.used || f.get("redirect_uri") !== REDIRECT || createHash("sha256").update(verifier).digest("base64url") !== c.challenge) { if (c) c.used = true; return reply(400, { error: "invalid_grant", error_description: "Bad Request" }); }
        c.used = true;
        const r = `1//sample-refresh-${++n}-${randomBytes(8).toString("hex")}`; refresh.add(r);
        return reply(200, { access_token: newAccess(), expires_in: 3599, refresh_token: r, scope: grantScope ?? c.scope, token_type: "Bearer", ...tokenFields });
      }
      if (f.get("grant_type") === "refresh_token") {
        if (mode === "revoked" || !refresh.has(f.get("refresh_token") ?? "")) return reply(400, { error: "invalid_grant", error_description: "Token has been expired or revoked." });
        return reply(200, { access_token: newAccess(), expires_in: 3599, scope: GOOGLE_CALENDAR_SCOPES.join(" "), token_type: "Bearer" });
      }
      return reply(400, { error: "unsupported_grant_type" });
    }
    if (u.host !== "www.googleapis.com") return reply(404, {});
    const bearer = /^Bearer (.+)$/.exec(init.headers.authorization ?? "")?.[1] ?? "";
    if (mode === "revoked" || !access.has(bearer)) return reply(401, { error: { code: 401, message: "Request had invalid authentication credentials.", errors: [{ reason: "authError" }] } });
    const body = init.body ? JSON.parse(init.body) as Record<string, any> : {}; // eslint-disable-line @typescript-eslint/no-explicit-any -- the request as Google reads it
    if (init.method === "POST" && u.pathname === "/calendar/v3/freeBusy") {
      const from = Date.parse(body.timeMin), to = Date.parse(body.timeMax);
      const calendars: Record<string, unknown> = {};
      // Google: at most 50 calendars per question (FreeBusyRequest.calendarExpansionMax).
      if ((body.items as unknown[]).length > 50) return reply(400, { error: { code: 400, message: "Too many calendars requested", errors: [{ reason: "tooManyCalendarsRequested" }] } });
      for (const { id } of body.items as { id: string }[]) {
        const held = busyBy.get(id);
        calendars[id] = held ? { busy: held.filter((b) => !b.free && Date.parse(b.end) > from && Date.parse(b.start) < to).map((b) => ({ start: b.start, end: b.end, ...(leak ? { summary: b.title, location: "Sample place" } : {}) })) } : { errors: [{ domain: "global", reason: "notFound" }], busy: [] };
      }
      return reply(200, { kind: "calendar#freeBusy", timeMin: body.timeMin, timeMax: body.timeMax, calendars });
    }
    if (init.method === "GET" && u.pathname === "/calendar/v3/users/me/calendarList") {
      return reply(200, { kind: "calendar#calendarList", items: [
        { kind: "calendar#calendarListEntry", id: "host@example.com", summary: "Host (Sample)", primary: true, accessRole: "owner" },
        { kind: "calendar#calendarListEntry", id: "team@group.calendar.google.com", summary: "Team (Sample)", accessRole: "reader" },
      ] });
    }
    const ev = /^\/calendar\/v3\/calendars\/([^/]+)\/events(?:\/([^/]+))?$/.exec(u.pathname);
    if (ev) {
      const cal = decodeURIComponent(ev[1]!), id = ev[2] ? decodeURIComponent(ev[2]) : undefined, key = `${cal}\u0000${id}`;
      // Google's conference rules (Schema$CreateConferenceRequest.requestId, conferenceDataVersion): a createRequest with a
      // NEW requestId makes a new Meet; the same requestId as before is ignored; conferenceData null removes the Meet; a
      // patch without conferenceData keeps it.
      const v1 = u.searchParams.get("conferenceDataVersion") === "1", cr = body.conferenceData?.createRequest;
      const applyMeet = (h: Held) => {
        if (!v1) return;
        if (body.conferenceData === null) { delete h.meet; return; }
        if (cr?.conferenceSolutionKey?.type === "hangoutsMeet" && cr.requestId !== h.meetRequest) { h.meetRequest = cr.requestId; h.meet = `https://meet.google.com/abc-${randomBytes(2).toString("hex")}-${++n}`; }
      };
      const shape = (h: Held) => ({ kind: "calendar#event", id: h.id, status: "confirmed", summary: h.title, sequence: h.sequence, htmlLink: `https://www.google.com/calendar/event?eid=${h.id}`,
        ...(h.meet ? { hangoutLink: h.meet, conferenceData: { entryPoints: [{ entryPointType: "video", uri: h.meet }] } } : {}) });
      if (init.method === "POST" && !id) {
        const h: Held = { calendarId: cal, id: `sample${++n}event${randomBytes(3).toString("hex")}`, sequence: body.sequence ?? 0, title: body.summary, body };
        events.set(`${cal}\u0000${h.id}`, h);
        applyMeet(h);
        return reply(200, shape(h));
      }
      if (init.method === "PATCH" && id) {
        const h = events.get(key);
        if (!h) return reply(404, { error: { code: 404, message: "Not Found" } });
        Object.assign(h, { sequence: body.sequence ?? h.sequence, title: body.summary ?? h.title, body: { ...h.body, ...body } });
        applyMeet(h);
        return reply(200, shape(h));
      }
      if (init.method === "DELETE" && id) {
        if (!events.has(key)) return reply(410, { error: { code: 410, message: "Resource has been deleted" } });
        events.delete(key);
        return reply(204);
      }
    }
    return reply(404, { error: { code: 404, message: "Not Found" } });
  }

  return {
    fetch: fetchLike, requests, events, codes,
    /** Google's consent page: checks what Google checks, then gives a code bound to the challenge, back with the state. */
    consent(url: string) {
      const u = new URL(url), q = u.searchParams;
      if (u.origin + u.pathname !== "https://accounts.google.com/o/oauth2/v2/auth" || q.get("client_id") !== CLIENT_ID || q.get("redirect_uri") !== REDIRECT || q.get("response_type") !== "code" || q.get("code_challenge_method") !== "S256" || !q.get("code_challenge") || !q.get("state")) throw new Error("consent: not a request Google takes");
      const code = `4/0sample-code-${++n}-${randomBytes(6).toString("hex")}`;
      codes.set(code, { challenge: q.get("code_challenge")!, used: false, scope: q.get("scope")! });
      return { code, state: q.get("state")! };
    },
    setBusy(id: string, blocks: { start: string; end: string; title?: string; free?: boolean }[]) { busyBy.set(id, blocks); },
    revoke() { mode = "revoked"; }, stall() { mode = "stalled"; }, restore() { mode = "ok"; },
    grantOnly(scope: string | null) { grantScope = scope; },
    /** A reply carrying more than Google documents for freeBusy (a title, a place): the adapter must still keep times only. */
    leakTitles(on: boolean) { leak = on; },
    tokenExtra(f: Record<string, unknown>) { tokenFields = f; },
    expireAccess() { access.clear(); },
  };
}

// The real AES-256-GCM box (as the running app seals): an edited state never opens (the test box's base64 does not check).
const box = aesGcmSecretBox(loadPlatformConfig({ PLATFORM_ENVIRONMENT: "local", PLATFORM_SECRET_BOX_KEYS: `1:${randomBytes(32).toString("base64")}`, PLATFORM_SECRET_BOX_KEY_VERSION: "1" }).secretBox!);
function adapter(g: ReturnType<typeof googleStandIn>, over: { timeoutMs?: number; now?: () => number } = {}) {
  return new GoogleCalendarAdapter({ clientId: CLIENT_ID, clientSecret: new Secret("PLATFORM_GOOGLE_CLIENT_SECRET", CLIENT_SECRET), redirectUri: REDIRECT, box, fetch: g.fetch, timeoutMs: over.timeoutMs ?? 300, now: over.now });
}
const FIRM = "0c0c0c0c-0000-4000-8000-0000000f3502", STAFF = "0c0c0c0c-0000-4000-8000-0000000f3503";
async function connected(g: ReturnType<typeof googleStandIn>, a = adapter(g)): Promise<{ a: GoogleCalendarAdapter; conn: CalendarConn; seen: CalendarTokens[] }> {
  const { url } = await a.authUrl("GOOGLE", { firm_id: FIRM, staff_id: STAFF });
  const c = g.consent(url);
  const grant = await a.exchange(c.code, c.state);
  const seen: CalendarTokens[] = [];
  return { a, conn: { provider: "GOOGLE", tokens: grant.tokens, onTokens: (t) => { seen.push(t); } }, seen };
}
const ev = (over: Partial<CalendarEventInput> = {}): CalendarEventInput => ({ booking_id: "0c0c0c0c-0000-4000-8000-0000000f3504", title: "Free consultation — Client B (Sample)", start: "2027-01-05T15:00:00.000Z", end: "2027-01-05T15:30:00.000Z", time_zone: "America/Toronto", sequence: 0, open_url: "https://app.example/front-office/bookings/sample", meet: false, ...over });
const DAY = ["2027-01-05T00:00:00Z", "2027-01-06T00:00:00Z"] as const;

try {
  // ------------------------------------------------------------------------------------------------ consent and PKCE
  {
    const g = googleStandIn(), a = adapter(g);
    const { url } = await a.authUrl("GOOGLE", { firm_id: FIRM, staff_id: STAFF });
    const q = new URL(url).searchParams;
    ok("FO-3s2 pass (AG-4-40 §10): the consent asks for exactly the three least scopes: free/busy read, calendar list read, event write",
      q.get("scope") === "https://www.googleapis.com/auth/calendar.freebusy https://www.googleapis.com/auth/calendar.calendarlist.readonly https://www.googleapis.com/auth/calendar.events" && q.get("access_type") === "offline" && q.get("prompt") === "consent", q.get("scope"));
    ok("FO-3s2 pass (PKCE): an S256 challenge of 43 characters; the verifier is not in the link, the state is sealed", q.get("code_challenge_method") === "S256" && /^[A-Za-z0-9_-]{43}$/.test(q.get("code_challenge") ?? "") && /^[0-9a-f-]{36}\.[0-9a-f-]{36}\.sb1\.v1\./.test(q.get("state") ?? ""));
    const p = pkcePair();
    ok("FO-3s2 pass (RFC 7636): a verifier of 43-128 unreserved characters, its challenge its SHA-256 in base64url", /^[A-Za-z0-9_-]{43,128}$/.test(p.verifier) && p.challenge === createHash("sha256").update(p.verifier).digest("base64url"));
    ok("FO-3s2 fail: a Microsoft consent is refused by the Google adapter", (await refusedAs(() => a.authUrl("MICROSOFT", { firm_id: FIRM, staff_id: STAFF }), "PROVIDER_ERROR")) === true);

    // DW1
    const c = g.consent(url), sent = g.requests.length;
    const sealed = c.state.split(".").slice(2).join(".");
    const forged = [`${FIRM}.${STAFF}.${box.seal({ firmId: FIRM, personId: STAFF, purpose: "oauth-mailbox" }, "{}")}`, // another purpose
      `${FIRM}.0c0c0c0c-0000-4000-8000-0000000f3599.${sealed}`, // the state moved to another person
      `${c.state.slice(0, -2)}AA`, "forged", "", `${"a".repeat(5000)}`];
    const outcomes = [];
    for (const s of forged) outcomes.push(await refusedAs(() => a.exchange(c.code, s), "STATE_INVALID"));
    ok("FO-3s2 DW1 fail: a forged, edited, moved or other-purpose state is refused STATE_INVALID", outcomes.every((o) => o === true), outcomes);
    ok("FO-3s2 DW1 fail: nothing reached Google's token endpoint for any of them (nothing stored, the code unspent)", g.requests.length === sent && g.codes.get(c.code)?.used === false);
    const grant = await a.exchange(c.code, c.state);
    ok("FO-3s2 DW1 pass: the state it gave connects the person it named, with tokens and the granted scopes", grant.firm_id === FIRM && grant.staff_id === STAFF && grant.tokens.refresh_token.startsWith("1//") && grant.granted_scopes.length === 3);
    const tokenReq = g.requests.find((r) => r.url.endsWith("/token"));
    ok("FO-3s2 pass (PKCE): the exchange sent the verifier whose S256 is the challenge, with the client's secret, form-encoded", !!tokenReq && new URLSearchParams(tokenReq.body).get("code_verifier")!.length >= 43 && tokenReq.headers["content-type"] === "application/x-www-form-urlencoded");

    // DW2
    ok("FO-3s2 DW2 fail: the same code and state again is refused (the state is single use)", (await refusedAs(() => a.exchange(c.code, c.state), "STATE_INVALID")) === true);
    const { url: url2 } = await a.authUrl("GOOGLE", { firm_id: FIRM, staff_id: STAFF });
    const c2 = g.consent(url2);
    ok("FO-3s2 DW2 fail: the used code with a fresh state is refused CODE_USED (Google's invalid_grant)", (await refusedAs(() => a.exchange(c.code, c2.state), "CODE_USED")) === true);
    ok("FO-3s2 DW2 fail: that attempt spent the fresh state too (a refused try is never retried with the same link)", (await refusedAs(() => a.exchange(c2.code, c2.state), "STATE_INVALID")) === true);
    const { url: url2b } = await a.authUrl("GOOGLE", { firm_id: FIRM, staff_id: STAFF });
    const c2b = g.consent(url2b);
    ok("FO-3s2 DW2 pass: starting again (a new link, a new code) connects", !!(await a.exchange(c2b.code, c2b.state)).tokens.access_token);

    const late = adapter(g, { now: () => Date.now() + 11 * 60_000 });
    const { url: url3 } = await a.authUrl("GOOGLE", { firm_id: FIRM, staff_id: STAFF });
    const c3 = g.consent(url3);
    ok("FO-3s2 fail: a state older than 10 minutes is refused", (await refusedAs(() => late.exchange(c3.code, c3.state), "STATE_INVALID")) === true);
    g.grantOnly("https://www.googleapis.com/auth/calendar.freebusy");
    const { url: url4 } = await a.authUrl("GOOGLE", { firm_id: FIRM, staff_id: STAFF });
    const c4 = g.consent(url4);
    ok("FO-3s2 fail: a consent where the person unticked a scope is refused SCOPES_MISSING (never a half connection; FO-3s6 names it)", (await refusedAs(() => a.exchange(c4.code, c4.state), "SCOPES_MISSING")) === true);
    g.grantOnly(null);
    const st = oauthState(box, "calendar", { nonces: memoryNonces() });
    const s1 = st.issue({ provider: "GOOGLE", firmId: FIRM, staffId: STAFF, verifier: "v".repeat(43) });
    ok("FO-3s2 pass (helper): a state opens once for its purpose; the claims come back as sealed", st.take(s1).verifier === "v".repeat(43) && (() => { try { st.take(s1); return false; } catch (e) { return e instanceof OAuthRefused && e.code === "STATE_INVALID"; } })());
  }

  // --------------------------------------------------------------------------------------------- busy (DW3, DW4)
  {
    const g = googleStandIn(), { a, conn } = await connected(g);
    g.setBusy("host@example.com", [{ start: "2027-01-05T14:00:00Z", end: "2027-01-05T15:00:00Z", title: "Doctor (Sample private title)" }, { start: "2027-01-05T00:00:00Z", end: "2027-01-06T00:00:00Z", title: "Working from home", free: true }]);
    g.setBusy("team@group.calendar.google.com", [{ start: "2027-01-05T18:00:00Z", end: "2027-01-05T19:00:00Z", title: "Team offsite (Sample)" }]);
    const b = await a.busy(conn, ["host@example.com", "team@group.calendar.google.com"], ...DAY);
    ok("FO-3s2 DW3 pass: busy over two ticked calendars returns both blocks", b.length === 2 && b.some((x) => x.start === "2027-01-05T14:00:00Z") && b.some((x) => x.start === "2027-01-05T18:00:00Z"), b);
    ok("FO-3s2 DW3 fail: no title, place or other field crosses (start and end only)", b.every((x) => Object.keys(x).sort().join() === "end,start") && !JSON.stringify(b).includes("Sample"), b);
    g.leakTitles(true);
    const leaky = await a.busy(conn, ["host@example.com", "team@group.calendar.google.com"], ...DAY);
    g.leakTitles(false);
    ok("FO-3s2 DW3 fail: even a reply carrying titles and places gives times only (the adapter keeps start and end, nothing else)", leaky.length === 2 && leaky.every((x) => Object.keys(x).sort().join() === "end,start") && !JSON.stringify(leaky).includes("Sample"), leaky);
    const fb = g.requests.filter((r) => r.url.endsWith("/calendar/v3/freeBusy")).at(-1);
    ok("FO-3s2 DW3 pass: one freeBusy question over exactly the ticked calendars (no event list read)", !!fb && JSON.stringify(JSON.parse(fb.body!).items) === JSON.stringify([{ id: "host@example.com" }, { id: "team@group.calendar.google.com" }]) && !g.requests.some((r) => r.method === "GET" && /\/events/.test(r.url)));
    ok("FO-3s2 DW4 pass: the all-day event marked free does not block (only the two busy blocks)", !b.some((x) => x.start === "2027-01-05T00:00:00Z"));
    g.setBusy("host@example.com", [{ start: "2027-01-05T00:00:00Z", end: "2027-01-06T00:00:00Z", title: "Away all day" }]);
    const busyAllDay = await a.busy(conn, ["host@example.com"], ...DAY);
    ok("FO-3s2 DW4 fail: the same all-day event marked busy does block", busyAllDay.length === 1 && busyAllDay[0]!.start === "2027-01-05T00:00:00Z", busyAllDay);
    ok("FO-3s2 fail: a ticked calendar Google cannot read fails the read (never a silent free)", (await refusedAs(() => a.busy(conn, ["gone@group.calendar.google.com"], ...DAY), "PROVIDER_ERROR")) === true);
    ok("FO-3s2 fail: a reversed range or a calendar id with a space is refused before Google is asked", (await refusedAs(() => a.busy(conn, ["host@example.com"], DAY[1], DAY[0]), "PROVIDER_ERROR")) === true && (await refusedAs(() => a.busy(conn, ["a b"], ...DAY), "PROVIDER_ERROR")) === true);
    const many = Array.from({ length: 61 }, (_, i) => `c${i}@group.calendar.google.com`);
    for (const c of many) g.setBusy(c, []);
    g.setBusy(many[60]!, [{ start: "2027-01-05T18:00:00Z", end: "2027-01-05T19:00:00Z", title: "Late" }]);
    const before = g.requests.length, manyBusy = await a.busy(conn, many, ...DAY);
    const fbs = g.requests.slice(before).filter((r) => r.url.endsWith("/calendar/v3/freeBusy")).map((r) => JSON.parse(r.body!).items.length);
    ok("FO-3s2 pass: 61 ticked calendars are asked in groups of at most 50 (Google's limit) and the 61st's busy time is kept", JSON.stringify(fbs) === "[50,11]" && manyBusy.length === 1 && manyBusy[0]!.start === "2027-01-05T18:00:00Z", { fbs, manyBusy });
    const cals = await a.listCalendars(conn);
    ok("FO-3s2 pass: the calendar list names each calendar, the main one, and which can take bookings", cals.length === 2 && cals[0]!.primary && cals[0]!.can_write && !cals[1]!.can_write && cals[1]!.name === "Team (Sample)", cals);
  }

  // ----------------------------------------------------------------------------------------- events (DW5, DW7)
  {
    const g = googleStandIn(), { a, conn } = await connected(g);
    const w = await a.upsertEvent(conn, "bookings@group.calendar.google.com", ev());
    const ins = g.requests.at(-1)!;
    ok("FO-3s2 DW5 pass: the insert went to the booking calendar with SEQUENCE 0, carrying only what runs the meeting (no attendee)",
      ins.method === "POST" && ins.url.startsWith("https://www.googleapis.com/calendar/v3/calendars/bookings%40group.calendar.google.com/events?") && JSON.parse(ins.body!).sequence === 0
      && Object.keys(JSON.parse(ins.body!)).sort().join() === "description,end,sequence,start,summary" && JSON.parse(ins.body!).description === "Open in ExpatReady: https://app.example/front-office/bookings/sample", ins.body);
    const p = await a.upsertEvent(conn, "bookings@group.calendar.google.com", ev({ external_event_id: w.external_event_id, sequence: 1, start: "2027-01-05T16:00:00.000Z", end: "2027-01-05T16:30:00.000Z" }));
    const patch = g.requests.at(-1)!;
    ok("FO-3s2 DW5 pass: the patch went to the same event on the same calendar with SEQUENCE 1", patch.method === "PATCH" && patch.url.includes(`/calendars/bookings%40group.calendar.google.com/events/${w.external_event_id}?`) && p.external_event_id === w.external_event_id && g.events.get(`bookings@group.calendar.google.com\u0000${w.external_event_id}`)?.sequence === 1);
    await a.deleteEvent(conn, "bookings@group.calendar.google.com", w.external_event_id);
    ok("FO-3s2 DW5 pass: the delete removed it from that calendar", g.requests.at(-1)!.method === "DELETE" && g.events.size === 0);
    await a.deleteEvent(conn, "bookings@group.calendar.google.com", w.external_event_id);
    ok("FO-3s2 DW5 pass: deleting it again (Google: 410 Gone) is not an error", g.requests.at(-1)!.method === "DELETE");
    ok("FO-3s2 DW5 fail: a patch of an event no longer in the calendar is NOT_FOUND (never a new event made silently)", (await refusedAs(() => a.upsertEvent(conn, "bookings@group.calendar.google.com", ev({ external_event_id: w.external_event_id, sequence: 2 })), "NOT_FOUND")) === true && g.events.size === 0);
    ok("FO-3s2 DW5 fail: another calendar's events are untouched (each call names its own calendar)", (await a.upsertEvent(conn, "host@example.com", ev()), [...g.events.values()].every((h) => h.calendarId === "host@example.com")));
    // DW7
    const plain = await a.upsertEvent(conn, "host@example.com", ev({ booking_id: "0c0c0c0c-0000-4000-8000-0000000f3505" }));
    ok("FO-3s2 DW7 fail: no Meet link when the person's choice is not the calendar's meeting (none asked of Google)", plain.join_url === undefined && !JSON.parse(g.requests.at(-1)!.body!).conferenceData);
    const meet = await a.upsertEvent(conn, "host@example.com", ev({ booking_id: "0c0c0c0c-0000-4000-8000-0000000f3506", meet: true }));
    const mreq = JSON.parse(g.requests.at(-1)!.body!);
    ok("FO-3s2 DW7 pass: chosen, a Meet is asked for (conferenceDataVersion=1, hangoutsMeet, a fresh requestId) and its https link returned",
      typeof meet.join_url === "string" && meet.join_url.startsWith("https://meet.google.com/") && mreq.conferenceData.createRequest.conferenceSolutionKey.type === "hangoutsMeet" && /^[0-9a-f-]{36}$/.test(mreq.conferenceData.createRequest.requestId) && g.requests.at(-1)!.url.includes("conferenceDataVersion=1"), meet);
    // Review round 1 finding 1: a reschedule keeps the same Meet; Meet no longer chosen removes it; chosen again adds one.
    const moved = await a.upsertEvent(conn, "host@example.com", ev({ booking_id: "0c0c0c0c-0000-4000-8000-0000000f3506", external_event_id: meet.external_event_id, sequence: 1, start: "2027-01-05T17:00:00.000Z", end: "2027-01-05T17:30:00.000Z", meet: true }));
    const movedReq = JSON.parse(g.requests.at(-1)!.body!);
    ok("FO-3s2 DW7 pass: a patch of a Meet event (a reschedule) keeps the same Meet link, no new Meet asked for", moved.join_url === meet.join_url && movedReq.conferenceData === undefined && g.requests.at(-1)!.method === "PATCH", moved);
    const dropped = await a.upsertEvent(conn, "host@example.com", ev({ booking_id: "0c0c0c0c-0000-4000-8000-0000000f3506", external_event_id: meet.external_event_id, sequence: 2, meet: false }));
    ok("FO-3s2 DW7 fail: a patch with Meet no longer chosen removes the Meet from the event (conferenceData null) and returns no link",
      dropped.join_url === undefined && JSON.parse(g.requests.at(-1)!.body!).conferenceData === null && !g.events.get(`host@example.com\u0000${meet.external_event_id}`)?.meet, dropped);
    const again = await a.upsertEvent(conn, "host@example.com", ev({ booking_id: "0c0c0c0c-0000-4000-8000-0000000f3506", external_event_id: meet.external_event_id, sequence: 3, meet: true }));
    ok("FO-3s2 DW7 pass: Meet chosen again on a patch adds one Meet (a fresh request, once)", typeof again.join_url === "string" && again.join_url !== meet.join_url && !!g.events.get(`host@example.com\u0000${meet.external_event_id}`)?.meet, again);
  }

  // ---------------------------------------------------------------------------------------- tokens and health (DW6)
  {
    const g = googleStandIn(), { a, conn, seen } = await connected(g);
    g.expireAccess();
    const cals = await a.listCalendars(conn);
    ok("FO-3s2 pass: Google refusing the access token (401) refreshes once and retries; the new tokens go to the caller to re-seal", cals.length === 2 && seen.length === 1 && seen[0]!.refresh_token === conn.tokens.refresh_token && seen[0]!.access_token === conn.tokens.access_token);
    const soon = { ...conn, tokens: { ...conn.tokens, expires_at: new Date(Date.now() + 30_000).toISOString() } };
    const before = g.requests.length;
    await a.health(soon);
    ok("FO-3s2 pass: a token in its last minute is refreshed before the call", g.requests.slice(before).map((r) => new URL(r.url).pathname).join() === "/token,/calendar/v3/users/me/calendarList");
    ok("FO-3s2 pass: health reads CONNECTED while Google answers", (await a.health(conn)) === "CONNECTED");
    g.revoke();
    ok("FO-3s2 DW6 fail: \"token revoked\" (Google's invalid_grant on refresh) is REVOKED, and health reads FAILED", (await refusedAs(() => a.busy(conn, ["host@example.com"], ...DAY), "REVOKED")) === true && (await a.health(conn)) === "FAILED");
    ok("FO-3s2 DW6 fail: while revoked, no event is written", (await refusedAs(() => a.upsertEvent(conn, "host@example.com", ev()), "REVOKED")) === true);
    g.restore();
    const slow = adapter(g, { timeoutMs: 5000 });
    const { conn: c5 } = await connected(g, slow);
    g.stall();
    const t0 = Date.now(), h = await slow.health(c5), took = Date.now() - t0;
    ok("FO-3s2 DW6 fail: no answer in 5 seconds is DEGRADED (the call gave up at the time limit)", h === "DEGRADED" && took >= 4900 && took < 8000, { h, took });
    ok("FO-3s2 DW6 fail: a busy read with no answer is TIMEOUT (the booking side keeps its own data, AG-4-41 rule 4)", (await refusedAs(() => adapter(g, { timeoutMs: 200 }).busy(c5, ["host@example.com"], ...DAY), "TIMEOUT")) === true);
    ok("FO-3s2 pass: the adapter's default time limit is 5 seconds", /this\.timeoutMs = o\.timeoutMs \?\? 5000;/.test(readFileSync(join(STUDIO, "api/src/front-office/calendar/google.adapter.ts"), "utf8")));
    g.restore();
    ok("FO-3s2 DW6 pass: once Google answers again, health reads CONNECTED", (await slow.health(c5)) === "CONNECTED");
  }

  // ----------------------------------------------------------- review round 1: nits 4 and 5 (one state store; not TIMEOUT)
  {
    const g = googleStandIn(), a1 = adapter(g), a2 = adapter(g);
    const { url } = await a1.authUrl("GOOGLE", { firm_id: FIRM, staff_id: STAFF });
    const { code, state } = g.consent(url);
    await a1.exchange(code, state);
    ok("FO-3s2 fail: a state taken by one adapter is refused by another built in the same process (one store per process)", (await refusedAs(() => a2.exchange(code, state), "STATE_INVALID")) === true);
    const { a, conn } = await connected(g);
    const down = new GoogleCalendarAdapter({ clientId: CLIENT_ID, clientSecret: new Secret("PLATFORM_GOOGLE_CLIENT_SECRET", CLIENT_SECRET), redirectUri: REDIRECT, box, fetch: async () => { throw new TypeError("fetch failed"); } });
    ok("FO-3s2 fail: a refused connection (no time limit reached) is PROVIDER_ERROR, not TIMEOUT; health still DEGRADED, never FAILED",
      (await refusedAs(() => down.busy(conn, ["host@example.com"], ...DAY), "PROVIDER_ERROR")) === true && (await down.health(conn)) === "DEGRADED");
    ok("FO-3s2 pass: the same connection through Google answering is CONNECTED", (await a.health(conn)) === "CONNECTED");
  }

  // ------------------------------------------- break round 1 minors: Google's answers that must never read as written
  {
    // An adapter whose every Calendar API call gets `answer` (the token endpoint is never reached: the token is fresh).
    const seenPaths: string[] = [];
    const crafted = (answer: (path: string, method: string) => unknown, onTokensFails = false) => {
      const a = new GoogleCalendarAdapter({ clientId: CLIENT_ID, clientSecret: new Secret("PLATFORM_GOOGLE_CLIENT_SECRET", CLIENT_SECRET), redirectUri: REDIRECT, box, timeoutMs: 300,
        fetch: async (url: string, init: { method: string }) => { const u = new URL(url); seenPaths.push(u.pathname); const d = answer(u.pathname, init.method); return { status: 200, json: async () => d, text: async () => JSON.stringify(d) }; } });
      const conn: CalendarConn = { provider: "GOOGLE", tokens: { access_token: `ya29.${randomBytes(12).toString("hex")}`, refresh_token: `1//${randomBytes(16).toString("hex")}`, expires_at: "2099-01-01T00:00:00Z" }, ...(onTokensFails ? { onTokens: () => { throw new Error("store down"); } } : {}) };
      return { a, conn };
    };
    const fb = (cal: unknown) => () => ({ kind: "calendar#freeBusy", calendars: cal });
    const silent = [
      fb({ "host@example.com": { busy: "lots" } }), fb({ "host@example.com": {} }), fb({ "host@example.com": { busy: [], errors: "x" } }),
      fb({}),
    ];
    const r1: unknown[] = [];
    for (const f of silent) { const { a, conn } = crafted(f); r1.push(await refusedAs(() => a.busy(conn, ["host@example.com"], ...DAY), "PROVIDER_ERROR")); }
    { const { a, conn } = crafted(fb({})); r1.push(await refusedAs(() => a.busy(conn, ["constructor"], ...DAY), "PROVIDER_ERROR")); }
    ok("FO-3s2 fail (break m1): a busy answer that is broken, has no busy list, odd errors, or misses a ticked calendar (constructor too) fails the read, never free", r1.every((x) => x === true), r1);
    { const { a, conn } = crafted(fb({ "host@example.com": { busy: [] } })); ok("FO-3s2 pass (break m1): a calendar answered with an empty busy list is free", (await a.busy(conn, ["host@example.com"], ...DAY)).length === 0); }
    const pe = (d: Record<string, unknown>) => crafted(() => d);
    { const { a, conn } = pe({ id: "evt1", status: "cancelled" }); ok("FO-3s2 fail (break m2): a patch answered with the event cancelled is NOT_FOUND, not written", (await refusedAs(() => a.upsertEvent(conn, "host@example.com", ev({ external_event_id: "evt1" })), "NOT_FOUND")) === true); }
    { const { a, conn } = pe({ id: "other", status: "confirmed" }); ok("FO-3s2 fail (break m2): a patch answered with another event's id is refused", (await refusedAs(() => a.upsertEvent(conn, "host@example.com", ev({ external_event_id: "evt1" })), "PROVIDER_ERROR")) === true); }
    { const { a, conn } = pe({ id: "evt1", status: "confirmed", hangoutLink: "https://meet.example.net/abc" }); const w = await a.upsertEvent(conn, "host@example.com", ev({ external_event_id: "evt1", meet: true })).catch(() => null);
      ok("FO-3s2 fail (break m3): a Meet link on another host is not returned as the meeting", w !== null && w.join_url === undefined, w); }
    { const before = seenPaths.length, { a, conn } = pe({ id: "evt1", status: "confirmed" });
      const r = [await refusedAs(() => a.deleteEvent(conn, "primary", ".."), "PROVIDER_ERROR"), await refusedAs(() => a.upsertEvent(conn, "..", ev({ external_event_id: "evt1" })), "PROVIDER_ERROR"), await refusedAs(() => a.deleteEvent(conn, "primary", "x".repeat(2000)), "PROVIDER_ERROR"), await refusedAs(() => a.deleteEvent(conn, "", "evt1"), "PROVIDER_ERROR")];
      ok("FO-3s2 fail (break m5): an id of '..', empty or over 1,024 characters is refused before any call (never folded into another path)", r.every((x) => x === true) && seenPaths.length === before, r); }
    { const { a, conn } = crafted(() => ({ kind: "calendar#calendarList", items: [{ id: "a@example.com", summary: { x: 1 } }, { id: "b@example.com", summary: "" }, { id: "c@example.com", summary: "Line\none" }] }));
      const c = await a.listCalendars(conn); ok("FO-3s2 pass (break m8): a name that is not text or is empty becomes the id; control characters become spaces", c.map((x) => x.name).join("|") === "a@example.com|b@example.com|Line one", c); }
    { const { a, conn } = crafted(() => ({ items: Array.from({ length: 300 }, (_, i) => ({ id: `c${i}@example.com` })), nextPageToken: "more" }));
      ok("FO-3s2 fail (break m8): a list longer than 2,500 or never ending is refused, never cut silently", (await refusedAs(() => a.listCalendars(conn), "PROVIDER_ERROR")) === true); }
  }
  {
    // break m6: a token answer outside the port's limits, and a failed store of refreshed tokens.
    const g = googleStandIn(), { a, conn } = await connected(g);
    const old = conn.tokens;
    g.expireAccess();
    const failing: CalendarConn = { ...conn, tokens: { ...conn.tokens, expires_at: new Date(Date.now() - 1000).toISOString() }, onTokens: () => { throw new Error("store down"); } };
    const r = await refusedAs(() => a.listCalendars(failing), "PROVIDER_ERROR");
    ok("FO-3s2 fail (break m6): a refreshed token that cannot be stored is PROVIDER_ERROR and the connection keeps its old tokens", r === true && failing.tokens.refresh_token === old.refresh_token && failing.tokens.expires_at !== failing.tokens.access_token && failing.tokens.access_token === old.access_token, r);
  }
  {
    const nonces = memoryNonces(3), now = 1_000;
    for (const n of ["a", "b", "c"]) nonces.take(n, now + 600_000 + n.charCodeAt(0), now);
    ok("FO-3s2 pass (break m4): a full used-state store still takes a new state (the soonest-ending makes room) and still refuses one taken", nonces.take("d", now + 700_000, now) === true && nonces.take("c", now + 600_000, now) === false && nonces.take("d", now + 700_000, now) === false);
  }

  // ------------------------------------------------------------------------------------------- the contract (P-606)
  const fakeHarness = (): CalendarHarness => {
    const f = fakeCalendar();
    return {
      port: f, consent: async (url) => ({ code: `code-${randomBytes(4).toString("hex")}`, state: decodeURIComponent(new URL(url).searchParams.get("state") ?? "") }),
      setBusy: (id, b) => f.setBusy(id, b), held: () => [...f.events().values()].map((e) => ({ calendarId: e.calendarId, id: e.external_event_id, sequence: e.sequence, title: e.title })),
      revoke: () => f.revoke(), stall: () => f.stall(), restore: () => f.restore(),
    };
  };
  const googleHarness = (): CalendarHarness => {
    const g = googleStandIn(), a = adapter(g, { timeoutMs: 200 });
    return { port: a, consent: async (url) => g.consent(url), setBusy: (id, b) => g.setBusy(id, b), held: () => [...g.events.values()].map((h) => ({ calendarId: h.calendarId, id: h.id, sequence: h.sequence, title: h.title })), revoke: () => g.revoke(), stall: () => g.stall(), restore: () => g.restore() };
  };
  await runContract(calendarPortContract, "fakeCalendar", fakeHarness, ok);
  await runContract(calendarPortContract, "GoogleCalendarAdapter", googleHarness, ok);

  // --------------------------------------------------------------------------------------------- logs (DW8, PF-23)
  {
    const g = googleStandIn(), { a, conn } = await connected(g);
    g.revoke();
    try { await a.busy(conn, ["host@example.com"], ...DAY); } catch (e) { (await import("../api/src/platform/observability/log.ts")).log().write("warn", "calendar.busy_failed", { error: safeError(e), provider: "GOOGLE", tokens: conn.tokens, credential: box.seal({ firmId: FIRM, personId: STAFF, purpose: "calendar" }, JSON.stringify(conn.tokens)), codeVerifier: "v".repeat(43) }); }
    const secrets = [conn.tokens.access_token, conn.tokens.refresh_token, CLIENT_SECRET];
    const all = lines.join("\n");
    const findings = scanText(all, "fo3s2-run.log", secrets);
    ok("FO-3s2 DW8 pass: PF-23's scanner finds no token, client secret or seeded value in any line written while the adapter ran", lines.length > 0 && findings.length === 0 && !secrets.some((s) => all.includes(s)), findings);
    const planted = `${all}\n{"level":"warn","event":"leak","note":"${conn.tokens.refresh_token}"}`;
    ok("FO-3s2 DW8 fail: a line holding the refresh token is found by the scanner (the check can fail)", scanText(planted, "fo3s2-run.log", secrets).length === 1);
    const r = JSON.stringify(redact({ tokenCredential: "fake1.v1.abc", code_verifier: "x".repeat(43), credential: "sb1.v1.x", access_token: "ya29.abc" }));
    ok("FO-3s2 DW8 pass (PF-23's list gains the token fields): a sealed credential, a verifier and an access token field are redacted by name", !/fake1|sb1\.v1|xxxxxxxx|ya29/.test(r), r);
    const text = redactText(`refreshed ${conn.tokens.access_token} and ${conn.tokens.refresh_token}`);
    ok("FO-3s2 DW8 fail: Google's token shapes in free text become [token]", !text.includes("ya29.sample") && !text.includes("1//sample") && (text.match(/\[token\]/g) ?? []).length === 2, text);
    // Break round 1 M1: Google's shapes are found by the scanner on their own (not only as the test's seeded values), and
    // redacted however they are written. The sample values are made at run time.
    const gs = `GOCSPX-${randomBytes(15).toString("base64url")}`, rt = `1//0${randomBytes(30).toString("base64url")}`, code = `4/0${randomBytes(30).toString("base64url")}`;
    const raw = [`refreshed with ${conn.tokens.access_token}`, `stored ${rt}`, `client ${gs}`, `callback got ${code}`];
    ok("FO-3s2 DW8 fail (break M1): PF-23's scanner finds a raw Google access token, refresh token, client secret and code with no seeded list", raw.every((l) => scanText(l, "x.log", []).length === 1), raw.map((l) => scanText(l, "x.log", []).length));
    ok("FO-3s2 pass (break M1): the scanner finds nothing in a line that only names the fields", scanText(`{"event":"calendar.connected","provider":"GOOGLE","scopes":3,"duration_ms":40}`, "x.log", []).length === 0);
    const forms = [`client_secret: ${gs}`, JSON.stringify({ client_secret: gs }), `body refresh_token=${encodeURIComponent(rt)}`, `grant code=${code}`, `{"refresh_token":"${rt}"}`];
    const cleaned = forms.map((f) => redactText(f));
    ok("FO-3s2 DW8 fail (break M1): redactText hides a client secret, an encoded refresh token and a code however written", cleaned.every((c) => !c.includes(gs) && !c.includes(rt) && !c.includes(encodeURIComponent(rt)) && !c.includes(code) && !c.includes(rt.slice(3, 20))), cleaned);
    const msgs: string[] = [];
    for (const f of [() => a.exchange("4/0x", "forged"), () => a.busy(conn, ["host@example.com"], ...DAY)]) { try { await f(); } catch (e) { msgs.push(String((e as Error).message)); } }
    ok("FO-3s2 DW8 pass: refusals carry fixed words, never a token, a code or Google's reply", msgs.length === 2 && !msgs.some((m) => /ya29|1\/\/|4\/0|invalid_grant|expired or revoked/.test(m)), msgs);
  }

  // ------------------------------------------------------------------------------- Amendment A: one PKCE and state
  {
    const walk = (d: string, out: string[] = []) => { for (const n of readdirSync(d)) { const p = join(d, n); if (n === "node_modules") continue; if (statSync(p).isDirectory()) walk(p, out); else if (/\.(ts|tsx)$/.test(n)) out.push(p); } return out; };
    const holders = walk(join(STUDIO, "api", "src")).filter((f) => /code_challenge|code_verifier|createHash\("sha256"\)\.update\(verifier\)/.test(readFileSync(f, "utf8"))).map((f) => relative(STUDIO, f));
    ok("FO-3s2 pass (Amendment A, a grep test): PKCE and the state live only in api/src/platform/oauth/ (no second implementation)", holders.length > 0 && holders.every((f) => f.startsWith("api/src/platform/oauth/")), holders);
  }
} catch (e) {
  ok("FO-3s2: the suite ran to its end", false, e instanceof Error ? `${e.name}: ${e.message}` : String(e));
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
