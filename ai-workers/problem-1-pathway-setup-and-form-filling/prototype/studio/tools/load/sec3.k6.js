// SEC-3 (P-999 security pack; DD-5, CR-714): k6 load test on STAGING ONLY at 10× today's staging firms (Sample load).
// Budgets from SA-1B-278: read p95 ≤ 300 ms, write p95 ≤ 600 ms. Run from GitHub Actions (never the Mac):
//   SEC3_BASE=https://<staging host> SEC3_FIRMS_TODAY=1 SEC3_STAFF='{"email","password","totpKey"}' \
//   SEC3_COMMIT=<sha> SEC3_RUN=<run url> k6 run tools/load/sec3.k6.js
// Refuses before any request: a URL that is not staging's (sec3-lib.mjs STAGING_HOSTS) and, as the first request, a server
// whose /api/health/ready does not name staging's environment `test`. Stops by itself at the first 5xx storm (more than
// 5 % of requests answering 5xx, judged after 1 minute; k6 thresholds abortOnFail). A budget miss is a finding, never a
// retry. Signs in once (setup) as the staging smoke staff user (RUNBOOK-deploy.md §"smoke staff user"), shares that
// session across the virtual users, and signs out at the end (teardown). Prints no secret, code or token. US$0.
// SEC3_INSECURE=1: staging's no-domain self-signed certificate only (deploy.yml STAGING_SELF_SIGNED).
// Short settings for a dry check only: SEC3_RAMP, SEC3_STEADY (defaults 5m and 20m, SA-1B-278's gate profile).
/* global __ENV */
import http from "k6/http";
import crypto from "k6/crypto";
import exec from "k6/execution";
import { sleep } from "k6";
import { Rate, Counter } from "k6/metrics";
import { stagingBase, stagingReady, base32Bytes, totp, sampleLoad, pickWrite, reportTable, publicSummary } from "./sec3-lib.mjs";

const target = stagingBase(__ENV.SEC3_BASE);
if (target.refused) throw new Error(target.refused);
const load = sampleLoad(__ENV.SEC3_FIRMS_TODAY ?? "1");
if (load.refused) throw new Error(load.refused);
const BASE = target.base, RAMP = __ENV.SEC3_RAMP || "5m", STEADY = __ENV.SEC3_STEADY || "20m";
const serverErrors = new Rate("server_errors");
// review A3: the run-wide 5xx rate reacts slowly late in a run; a virtual user that sees this many 5xx or no answer in a
// row stops the whole test at once (a storm, not one slow reply)
const STORM_IN_A_ROW = 10;
let inARow = 0;
const stormStops = new Counter("storm_stops");

export const options = {
  insecureSkipTLSVerify: __ENV.SEC3_INSECURE === "1",
  maxRedirects: 0, // review A2: a redirect would carry the password or session to the host it names; staging never redirects these routes
  setupTimeout: "90s",
  scenarios: { staff: { executor: "ramping-vus", startVUs: 0, gracefulRampDown: "30s",
    stages: [{ duration: RAMP, target: load.vus }, { duration: STEADY, target: load.vus }, { duration: "30s", target: 0 }] } },
  thresholds: {
    server_errors: [{ threshold: "rate<0.05", abortOnFail: true, delayAbortEval: "1m" }],
    "http_req_duration{route:case_list,expected_response:true}": ["p(95)<=300"],
    "http_req_duration{route:case_page,expected_response:true}": ["p(95)<=300"],
    "http_req_duration{route:form_fill_read,expected_response:true}": ["p(95)<=300"],
    "http_req_duration{route:save_answer,expected_response:true}": ["p(95)<=600"],
    // a route whose every answer was not 2xx has no real p95 (k6 reports 0 ms and passes the line above): cross a threshold
    "http_req_failed{route:case_list}": ["rate<1"], "http_req_failed{route:case_page}": ["rate<1"],
    "http_req_failed{route:form_fill_read}": ["rate<1"], "http_req_failed{route:save_answer}": ["rate<1"],
    "storm_stops": ["count<1"],
    "http_reqs{route:case_list}": ["count>=0"], "http_reqs{route:case_page}": ["count>=0"],
    "http_reqs{route:form_fill_read}": ["count>=0"], "http_reqs{route:save_answer}": ["count>=0"],
  },
  summaryTrendStats: ["med", "p(90)", "p(95)", "p(99)", "max"],
};

// k6/crypto "binary" may answer an ArrayBuffer or an array of numbers: both become plain bytes here
const hmacSha1 = (key, msg) => Array.from(new Uint8Array(crypto.hmac("sha1", new Uint8Array(key).buffer, new Uint8Array(msg).buffer, "binary")));
const json = (r) => { try { return r.json(); } catch { return null; } };
const T = { timeout: "30s" };

export function setup() {
  const ready = http.get(`${BASE}/api/health/ready`, T);
  const notStaging = stagingReady(ready.status, ready.body);
  if (notStaging) exec.test.abort(notStaging);
  let staff; try { staff = JSON.parse(__ENV.SEC3_STAFF || ""); } catch { staff = null; }
  const key = base32Bytes(staff?.totpKey);
  if (!staff || typeof staff.email !== "string" || typeof staff.password !== "string" || !key) exec.test.abort("SEC-3 stops: SEC3_STAFF is not the smoke staff user's {email, password, totpKey}");
  const door1 = http.post(`${BASE}/api/platform/session/sign-in`, JSON.stringify({ email: staff.email, password: staff.password }), { ...T, headers: { "content-type": "application/json" } });
  const d1 = json(door1);
  if (door1.status !== 200 || !d1?.attempt || d1.step !== "code") exec.test.abort(`SEC-3 stops: the password door answered ${door1.status} (step ${d1?.step ?? "none"})`);
  let now = Math.floor(Date.now() / 1000); if (now % 30 >= 27) { sleep(30 - (now % 30)); now = Math.floor(Date.now() / 1000); }
  const door2 = http.post(`${BASE}/api/platform/session/sign-in/code`, JSON.stringify({ attempt: d1.attempt, code: totp(key, Math.floor(now / 30), hmacSha1) }), { ...T, headers: { "content-type": "application/json" } });
  const token = json(door2)?.token;
  if (door2.status !== 200 || !token) exec.test.abort(`SEC-3 stops: the authenticator code door answered ${door2.status}`);
  const h = { "x-actor": "user-A", "x-staff-session": token };
  const list = http.get(`${BASE}/api/runtime/cases`, { ...T, headers: h });
  const cases = (json(list)?.cases ?? []).map((c) => c.id).filter(Boolean);
  if (list.status !== 200 || !cases.length) exec.test.abort(`SEC-3 stops: the smoke user's case list answered ${list.status} with ${cases.length} cases (the Sample firm needs at least one case)`);
  console.log(`SEC-3 setup: staging ready (environment test), signed in, ${cases.length} case(s) on the Sample firm, ${load.vus} virtual staff for ${load.firms} Sample firms`);
  return { token, cases: cases.slice(0, 50), started: new Date().toISOString() };
}

function call(method, path, route, data, headers) {
  const r = http.request(method, `${BASE}${path}`, data === undefined ? null : JSON.stringify(data), { ...T, headers: data === undefined ? headers : { ...headers, "content-type": "application/json" }, tags: { route, name: route },
    responseCallback: http.expectedStatuses({ min: 200, max: 299 }) }); // 2xx only: a 409 conflict is counted as not 2xx, never in p95 (Copilot on #6467)
  const bad = r.status >= 500 || r.status === 0;
  serverErrors.add(bad);
  inARow = bad ? inARow + 1 : 0;
  if (inARow >= STORM_IN_A_ROW) { stormStops.add(1); exec.test.abort(`SEC-3 stops: STOPPED at the 5xx storm (${STORM_IN_A_ROW} answers in a row were 5xx or none, last ${r.status} on ${route})`); }
  return r;
}

export default function (s) {
  const h = { "x-actor": "user-A", "x-staff-session": s.token };
  const vu = exec.vu.idInTest, id = s.cases[(vu + exec.vu.iterationInScenario) % s.cases.length];
  call("GET", "/api/runtime/cases", "case_list", undefined, h); sleep(1 + Math.random() * 2);
  const page = call("GET", `/api/runtime/cases/${id}/questionnaire?mode=agent`, "case_page", undefined, h); sleep(1 + Math.random() * 2);
  call("GET", `/api/runtime/cases/${id}/questionnaire?mode=pqr`, "form_fill_read", undefined, h); sleep(1 + Math.random() * 2);
  // Sample mix: one save in five iterations, its own value back on a staff-entered DECLARED answer (sec3-lib.mjs pickWrite):
  // no value or provenance changes; each save adds an answer version and an audit line on the Sample firm
  if (exec.vu.iterationInScenario % 5 === 0 && page.status === 200) {
    const w = pickWrite(json(page), vu);
    if (w) { call("PUT", `/api/runtime/cases/${id}${w.path}`, "save_answer", w.body, h); sleep(1 + Math.random() * 2); }
  }
}

export function teardown(s) {
  const r = http.post(`${BASE}/api/platform/session/sign-out`, null, { ...T, headers: { authorization: `Bearer ${s.token}` } });
  console.log(`SEC-3 teardown: sign-out answered ${r.status}`);
}

export function handleSummary(data) {
  const meta = { base: BASE, commit: __ENV.SEC3_COMMIT || "unknown", run: __ENV.SEC3_RUN || "local", started: data.setup_data?.started ?? "unknown", setupDone: Boolean(data.setup_data?.started),
    firmsToday: Number(__ENV.SEC3_FIRMS_TODAY ?? "1"), firms: load.firms, vus: load.vus, ramp: RAMP, steady: STEADY };
  const { markdown } = reportTable(data, meta);
  const out = __ENV.SEC3_OUT || ".";
  return { stdout: markdown, [`${out}/sec3-report.md`]: markdown, [`${out}/sec3-summary.json`]: JSON.stringify(publicSummary(data), null, 1) };
}
