// IJ-5 (P-841; P-65, P-266; design/front-door-concept-2026-11-25.md §5): the Studio's second-person rules compare our
// staff ids. With IJ-4 every configuration step runs as one of our own content staff (`ourstaff:<id>`); author ≠ approver,
// the SME sign-off by someone other than the submitter, and a merge or a proposal decided by a second person now compare
// those ids (core.ts actorKey/sameActor), and readers name our staff by name while older history keeps its simulated
// names. Each rule has a pass and a fail.
//   1. without a server: the one key (case, empty, simulated ids), the names a reader shows, canRelease on staff keys.
//   2. an isolated copy through the API (both local sign-in stand-ins), on the Sample's work-permit combination:
//      a. one staff member who holds author and approver changes, submits and tries to approve: refused (409), and
//         cannot sign their own submission (403); nothing released;
//      b. another staff member who holds author and approver submits the first one's change; with the stored submitter id
//         re-cased (OURSTAFF:<ID>, what main's `===` read as another person) they still cannot sign it or approve it:
//         refused, "you submitted it"; nothing released;
//      c. two different content staff (the Sample author submits, the reviewer signs, the approver approves): released,
//         the release naming each by their staff id and their name;
//      d. older history: a line written as user-A still reads "Configuration author"; our staff's lines read their name;
//         a firm's staff member never reads it;
//      g. 25 stale saves at once of a document line our staff saved last: each 409 naming them, none 500 (breaker m5);
//      f. a draft with no author found (a form's role approved on To review): its submitter still cannot approve (breaker);
//      e. a library change waiting on To review, its proposer's id re-cased: the proposer cannot decide it (403), another
//         content staff member can.
// Parts a and c alone would pass on main too (IJ-4 stores ids in lower case, review finding 1): parts b and e, and the
// key checks of part 1, are the ones main's `===` fails.
// Mutation (named in the PR): in api/src/studio.ts approve and signoff, back to main's raw `===` ids (`user_id:
// sub.submittedBy`, `sub!.submittedBy === actor.id`) → part b signs and releases (FAIL); library-changes.ts decide back
// to `c.proposedBy === actor.id` → part e's refusal FAILs.
// No model call, US$0. Run from prototype/ (never :4400; run-suites.sh reads the next line, then stops the copy):
//   zsh studio/tools/isolated.sh rt_ij5 4595 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_ij5_second_person_staff.ts 4595 xr_studio_rt_ij5
// By hand: start with --ttl 60, run tsx with --tsconfig studio/api/tsconfig.json, then isolated.sh rt_ij5 4595 stop.
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { canRelease } from "../../contracts/rules.ts";
import { actorKey, actorNameOf, OUR_STAFF_WORDS, sameActor } from "../api/src/core.ts";
import { peopleNames } from "../api/src/studio.ts";
import { SAMPLE_SYSTEM_STAFF } from "../api/src/platform/system-identity/sample-staff.ts";
import { sourceEveryNumber } from "./fixtures/source-every-number.cjs";

const [PORT, DB] = process.argv.slice(2);
if (PORT === "4400") { console.log("refused: never the demo on :4400"); process.exit(2); }
let pass = 0, fail = 0;
const ok = (label: string, cond: unknown, info?: unknown) => { if (cond) { pass++; console.log(`PASS  ${label}`); } else { fail++; console.log(`FAIL  ${label}  ${JSON.stringify(info ?? "").slice(0, 600)}`); } };

// ------------------------------------------------------------------------------- 1. without a server
function decisions() {
  const a = "ourstaff:aaaaaaaa-0000-4000-8000-000000000001", b = "ourstaff:bbbbbbbb-0000-4000-8000-000000000002";
  ok("IJ-5 pass (key): one staff member is one key, however their id is spelt", sameActor(a, "OURSTAFF:AAAAAAAA-0000-4000-8000-000000000001") && sameActor(` ${a} `, a) && actorKey("STAFF:ABC") === "staff:abc");
  ok("IJ-5 fail (key): two staff members are two people; nobody is never anybody", !sameActor(a, b) && !sameActor("", "") && !sameActor(null, undefined) && !sameActor(a, a.slice("ourstaff:".length)));
  ok("IJ-5 pass (key): a simulated id compares as written (older rows)", sameActor("user-A", "user-A") && !sameActor("user-A", "user-B") && actorKey("user-A") === "user-A");
  const author = { user_id: actorKey(a), role: "content_publisher" }, other = { user_id: actorKey(b), role: "content_publisher" };
  ok("IJ-5 fail (canRelease): the author approving their own staff-id draft is refused", !canRelease({ author, submitter: author, approver: author, configuration_sha256: "x" }, "x").ok);
  ok("IJ-5 fail (canRelease): the submitter approving is refused, though another staff member authored", /submitter/.test((canRelease({ author: other, submitter: author, approver: author, configuration_sha256: "x" }, "x") as { reason?: string }).reason ?? ""));
  ok("IJ-5 pass (canRelease): two different staff members release", canRelease({ author, submitter: author, approver: other, configuration_sha256: "x" }, "x").ok);
  const names = new Map([[a, "Content author (Sample)"]]);
  ok("IJ-5 pass (names): older history keeps its simulated names: user-A reads 'Configuration author'", actorNameOf("user-A") === "Configuration author" && peopleNames("user-A") === "Configuration author" && peopleNames("user-A,user-B") === "Configuration author, Approver" && peopleNames("user-O,system:rules") === "Case officer, rules");
  ok("IJ-5 pass (names, review nit 4): a reader firm staff reach gives the role the column stands for", peopleNames(`${a},user-A`, "Content author") === "Content author, Configuration author" && actorNameOf(b, "Content approver") === "Content approver");
  ok("IJ-5 pass (names): our staff read their name; one no longer here reads as staff, never the raw id", peopleNames(`${a},user-B`, names) === "Content author (Sample), Approver" && actorNameOf(b, names) === OUR_STAFF_WORDS && !peopleNames(b).includes("ourstaff:"));
}

// ------------------------------------------------------------------------------- 2. through the API
async function throughApi() {
  const BASE = `http://127.0.0.1:${PORT}`;
  const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((x) => existsSync(join(x, "psql"))) ?? "";
  const sql = (q: string) => execFileSync(join(BIN, "psql"), ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio", "-d", DB, "-XAtq", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
  type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any
  const api = async (method: string, path: string, h: Record<string, string>, body?: unknown): Promise<Res> => {
    const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", connection: "close", ...h }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(180_000) });
    const t = await r.text(); let b: unknown = t || null; try { b = JSON.parse(t); } catch { /* text */ }
    return { status: r.status, body: b };
  };
  const words = (r: Res) => String(r.body?.detail ?? r.body?.message ?? r.body ?? "");
  const ours = async (email: string) => { const r = await api("POST", "/system/session/local", {}, { email, secondStep: true }); if (r.status !== 200) throw new Error(`system sign-in ${email}: ${r.status} ${JSON.stringify(r.body)}`); return { token: r.body.token as string, id: String(r.body.staffId).toLowerCase() }; };
  const email = (role: string) => SAMPLE_SYSTEM_STAFF.find((p) => p.role === role)!.email;
  const A = await ours(email("platform-content-author")), R = await ours(email("platform-content-reviewer")), P = await ours(email("platform-content-approver"));
  ok("setup: the three Sample content staff sign in (local stand-in)", !!A.token && !!R.token && !!P.token);
  const S = (t: string) => ({ "x-system-session": t });
  // A second role for one staff member, for one part: written as our console would (a grant row), ended after.
  const grant = (staff: string, role: string) => { const id = randomUUID(); sql(`insert into plat_system_role_grant (id, staff_id, role_code) values ('${id}', '${staff}', '${role}')`); return () => sql(`update plat_system_role_grant set ended_at = now() where id = '${id}'`); };

  if (!(await api("GET", "/demo/status", { "x-actor": "user-A" })).body?.loaded) await api("POST", "/demo/load", { "x-actor": "user-A" }, {});
  const wp = sql("select id from combination where combination_key = 'wp.family'");
  ok("setup: the Sample's work-permit combination exists", !!wp, wp);
  const released = () => Number(sql(`select count(*) from config_release where combination_id = '${wp}'`));
  const as = (t: string) => (method: string, path: string, body?: unknown) => api(method, path, S(t), body);
  /** The author changes the draft (one section moved) and sources its numbers, as themselves. */
  const change = async (t: string) => {
    const order = ((await as(t)("GET", `/combinations/${wp}/section-order`)).body?.order ?? []) as { key: string }[];
    const keys = order.map((x) => x.key);
    const m = await as(t)("POST", `/combinations/${wp}/sections/${keys[1]}/move`, { direction: "up", seen: keys });
    await sourceEveryNumber(as(t), wp);
    return m;
  };
  const sign = async (t: string) => {
    const items = (((await as(t)("GET", `/combinations/${wp}/review`)).body?.submission?.changeSummary ?? []) as { kind: string; key: string; needs_sme?: boolean }[]).filter((x) => x.needs_sme).map((x) => `${x.kind}|${x.key}`);
    return items.length ? as(t)("POST", `/combinations/${wp}/signoff`, { items, action: "signed" }) : { status: 200, body: "nothing to sign" };
  };
  const before = released();

  // a. one staff member who holds author and approver: changes, submits, cannot sign their own, cannot approve
  let end = grant(A.id, "platform-content-approver");   // reassigned in parts b and f
  try {
    const m = await change(A.token);
    ok("IJ-5 setup (a): the author (who also holds approver) changes the draft as themselves", m.status < 300 && sql(`select actor from audit_event where combination_id = '${wp}' and action = 'updated' order by at desc limit 1`) === `ourstaff:${A.id}`, m);
    const sub = await as(A.token)("POST", `/combinations/${wp}/submit`, { note: "IJ-5 a" });
    ok("IJ-5 setup (a): they submit it (201)", sub.status === 201 && sub.body?.submittedBy === `ourstaff:${A.id}`, sub);
    const items = (((await as(A.token)("GET", `/combinations/${wp}/review`)).body?.submission?.changeSummary ?? []) as { kind: string; key: string }[]).map((x) => `${x.kind}|${x.key}`);
    const own = await as(A.token)("POST", `/combinations/${wp}/signoff`, { items: items.slice(0, 1), action: "signed" });
    ok("IJ-5 fail (a): they cannot sign their own submission (403)", own.status === 403 && /You submitted this/.test(words(own)), own);
    const s = await sign(R.token);
    ok("IJ-5 setup (a): the reviewer signs what needs the expert", s.status < 300, s);
    const self = await as(A.token)("POST", `/combinations/${wp}/approve`);
    ok("IJ-5 fail (a): the same staff member cannot submit and approve one release (409, a different person releases it)", self.status === 409 && /a different person releases it/.test(words(self)), self);
    ok("IJ-5 fail (a): nothing was released", released() === before, released());
  } finally { end(); }

  // b. a second staff member submits the first one's change, then tries to approve it
  end = grant(P.id, "platform-content-author");
  try {
    const sub = await as(P.token)("POST", `/combinations/${wp}/submit`, { note: "IJ-5 b" });
    ok("IJ-5 setup (b): the approver (who also holds author) submits the author's change (201)", sub.status === 201 && sub.body?.submittedBy === `ourstaff:${P.id}`, sub);
    // Review finding 1: the stored id spelt in capitals, which main's `===` took for another person.
    sql(`update review_submission set submitted_by = upper(submitted_by) where id = '${sub.body?.id}'`);
    ok("IJ-5 setup (b): the stored submitter id now reads OURSTAFF:<ID> in capitals", sql(`select submitted_by from review_submission where id = '${sub.body?.id}'`) === `ourstaff:${P.id}`.toUpperCase());
    const items = (((await as(P.token)("GET", `/combinations/${wp}/review`)).body?.submission?.changeSummary ?? []) as { kind: string; key: string }[]).map((x) => `${x.kind}|${x.key}`);
    const own = await as(P.token)("POST", `/combinations/${wp}/signoff`, { items: items.slice(0, 1), action: "signed" });
    ok("IJ-5 fail (b): however the id is spelt, the submitter cannot sign their own submission (403)", own.status === 403 && /You submitted this/.test(words(own)), own);
    await sign(R.token);
    const self = await as(P.token)("POST", `/combinations/${wp}/approve`);
    ok("IJ-5 fail (b): however the id is spelt, the submitter cannot approve what they submitted (409, 'you submitted it')", self.status === 409 && /you submitted it/.test(words(self)), self);
    ok("IJ-5 fail (b): nothing was released", released() === before, released());
  } finally { end(); }

  // c. two different content staff: the author submits, the reviewer signs, the approver approves
  const sub = await as(A.token)("POST", `/combinations/${wp}/submit`, { note: "IJ-5 c" });
  ok("IJ-5 setup (c): the Sample content author submits (201)", sub.status === 201, sub);
  const s = await sign(R.token);
  ok("IJ-5 setup (c): the Sample content reviewer signs (not the submitter)", s.status < 300, s);
  const rel = await as(P.token)("POST", `/combinations/${wp}/approve`);
  ok("IJ-5 pass (c): two different content staff release it (201)", rel.status === 201 && released() === before + 1, rel);
  const row = sql(`select author_id || '|' || submitter_id || '|' || approver_id from config_release where combination_id = '${wp}' order by version desc limit 1`).split("|");
  ok("IJ-5 pass (c): the release names the author and submitter, and the approver, by their staff ids", row[0].split(",").includes(`ourstaff:${A.id}`) && !row[0].split(",").includes(`ourstaff:${P.id}`) && row[1] === `ourstaff:${A.id}` && row[2] === `ourstaff:${P.id}`, row);
  const list = await api("GET", `/releases?combination=${wp}`, { "x-actor": "user-A" });
  const top = (list.body ?? [])[0];
  // Lead 8's ruling on #6888 (Question 9): /api/releases is a case-side read firm staff reach too, so our staff show by
  // role there, never by name or id; the Studio's own pages (the combination, below) name them.
  ok("IJ-5 pass (c): the releases list (firm staff read it too) says their roles, never their names or ids", list.status === 200 && top?.names?.submitter === "Content author" && top?.names?.approver === "Content approver" && /Content author/.test(top?.names?.author ?? "") && !/ourstaff:|\(Sample\)/.test(JSON.stringify(top?.names)), top?.names);
  const combo = await as(R.token)("GET", `/combinations/${wp}`);
  ok("IJ-5 pass (c): the combination's releases say who approved by name", combo.status === 200 && combo.body?.releases?.[0]?.approver === "Content approver (Sample)", combo.body?.releases?.[0]?.approver);

  // f. breaker Blocker (round 1): a draft with no author found (its one change, a form's role, was proposed and approved
  // on To review, so it left no draft row and no authoring line on the combination) still refuses its submitter. Setup:
  // the Sample's one retired form line written as user-A (which always counted as an author) is set aside by SQL, as the
  // breaker did; the draft's fingerprint does not change.
  sql(`update combination_form set status = 'SUPERSEDED' where combination_id = '${wp}' and status = 'RETIRED'`);
  const role = await as(A.token)("POST", `/library/forms/${encodeURIComponent("IMM 1295")}/role`, { role: "family_information", reason: "IJ-5: a role-only change" });
  const roleOk = await as(R.token)("POST", `/library/changes/${role.body?.id}/approve`, {});
  ok("IJ-5 setup (f): the author proposes a form's role and the reviewer approves it on To review", role.status < 300 && roleOk.status < 300, { role: role.status, roleOk: roleOk.status, body: words(roleOk) });
  end = grant(A.id, "platform-content-approver");
  try {
    const roleSub = await as(A.token)("POST", `/combinations/${wp}/submit`, { note: "IJ-5 f" });
    ok("IJ-5 setup (f): the author (who also holds approver) submits the role-only draft (201)", roleSub.status === 201, roleSub);
    await sign(R.token);
    const n = released(), self = await as(A.token)("POST", `/combinations/${wp}/approve`);
    ok("IJ-5 fail (f, breaker Blocker): with no author found, the submitter still cannot approve (409, 'you submitted it')", self.status === 409 && /you submitted it/.test(words(self)) && released() === n, self);
  } finally { end(); }

  // d. older history: a line written as user-A still reads 'Configuration author'; our staff's lines read their name
  const old = await api("PATCH", `/combinations/${wp}`, { "x-actor": "user-A" }, { description: `IJ-5 written as user-A ${Date.now().toString(36)}` });   // a local copy's simulated person, as older history was written
  ok("IJ-5 setup (d): a line written as user-A on this local copy", old.status === 200, old.status);
  const feed = await api("GET", "/activity", { "x-actor": "user-A" });
  const rows = (feed.body ?? []) as { actor: string; who: string }[];
  const oldLine = rows.find((r) => r.actor === "user-A"), staffLine = rows.find((r) => r.actor === `ourstaff:${A.id}`);
  ok("IJ-5 pass (d): an old line written as user-A still reads 'Configuration author'", feed.status === 200 && oldLine?.who === "Configuration author", oldLine);
  ok("IJ-5 pass (d): our staff's line reads their name, not their id", staffLine?.who === "Content author (Sample)", staffLine);
  const fr = await api("POST", "/platform/session/local", {}, { firmKey: "sample-firm", actorId: "user-R", secondStep: true });
  const firmFeed = await api("GET", "/activity", { "x-staff-session": String(fr.body?.token ?? "") });
  const firmLine = ((firmFeed.body ?? []) as { actor: string; who: string }[]).find((r) => r.actor === `ourstaff:${A.id}`);
  const firmOurs = ((firmFeed.body ?? []) as { actor: string; who: string; summary: string }[]).filter((r) => /^ourstaff:/.test(r.actor));
  ok("IJ-5 fail (d, Lead 8 on #6888): a firm's staff member never reads our staff's names: 'ExpatReady staff member', and the line's words without the name", firmFeed.status === 200 && firmLine?.who === "ExpatReady staff member" && firmOurs.length > 0 && firmOurs.every((r) => r.who === "ExpatReady staff member" && r.summary.startsWith("ExpatReady staff member ") && !/\(Sample\)|ourstaff:/.test(`${r.who} ${r.summary} ${JSON.stringify((r as { detail?: unknown }).detail ?? null)}`)), { status: firmFeed.status, firmLine, n: firmOurs.length });

  // e. a library change on To review (P-65, P-266: decided by a second person), its proposer's id spelt in capitals
  const ws = sql(`select workspace_id from combination where id = '${wp}'`), lc = randomUUID();
  sql(`insert into library_change (id, workspace_id, kind, key, label, action, reason, status, proposed_by) values ('${lc}', '${ws}', 'section', 'ij5_${lc.slice(0, 8)}', 'IJ-5 check', 'RENAME', 'IJ-5: a second person decides', 'WAITING', upper('ourstaff:${A.id}'))`);
  const mineBack = await as(A.token)("POST", `/library/changes/${lc}/return`, { note: "IJ-5: returned by its proposer" });
  ok("IJ-5 fail (e): the proposer cannot decide their own library change, however their id is spelt (403)", mineBack.status === 403 && /A different person decides/.test(JSON.stringify(mineBack.body)) && sql(`select status from library_change where id = '${lc}'`) === "WAITING", mineBack);
  const otherBack = await as(R.token)("POST", `/library/changes/${lc}/return`, { note: "IJ-5: returned by a second person" });
  ok("IJ-5 pass (e): another content staff member decides it (returned)", otherBack.status < 300 && sql(`select status || '|' || decided_by from library_change where id = '${lc}'`) === `RETURNED|ourstaff:${R.id}`, otherBack);

  // g. breaker m5 (round 2): a stale save of a document line our staff saved last answers 409 naming them, never 500. The
  // name is read in the save's own transaction (25 at once used to fill the connection pool: P2028, 500s).
  const cfg = (await as(A.token)("GET", `/combinations/${wp}/config`)).body, req = cfg?.snapshot?.document_requirements?.[0];
  const reqBody = (base?: string) => ({ documentTypeKey: req.document_type_key, attachMode: req.base_or_conditional === "conditional" ? "ANSWER_CONDITIONAL" : "COMBINATION_MANDATORY", condition: req.condition, conditionPlain: req.condition_plain, appliesToRoles: req.who, providedBy: req.provided_by, sourceQuote: req.source_quote, sourceFile: req.source_file, ...(base ? { baseRevision: base } : {}) });
  const reqPath = `/combinations/${wp}/requirements/${encodeURIComponent(req?.lineage ?? "")}`;
  const mine = await as(A.token)("PATCH", reqPath, reqBody());
  ok("IJ-5 setup (g): the author saves a document line, so its newest row is theirs", !!req && mine.status < 300, { req: !!req, status: mine.status, body: words(mine) });
  const stale = await Promise.all(Array.from({ length: 25 }, () => as(A.token)("PATCH", reqPath, reqBody("2020-01-01T00:00:00.000Z"))));
  const tally: Record<number, number> = {}; for (const r of stale) tally[r.status] = (tally[r.status] ?? 0) + 1;
  ok("IJ-5 fail (g, breaker m5): 25 stale saves at once each answer 409 'Changed by Content author (Sample)', none 500", stale.every((r) => r.status === 409 && /Changed by Content author \(Sample\)/.test(words(r))), tally);
}

decisions();
if (PORT && DB) await throughApi(); else console.log("INFO  part 2 skipped: no <port> <db> given");
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
