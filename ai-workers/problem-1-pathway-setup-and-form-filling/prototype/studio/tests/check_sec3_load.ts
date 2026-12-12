// SEC-3 (P-999; DD-5, CR-714): the staging load test's own rules, checked without staging: the host guard (staging only,
// never production), the readiness guard (environment `test`), the authenticator code (RFC 6238 Appendix B's SHA-1
// vectors), the Sample load (10× today's firms × SA-1B-278's 20 staff × 20% active), the write picker (its own value
// back, never the representative, never a row question) and the report table (p95 per route against SA-1B-278's
// budgets, a miss named, client link reported as not run). When k6 is on PATH (SEC3_K6 or `k6`), also: the k6 script
// refuses a non-staging URL before any request. No server, no browser, no model call (US$0).
//   tsx studio/tests/check_sec3_load.ts
import { createHmac } from "node:crypto";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
// @ts-expect-error plain ESM module shared with k6, no types
import { stagingBase, stagingReady, base32Bytes, totp, sampleLoad, pickWrite, reportTable, publicSummary } from "../tools/load/sec3-lib.mjs";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 220)}` : ""}`); };
const hmac = (k: number[], m: number[]) => [...createHmac("sha1", Buffer.from(k)).update(Buffer.from(m)).digest()];

// 1. host guard
ok("guard: staging's domain is accepted", stagingBase("https://app.staging.lab.expatready.com").base === "https://app.staging.lab.expatready.com");
ok("guard: staging's no-domain load balancer is accepted", !!stagingBase("https://xr-staging-app-1234567890.ca-central-1.elb.amazonaws.com/").base);
for (const bad of ["https://app.lab.expatready.com", "https://app.expatready.com", "https://xr-production-app-1.ca-central-1.elb.amazonaws.com", "http://app.staging.lab.expatready.com",
  "https://app.staging.lab.expatready.com.evil.example", "https://user:pw@app.staging.lab.expatready.com", "https://app.staging.lab.expatready.com/api", "http://localhost:4400", "", undefined])
  ok(`guard: refuses ${JSON.stringify(bad)}`, !!stagingBase(bad).refused);

// 2. readiness guard
ok("ready: 200 naming test passes", stagingReady(200, '{"environment":"test"}') === null);
ok("ready: production refused", /not staging's 'test'/.test(stagingReady(200, '{"environment":"production"}') ?? ""));
ok("ready: local refused", !!stagingReady(200, '{"environment":"local"}'));
ok("ready: 503 refused", /503/.test(stagingReady(503, '{"environment":"test"}') ?? ""));

// 3. RFC 6238 Appendix B, SHA-1 (key "12345678901234567890"; 8-digit vectors, last 6 digits)
const key = base32Bytes("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
ok("totp: base32 key decodes to the RFC's ASCII key", key && Buffer.from(key).toString() === "12345678901234567890");
for (const [t, want] of [[59, "287082"], [1111111109, "081804"], [1234567890, "005924"], [2000000000, "279037"]] as const)
  ok(`totp: T=${t} gives ${want}`, totp(key, Math.floor(t / 30), hmac) === want);
ok("totp: a key with a non-base32 letter is refused", base32Bytes("GEZ1") === null);

// 4. Sample load
ok("load: 1 firm today → 10 firms, 40 virtual staff", JSON.stringify(sampleLoad(1)) === JSON.stringify({ firms: 10, vus: 40 }));
ok("load: 2 firms today → 20 firms, 80 virtual staff", sampleLoad("2").vus === 80);
ok("load: 0, 21 and 1.5 refused", !!sampleLoad(0).refused && !!sampleLoad(21).refused && !!sampleLoad(1.5).refused);

// 5. write picker
const q = (fact: string, extra: Record<string, unknown> = {}) => ({ subjectId: "11111111-1111-4111-8111-111111111111", fact, group: null, hidden: false, answer: { id: "22222222-2222-4222-8222-222222222222", value: `v-${fact}`, status: "DECLARED", channel: "agent_view" }, ...extra });
const ans = (fact: string, a: Record<string, unknown>) => q(fact, { answer: { id: "22222222-2222-4222-8222-222222222222", value: `v-${fact}`, status: "DECLARED", channel: "agent_view", ...a } });
const view = { sections: [{ questions: [q("given_name"), q("row_q", { group: "addresses" }), q("rep_q", { subjectId: "representative" }), q("blank", { answer: null }), q("hidden_q", { hidden: true }), ans("verified", { status: "VERIFIED" }), ans("client_said", { channel: "client_questionnaire" }), ans("background", { officer: { by: "x", at: "t" } }), ans("awaits", { awaits_client: true }), ans("copied", { copied_from: { reference: "r", by: "x", at: "t" } }), q("declares", { value_type: "declaration" }), q("family_name")] }] };
const w0 = pickWrite(view, 0), w1 = pickWrite(view, 1);
ok("write: picks an answered person question and sends its own value back with the id it read", w0?.path.endsWith("/given_name") && w0.body.value === "v-given_name" && w0.body.expectedId === "22222222-2222-4222-8222-222222222222", w0);
ok("write: users spread over the answers", w1?.path.endsWith("/family_name"), w1);
ok("write: never a row, representative, unanswered or hidden question", [0, 1, 2, 3].every((v) => !/row_q|rep_q|blank|hidden_q/.test(pickWrite(view, v)?.path ?? "")));
ok("write (review A1): never a VERIFIED, client-given, background, awaiting, copied or declaration answer (a resave would change its provenance)", [0, 1, 2, 3, 4, 5].every((v) => !/verified|client_said|background|awaits|copied|declares/.test(pickWrite(view, v)?.path ?? "")));
ok("write: none when the case has no answer", pickWrite({ sections: [{ questions: [q("x", { answer: null })] }] }, 0) === null);

// 6. report table
const metric = (p95: number, n: number) => ({ values: { "p(95)": p95, med: p95 / 2 } , n });
const data = { metrics: {
  "http_req_duration{route:case_list,expected_response:true}": metric(120, 0), "http_reqs{route:case_list}": { values: { count: 900 } }, "http_req_failed{route:case_list}": { values: { rate: 0 } },
  "http_req_duration{route:case_page,expected_response:true}": metric(410, 0), "http_reqs{route:case_page}": { values: { count: 900 } }, "http_req_failed{route:case_page}": { values: { rate: 0.001 } },
  "http_req_duration{route:form_fill_read,expected_response:true}": metric(280, 0), "http_reqs{route:form_fill_read}": { values: { count: 900 } },
  "http_req_duration{route:save_answer,expected_response:true}": metric(550, 0), "http_reqs{route:save_answer}": { values: { count: 180 } },
  server_errors: { values: { rate: 0.0004 }, thresholds: { "rate<0.05": { ok: true } } } } };
const rep = reportTable(data, { base: "https://app.staging.lab.expatready.com", commit: "abc", run: "https://example.invalid/run/1", started: "t", setupDone: true, firmsToday: 1, firms: 10, vus: 40, ramp: "5m", steady: "20m" });
ok("report: names exactly the case page as a miss", JSON.stringify(rep.misses) === '["case_page"]', rep.misses);
ok("report: the miss is shown with its margin", /Case page .*MISS by 110 ms/.test(rep.markdown));
ok("report: a route under budget says so", /Case list .*120 ms .*within budget/.test(rep.markdown));
ok("report: write budget is 600 ms", /Save answer .*\| write \| 600 ms \| 550 ms/.test(rep.markdown));
ok("report: client link is reported as not run, with its row", /Client link .*not run.*SEC-3-LINK/.test(rep.markdown));
ok("report: labelled Sample load", /Sample load/.test(rep.markdown));

const stormRep = reportTable({ metrics: { storm_stops: { values: { count: 1 } }, server_errors: { values: { rate: 0.01 }, thresholds: { "rate<0.05": { ok: true } } } } }, { base: "b", commit: "c", run: "r", started: "s", firmsToday: 1, firms: 10, vus: 40, ramp: "5m", steady: "20m" });
ok("report (review A3): a per-user storm stop is reported as STOPPED even under the 5 % rate", /STOPPED at the 5xx storm/.test(stormRep.markdown));
ok("report (review of #6529, I1): a stopped run's result line says STOPPED, never within budget", /Result: STOPPED at the 5xx storm/.test(stormRep.markdown) && !/Result: every measured/.test(stormRep.markdown));
const stoppedOk = reportTable({ metrics: { ...data.metrics, "http_req_duration{route:case_page,expected_response:true}": metric(200, 0), storm_stops: { values: { count: 1 } } } }, { base: "b", commit: "c", run: "r", started: "s", setupDone: true, firmsToday: 1, firms: 10, vus: 40, ramp: "5m", steady: "20m" });
ok("report (review of #6529, I1): routes under budget before a storm stop still give Result: STOPPED", /Result: STOPPED at the 5xx storm\n$/.test(stoppedOk.markdown), stoppedOk.markdown.split("\n").pop());
const dead = reportTable({ metrics: { "http_req_duration{route:case_page,expected_response:true}": { values: { "p(95)": 0, med: 0 } }, "http_reqs{route:case_page}": { values: { count: 50 } }, "http_req_failed{route:case_page}": { values: { rate: 1 } } } }, { base: "b", commit: "c", run: "r", started: "s", firmsToday: 1, firms: 10, vus: 40, ramp: "5m", steady: "20m" });
ok("report (Copilot; review of #6529, P1 with k6's real 0 ms submetric): a route with requests but no 2xx answer is a miss, never NaN or 0 ms", dead.misses.includes("case_page") && /Case page .*MISS: no request answered 2xx/.test(dead.markdown) && !/NaN/.test(dead.markdown), dead.misses);
// SEC-3 runs 48917824945 and 48917925791 (setup stopped: 0 cases) printed "Misses: none" with every route at 0 requests
const empty = reportTable({ metrics: { "http_req_duration{route:case_list,expected_response:true}": { values: { "p(95)": 0, med: 0 } }, server_errors: { values: { rate: 0 } } } }, { base: "b", commit: "c", run: "r", started: "unknown", setupDone: false, firmsToday: 1, firms: 10, vus: 40, ramp: "5m", steady: "20m" });
ok("report: a route with no request is NOT MEASURED, never a pass", empty.notMeasured.length === 4 && empty.misses.length === 0 && /Case list .*\| — \| — \| 0 \|.*NOT MEASURED/.test(empty.markdown) && !/within budget/.test(empty.markdown), empty.notMeasured);
ok("report: the result line says NOT MEASURED and that setup did not finish", /Result: NOT MEASURED .*setup did not finish/.test(empty.markdown) && !/Misses: none/.test(empty.markdown));
ok("report: a full run's result line names its misses", /Result: MISS \(case_page\)/.test(rep.markdown));
const secretUrl = stagingBase("https://user:s3cret@app.staging.lab.expatready.com/?token=abc").refused ?? "";
ok("guard (Copilot): a refusal never echoes the address given (credentials, query)", secretUrl.length > 0 && !/s3cret|abc|user/.test(secretUrl), secretUrl);
const pub = publicSummary({ setup_data: { token: "secret-token" }, metrics: { a: 1 } });
ok("summary artifact: the session token (setup_data) is left out", !JSON.stringify(pub).includes("secret-token") && pub.metrics.a === 1);

// 7. the k6 script itself refuses a non-staging URL before any request (when k6 is here)
const k6 = process.env.SEC3_K6 || "k6", script = join(import.meta.dirname, "..", "tools", "load", "sec3.k6.js");
const probe = spawnSync(k6, ["version"], { encoding: "utf8" });
if (probe.status !== 0) console.log("SKIP  k6: not on PATH here (set SEC3_K6); the script's refusal is checked where k6 is installed");
else for (const url of ["https://app.expatready.com", "http://127.0.0.1:4400"]) {
  const r = spawnSync(k6, ["run", "--quiet", "--no-summary", script], { encoding: "utf8", env: { ...process.env, SEC3_BASE: url, SEC3_STAFF: "" }, timeout: 60_000 });
  const out = `${r.stdout}${r.stderr}`;
  ok(`k6: refuses ${url} before any request`, r.status !== 0 && /SEC-3 refuses/.test(out) && !/http_reqs/.test(out), { status: r.status, tail: out.slice(-200) });
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
