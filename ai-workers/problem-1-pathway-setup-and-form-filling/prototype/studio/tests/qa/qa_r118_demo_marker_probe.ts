// qa capability R1.118 (5 Dec): PF-118 part 1, the Demo firm marker (SA-2-40), probed through the product's own API on an
// isolated copy (never :4400), as our Platform Owner would use it. Part 1 has no screen yet (the badge is part 3), so this
// is the API walk. Its refusals are checked (Support 403, a firm token 403, no session 401, unknown field / long / empty
// reason 422 in words). QA-871 (Gap): on the product's own data no firm can be marked, because main seeds no Internal ($0)
// plan and no screen or route makes one; the last check fails today and passes once a person can mark a firm Demo.
// Sample staff only; US$0, no model call.
//   zsh studio/tools/isolated.sh qa118 4471 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local \
//     && trap 'zsh studio/tools/isolated.sh qa118 4471 stop' EXIT && tsx studio/tests/qa/qa_r118_demo_marker_probe.ts 4471
const base = `http://127.0.0.1:${process.argv[2] ?? "4471"}`;
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const call = async (method: string, path: string, token?: string, body?: unknown) => {
  const h: Record<string, string> = { "content-type": "application/json", "user-agent": "qa-r118/1" };
  if (token) h.authorization = `Bearer ${token}`;
  const r = await fetch(base + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a probe reads any reply
  return { status: r.status, body: b as any };
};
const sys = async (email: string) => (await call("POST", "/api/system/session/local", undefined, { email, secondStep: true })).body.token as string;
const OT = await sys("ops.sample@expatready.example.com"), ST = await sys("support.sample@expatready.example.com");
const list = await call("GET", "/api/system/firms", OT);
const rows: { id: string; demo: boolean }[] = Array.isArray(list.body) ? list.body : list.body.firms ?? list.body.items ?? list.body.rows ?? [];
ok("R1.118 (PF-118 part 1): our firms list carries demo for each firm, false on a fresh copy", list.status === 200 && rows.length > 0 && rows.every((f) => f.demo === false), list.status);
const F = rows[0]?.id ?? "";
const D = `/api/system/firms/${F}/demo`;
const firmT = (await call("POST", "/api/platform/session/local", undefined, { firmKey: "sample-firm", actorId: "user-R", secondStep: true })).body.token as string;
const [sup, firm, none] = [await call("POST", D, ST, { reason: "x" }), await call("POST", D, firmT, { reason: "x" }), await call("POST", D, undefined, { reason: "x" })];
ok("SA-2-40: Support 403, a firm's session 403, no session 401", sup.status === 403 && firm.status === 403 && none.status === 401, [sup.status, firm.status, none.status]);
const extra = await call("POST", D, OT, { reason: "x", extra: 1 }), long = await call("POST", D, OT, { reason: "a".repeat(5000) }), empty = await call("POST", D, OT, { reason: "  " });
ok("a stray field, a 5000-character reason and a blank reason are refused 422 in words on the field", extra.status === 422 && extra.body.fields?.extra && long.body.code === "REASON_TOO_LONG" && empty.body.code === "REASON_REQUIRED", [extra.body, long.body.code, empty.body.code]);
const tries = await Promise.all(rows.map((f) => call("POST", `/api/system/firms/${f.id}/demo`, OT, { reason: "qa R1.118: our sales demo firm" })));
ok("a paid-plan firm is refused 409 DEMO_NEEDS_INTERNAL_PLAN in words naming its plan", tries.some((t) => t.status === 409 && t.body.code === "DEMO_NEEDS_INTERNAL_PLAN" && /Internal \(\$0\)/.test(t.body.detail)), tries.map((t) => t.body.code));
ok("QA-871 (SA-2-40, Gap): our Platform Owner can mark at least one firm Demo on the product's own data (an Internal ($0) plan exists to put it on)", tries.some((t) => t.status === 200 && t.body.demo === true), tries.map((t) => [t.status, t.body.detail]));
for (const f of rows) await call("POST", `/api/system/firms/${f.id}/demo/clear`, OT, { reason: "qa cleanup" });
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
