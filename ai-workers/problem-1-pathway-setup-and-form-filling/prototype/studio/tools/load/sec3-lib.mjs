// SEC-3 (P-999 security pack; DD-5, CR-714): the pure parts of the staging load test, shared by the k6 script
// (tools/load/sec3.k6.js) and its check (tests/check_sec3_load.ts), so the guard, the code maker, the write picker and the
// report are tested without staging. No I/O here: the HMAC is passed in (k6/crypto in k6, node:crypto in the check).
//
// Budgets: SA-1B-278 (domain/requirements-2026-12-08/…/SA-01B-content-pack-configurator_v2.8_2026-11-19.md §SA-1B-278):
// "read p95 ≤ 300 ms, write p95 ≤ 600 ms". The load shape is Sample (labelled so in every report): no source states the
// expected launch load, so "10× today's staging firms" is the founder's ask (P-999 (3)), and the per-firm numbers (20
// staff, 20% active, 5-minute ramp, 20-minute steady) are SA-1B-278's gate profile, scaled down to staging's firm count.

/** The only hosts the test may load: staging's domain, or staging's no-domain load balancer (deploy/cdk/lib/service.ts:
 *  loadBalancerName `xr-staging-app`, so its DNS name starts `xr-staging-app-`). Production is never on this list. */
export const STAGING_HOSTS = [/^app\.staging\.lab\.expatready\.com$/, /^xr-staging-app-[a-z0-9-]+\.ca-central-1\.elb\.amazonaws\.com$/];

/** The staging URL, or a refusal in words. HTTPS only, staging's host only, no path, no credentials in the URL. */
export function stagingBase(url) {
  const m = /^https:\/\/([^/:@?#\s]+)\/?$/.exec(String(url ?? "").trim());
  // never echo the input: it could carry credentials or a token (Copilot on #6467)
  if (!m) return { refused: "SEC-3 refuses the address given: give staging's HTTPS address with no path, port, credentials or query (https://<host>)" };
  const host = m[1].toLowerCase();
  if (!STAGING_HOSTS.some((re) => re.test(host))) return { refused: `SEC-3 refuses host '${host}': staging only (app.staging.lab.expatready.com or its xr-staging-app load balancer), never production or any other host` };
  return { base: `https://${host}` };
}

/** The readiness answer must name staging's environment, `test` (deploy-smoke.sh check 2; Lead 13 ruling 3). */
export function stagingReady(status, body) {
  let env = null; try { env = JSON.parse(body ?? "").environment ?? null; } catch { /* not JSON */ }
  if (status !== 200) return `SEC-3 stops: GET /api/health/ready answered ${status}, not 200`;
  if (env !== "test") return `SEC-3 stops: the server names environment '${env}', not staging's 'test'`;
  return null;
}

/** RFC 4648 base32 → bytes (the authenticator key as Cognito showed it), or null. */
export function base32Bytes(s) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", t = String(s ?? "").toUpperCase().replace(/[\s=-]/g, "");
  if (!t || /[^A-Z2-7]/.test(t)) return null;
  let bits = 0, v = 0; const out = [];
  for (const ch of t) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } }
  return out.length && out.length <= 64 ? out : null;
}

/** RFC 6238 TOTP (SHA-1, 6 digits, 30-second steps) from key bytes and a time step; hmacSha1(keyBytes, msgBytes) → bytes. */
export function totp(keyBytes, step, hmacSha1) {
  const msg = []; let n = step; for (let i = 0; i < 8; i++) { msg.unshift(n % 256); n = Math.floor(n / 256); }
  const d = hmacSha1(keyBytes, msg), o = d[19] & 15;
  const bin = ((d[o] & 127) << 24) | (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3];
  return String(bin % 1000000).padStart(6, "0");
}

/** Sample load from staging's firm count today: SA-1B-278's 20 staff per firm, 20% active, times 10 (P-999 (3)). */
export function sampleLoad(firmsToday) {
  const f = Number(firmsToday);
  if (!Number.isInteger(f) || f < 1 || f > 20) return { refused: `SEC-3 refuses firms_today '${firmsToday}': a whole number from 1 to 20` };
  const firms = f * 10, vus = Math.ceil(firms * 20 * 0.2);
  return { firms, vus };
}

/** The question a write saves: one already answered in the Agent view by staff (channel agent_view), DECLARED (never a
 *  VERIFIED answer, which a resave would drop to DECLARED), not a background answer (officer / awaits_client: a staff
 *  resave would need the client's re-confirmation), not a declaration (staff may not make it), not copied from an earlier
 *  case, not asked per row, about a person (never the representative); picked by the virtual user's number so users
 *  spread over the answers. It sends the answer's own value back with the id it was read with, so the value and the
 *  channel stay the same (the actor becomes the smoke user); each save still adds a new answer version and one audit line on the Sample firm
 *  (api/src/runtime.ts saveAnswer: a resave is never a no-op; review A1 on #6467). null when the case has no such answer. */
export function pickWrite(view, vu) {
  const qs = [];
  for (const s of view?.sections ?? []) for (const q of s.questions ?? []) {
    const a = q?.answer;
    if (!a || !a.id || q.group != null || q.hidden || !q.subjectId || q.subjectId === "representative" || q.value_type === "declaration") continue;
    if (a.status !== "DECLARED" || a.channel !== "agent_view" || a.officer || a.awaits_client || a.copied_from) continue;
    if (a.value === null || a.value === undefined || a.value === "") continue;
    qs.push(q);
  }
  if (!qs.length) return null;
  const q = qs[Math.abs(Number(vu) || 0) % qs.length];
  return { path: `/answers/${encodeURIComponent(q.subjectId)}/${encodeURIComponent(q.fact)}`, body: { value: q.answer.value, expectedId: q.answer.id } };
}

/** The routes measured, their kind and budget (SA-1B-278). Client link is listed so the report says it was not run. */
export const ROUTES = [
  { tag: "case_list", what: "Case list (GET /api/runtime/cases)", kind: "read", budget: 300 },
  { tag: "case_page", what: "Case page (GET /api/runtime/cases/:id/questionnaire?mode=agent)", kind: "read", budget: 300 },
  { tag: "form_fill_read", what: "Form-fill read (GET /api/runtime/cases/:id/questionnaire?mode=pqr)", kind: "read", budget: 300 },
  { tag: "save_answer", what: "Save answer (PUT /api/runtime/cases/:id/answers/:subject/:field)", kind: "write", budget: 600 },
  { tag: "client_link", what: "Client link (GET /api/link/cases/:id/people/:subject/questionnaire)", kind: "read", budget: 300, notRun: "not run: a client-link session needs the one-time code sent by email, which no staging job can read (row SEC-3-LINK)" },
];

/** k6's end-of-test data without setup_data (it holds the shared session token): what may be uploaded as an artifact. */
export function publicSummary(data) {
  const out = { ...(data ?? {}) }; delete out.setup_data; return out;
}

/** The report's table from k6's end-of-test data (handleSummary): p95 per route against its budget, in Markdown. */
export function reportTable(data, meta) {
  const m = data?.metrics ?? {}, rows = [], misses = [], notMeasured = [];
  rows.push("| Route | Kind | Budget p95 | p95 (2xx answers only) | p50 | Requests | Not 2xx (failed, refused or conflict) | Verdict |", "|---|---|---|---|---|---|---|---|");
  for (const r of ROUTES) {
    if (r.notRun) { rows.push(`| ${r.what} | ${r.kind} | ${r.budget} ms | — | — | 0 | — | ${r.notRun} |`); continue; }
    const d = m[`http_req_duration{route:${r.tag},expected_response:true}`]?.values, c = m[`http_reqs{route:${r.tag}}`]?.values, f = m[`http_req_failed{route:${r.tag}}`]?.values;
    // k6 gives the {expected_response:true} submetric 0 ms both for a route with no request and for one with no 2xx answer
    // (review of #6529, P1): a p95 counts only when at least one answer was 2xx
    const n = c?.count ?? 0, any2xx = n > 0 && !(f && f.rate >= 1);
    const p95 = any2xx ? d?.["p(95)"] : undefined, p50 = any2xx ? d?.med : undefined, timed = Number.isFinite(p95);
    // a route with requests but no 2xx answer has no p95: it is a miss, never left out (Copilot on #6467)
    // a route that made no request was not measured: never "within budget" and never left out of the result (SEC-3 runs
    // 48917824945 and 48917925791 printed "Misses: none" with every route at 0 requests)
    const verdict = n === 0 ? "NOT MEASURED: no request was made" : !timed ? "MISS: no request answered 2xx" : p95 <= r.budget ? "within budget" : `MISS by ${Math.round(p95 - r.budget)} ms`;
    if (n === 0) notMeasured.push(r.tag);
    else if (!timed || p95 > r.budget) misses.push(r.tag);
    rows.push(`| ${r.what} | ${r.kind} | ${r.budget} ms | ${timed ? Math.round(p95) + " ms" : "—"} | ${Number.isFinite(p50) ? Math.round(p50) + " ms" : "—"} | ${n} | ${f ? (f.rate * 100).toFixed(2) + " %" : "—"} | ${verdict} |`);
  }
  const s5 = m.server_errors?.values?.rate, aborted = (m.server_errors?.thresholds?.["rate<0.05"]?.ok === false) || (m.storm_stops?.values?.count ?? 0) > 0;
  const head = [
    "# SEC-3 load run on staging (Sample load)",
    "",
    `Target ${meta.base} · commit ${meta.commit} · run ${meta.run} · started ${meta.started}`,
    `Sample load: ${meta.firmsToday} firm(s) on staging today × 10 = ${meta.firms} firms; SA-1B-278 gate profile per firm (20 staff, 20% active) = ${meta.vus} virtual staff; ramp ${meta.ramp}, steady ${meta.steady}; think time 1–3 s (Sample). Every virtual user is the one staging smoke staff user on its Sample firm (one sign-in, shared), so the load reads one firm's data: see the report's limits.`,
    `5xx rate ${s5 === undefined ? "—" : (s5 * 100).toFixed(2) + " %"}${aborted ? " — STOPPED at the 5xx storm (over 5 % of answers, or 10 in a row for one virtual user)" : ""}.`,
    "",
  ];
  // a stopped run is never reported as a pass, whatever it measured before the stop (review of #6529, I1)
  const stopped = aborted ? `Result: STOPPED at the 5xx storm${misses.length ? `; misses: ${misses.join(", ")}` : ""}${notMeasured.length ? `; not measured: ${notMeasured.join(", ")}` : ""}` : "";
  const result = stopped ? stopped : notMeasured.length ? `Result: NOT MEASURED (${notMeasured.join(", ")} made no request)${misses.length ? `; misses: ${misses.join(", ")}` : ""}${meta.setupDone ? "" : "; setup did not finish (the run log names why)"}`
    : misses.length ? `Result: MISS (${misses.join(", ")})` : "Result: every measured route within budget";
  return { markdown: head.concat(rows, ["", result]).join("\n") + "\n", misses, notMeasured };
}
