// PF-113 part 2 (R1.113; concept screens/PF-113/concept-part2.md BR-8, BR-9, BR-11; challenge B1, M2, m4, m6): the firm
// and client app's maintenance answer, read in Node with no browser. A pass and a fail each:
//   W1 a 503 MAINTENANCE_MODE on a firm or portal path is maintenance; the same on /api/system or /api/health, a 503
//      without the code, a 502, or a body without both messages is not (BR-8);
//   W2 Retry-After as seconds or an HTTP date; absent or unreadable → none (BR-9);
//   W3 the wait: capped at 30 s, at least 5 s, 60 → 30 when none is given (B1);
//   W4 the probe: a 2xx or 4xx opens; a 503, a 502, any other 5xx or no answer keeps the page (M2);
//   W5 the observer: installed once, it notices a maintenance 503 from any caller, leaves the caller's answer whole, and
//      ignores our console's paths and another origin (BR-11);
//   W6 the store: a second answer replaces the first; clearing it tells every listener.
// No database, no model call (US$0).   tsx studio/tests/check_pf113_maintenance_web.ts
import { installMaintenanceWatch, maintenanceOf, maintenanceState, onMaintenance, probeOutcome, retryAfterSeconds, setMaintenance, waitSeconds, watchedPath, WAIT_CAP_S, WAIT_FLOOR_S } from "../web/src/lib/maintenance.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
const NOW = Date.parse("2026-12-04T09:00:00Z");
const body = { code: "MAINTENANCE_MODE", message: { en: "Down for planned work (Sample).", fr: "En maintenance planifiée (Sample)." }, estimatedEnd: "2026-12-04T11:00:00.000Z" };

// W1
const firm = maintenanceOf("/api/platform/me", 503, body, "1800", NOW), portal = maintenanceOf("/api/portal/me", 503, body, null, NOW);
ok("PF-113 W1 pass (BR-8): a 503 MAINTENANCE_MODE on a firm path and on a portal path is maintenance, with both messages, the end and Retry-After",
  firm?.en === body.message.en && firm?.fr === body.message.fr && firm?.estimatedEnd === body.estimatedEnd && firm?.retryAfterS === 1800 && firm?.receivedAt === NOW && portal?.retryAfterS === null, { firm, portal });
const notOnes = [maintenanceOf("/api/system/me", 503, body, null, NOW), maintenanceOf("/API/System/maintenance", 503, body, null, NOW), maintenanceOf("/api/health/ready", 503, body, null, NOW),
  maintenanceOf("/api/platform/me", 503, { ...body, code: "SERVICE_UNAVAILABLE" }, null, NOW), maintenanceOf("/api/platform/me", 502, body, null, NOW),
  maintenanceOf("/api/platform/me", 503, { code: "MAINTENANCE_MODE", message: { en: "only English" } }, null, NOW), maintenanceOf("/assets/app.js", 503, body, null, NOW), maintenanceOf("/api/platform/me", 503, "<html>", null, NOW)];
ok("PF-113 W1 fail (BR-8): our console's and the health paths (any letter case), a 503 without the code, a 502, a body without the French message, a path outside /api and a non-JSON body are not maintenance",
  notOnes.every((x) => x === null), notOnes);
ok("PF-113 W1 pass: the watched paths are the guard's closed ones (repeated slashes read as one)", watchedPath("/api/cases/1") && watchedPath("//api/platform/me") && watchedPath("/api/systemx") && !watchedPath("/api/system") && !watchedPath("/apix"));
const badEnd = maintenanceOf("/api/platform/me", 503, { ...body, estimatedEnd: "not a date" }, null, NOW);
ok("PF-113 W1 fail: an unreadable estimated end reads as none, never a throw", badEnd !== null && badEnd.estimatedEnd === null, badEnd);

// W2
ok("PF-113 W2 pass (BR-9): Retry-After in seconds, or as an HTTP date (seconds from now)",
  retryAfterSeconds("30", NOW) === 30 && retryAfterSeconds(" 3600 ", NOW) === 3600 && retryAfterSeconds(new Date(NOW + 90_000).toUTCString(), NOW) === 90);
ok("PF-113 W2 fail: absent, blank, negative or unreadable → none; a date in the past → 0",
  retryAfterSeconds(null, NOW) === null && retryAfterSeconds("", NOW) === null && retryAfterSeconds("-5", NOW) === null && retryAfterSeconds("soon", NOW) === null && retryAfterSeconds(new Date(NOW - 60_000).toUTCString(), NOW) === 0);

// W3
ok("PF-113 W3 pass (B1; Lead 12 question 1): the wait follows Retry-After between 5 and 30 s", waitSeconds(12) === 12 && waitSeconds(30) === 30 && WAIT_CAP_S === 30 && WAIT_FLOOR_S === 5);
ok("PF-113 W3 fail (B1): a long Retry-After (2700, 3600) is capped at 30 s; none (60) → 30; 1 → 5; 0 → 5",
  waitSeconds(2700) === 30 && waitSeconds(3600) === 30 && waitSeconds(null) === 30 && waitSeconds(1) === 5 && waitSeconds(0) === 5);

// W4
ok("PF-113 W4 pass (M2): a 200, a 401, a 403 or a 404 on the probe opens the door", ["200", "204", "401", "403", "404"].every((s) => probeOutcome(Number(s)) === "open"));
ok("PF-113 W4 fail (M2): a 503, a 502, a 500, a 504 or no answer (a restart) keeps the page", [503, 502, 500, 504, null].every((s) => probeOutcome(s) === "still"));

// W5
{
  const answers: Record<string, { status: number; body: unknown; ra?: string }> = {
    "http://app.test/api/cases/1": { status: 503, body, ra: "45" },
    "http://app.test/api/system/me": { status: 503, body },
    "http://other.test/api/cases/1": { status: 503, body },
    "http://app.test/api/files/x": { status: 200, body: { file: "bytes" } },
  };
  let calls = 0;
  const w: Record<string, unknown> & { fetch: typeof fetch; location: { origin: string } } = {
    location: { origin: "http://app.test" },
    fetch: (async (input: RequestInfo | URL) => { calls++; const a = answers[String(input)]; return new Response(JSON.stringify(a.body), { status: a.status, headers: a.ra ? { "retry-after": a.ra } : {} }); }) as typeof fetch,
  };
  setMaintenance(null);
  installMaintenanceWatch(w); const once = w.fetch; installMaintenanceWatch(w);
  const sys = await w.fetch("http://app.test/api/system/me"); await new Promise((r) => setTimeout(r, 20));
  const afterSys = maintenanceState();
  const other = await w.fetch("http://other.test/api/cases/1"); await new Promise((r) => setTimeout(r, 20));
  const afterOther = maintenanceState();
  ok("PF-113 W5 fail (BR-11): a second install changes nothing; our console's 503 and another origin's are never maintenance; the caller still reads its own answer",
    w.fetch === once && afterSys === null && afterOther === null && sys.status === 503 && (await sys.json()).code === "MAINTENANCE_MODE" && other.status === 503, { afterSys, afterOther });
  const plain = await w.fetch("http://app.test/api/files/x");
  const got = await w.fetch("http://app.test/api/cases/1"); await new Promise((r) => setTimeout(r, 20));
  const seen = maintenanceState(), callerBody = await got.json();
  ok("PF-113 W5 pass (BR-11): a maintenance 503 from any caller sets the page's answer (both messages, Retry-After 45); the caller's own answer is whole (status and body readable); a 200 is not read",
    seen?.en === body.message.en && seen?.retryAfterS === 45 && got.status === 503 && callerBody.code === "MAINTENANCE_MODE" && (await plain.json()).file === "bytes" && calls === 4, { seen, calls });
}

// W6
{
  let heard = 0; const stop = onMaintenance(() => { heard++; });
  setMaintenance({ en: "a", fr: "b", estimatedEnd: null, retryAfterS: null, receivedAt: NOW });
  setMaintenance({ en: "c", fr: "d", estimatedEnd: null, retryAfterS: 5, receivedAt: NOW + 1 });
  const second = maintenanceState();
  setMaintenance(null); const cleared = maintenanceState(); setMaintenance(null);
  stop();
  ok("PF-113 W6 pass: a newer answer replaces the older (the page shows the latest words and wait); clearing tells every listener once", second?.en === "c" && cleared === null && heard === 3, { second, heard });
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
