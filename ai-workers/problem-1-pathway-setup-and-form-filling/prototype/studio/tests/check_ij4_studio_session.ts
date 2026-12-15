// IJ-4 (P-841 ruling 4; design/front-door-concept-2026-11-25.md §5): the Studio's API on our own staff's sign-in (PF-4s).
// Configuration routes take the person from one of our staff's sessions (x-system-session), never a firm session; the
// Studio's duties come from the new keys system/content:author|review|sme|approve on three content roles; three Sample
// content staff are seeded on Local. Each rule has a pass and a fail.
//   1. without a server: the roles and their duties; the Studio paths; the audit rule for our staff's configuration lines.
//   2. an isolated copy through the API (both local sign-in stand-ins):
//      a. the Sample content author's token edits a combination as that staff member (the line names ourstaff:<id>),
//         whatever x-actor names; who-am-I answers their name; the reviewer's and the approver's tokens cannot edit (403);
//      b. a firm Owner's token is refused (403) on every configuration write, as x-staff-session, as x-system-session and
//         as Authorization; nothing written;
//      c. a support-only token is refused (403 NOT_CONTENT_STAFF) on every configuration write (the author steps) and on
//         a read; one REFUSED line in plat_system_audit; nothing written;
//      d. a made-up session is 401; a deactivated author's session is 401.
// Mutation (named in the PR): in features/studio-staff-door.ts, drop the `if (!actor.duties.length)` refusal → Support's
// reads answer 200 and part c fails; drop `x-actor` replacement → part a's line names user-A or 401s.
// No model call, US$0. Run from prototype/ (never :4400; run-suites.sh reads the next line, then stops the copy):
//   zsh studio/tools/isolated.sh rt_ij4 4593 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_ij4_studio_session.ts 4593 xr_studio_rt_ij4
// By hand: start with --ttl 60, run tsx with --tsconfig studio/api/tsconfig.json, then isolated.sh rt_ij4 4593 stop.
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { apartFromRequest, CASE_SIDE, need, starterOf, STUDIO_SIDE, studioSessionRequest } from "../api/src/core.ts";
import { contentActorOf } from "../api/src/features/studio-staff-door.ts";
import { stopFinderRun } from "../api/src/finder.ts";
import { AuditEventAdapter, AuditRefused } from "../api/src/platform/audit/audit-event.ts";
import { requestScope } from "../api/src/platform/observability/log.ts";
import { CONTENT_DUTY_KEYS, contentDutiesOf, SYSTEM_ROLES } from "../api/src/platform/system-identity/keys.ts";
import { SAMPLE_SYSTEM_STAFF } from "../api/src/platform/system-identity/sample-staff.ts";

const [PORT, DB] = process.argv.slice(2);
if (PORT === "4400") { console.log("refused: never the demo on :4400"); process.exit(2); }
const STUDIO = join(import.meta.dirname, "..");
let pass = 0, fail = 0;
const ok = (label: string, cond: unknown, info?: unknown) => { if (cond) { pass++; console.log(`PASS  ${label}`); } else { fail++; console.log(`FAIL  ${label}  ${JSON.stringify(info ?? "").slice(0, 600)}`); } };
const MIG = readFileSync(join(STUDIO, "prisma", "migrations", "20261214130000_platform-system__ij4_content_roles", "migration.sql"), "utf8");
/** The keys each content role holds, as the migration seeds them. */
const keysOf = (role: string) => [...MIG.matchAll(new RegExp(`\\('${role}', '(system/content:[a-z]+)'\\)`, "g"))].map((m) => m[1]).sort();

// ------------------------------------------------------------------------------- 1. without a server
async function decisions() {
  ok("IJ-4 pass (roles): the three content roles join the six, with their display names", SYSTEM_ROLES["platform-content-author"] === "Content author" && SYSTEM_ROLES["platform-content-reviewer"] === "Content reviewer" && SYSTEM_ROLES["platform-content-approver"] === "Content approver" && Object.keys(SYSTEM_ROLES).length === 9);
  const author = contentActorOf({ staffId: "AAAAAAAA-0000-4000-8000-000000000001", name: "Content author (Sample)", roles: ["platform-content-author"], keys: keysOf("platform-content-author") });
  const reviewer = contentActorOf({ staffId: "aaaaaaaa-0000-4000-8000-000000000002", name: "R", roles: ["platform-content-reviewer"], keys: keysOf("platform-content-reviewer") });
  const approver = contentActorOf({ staffId: "aaaaaaaa-0000-4000-8000-000000000003", name: "A", roles: ["platform-content-approver"], keys: keysOf("platform-content-approver") });
  ok("IJ-4 pass (duties): the content author authors and reviews; the id is their ourstaff word (lower case); the Studio is theirs", author.duties.join() === "author,review" && author.id === "ourstaff:aaaaaaaa-0000-4000-8000-000000000001" && author.area === "studio" && author.role === "ExpatReady staff · Content author", author);
  ok("IJ-4 pass (duties): the content reviewer reviews and signs off as the SME; the approver reviews and approves", reviewer.duties.join() === "review,sme" && approver.duties.join() === "review,approve", { r: reviewer.duties, a: approver.duties });
  ok("IJ-4 fail (duties): only the author holds the author duty; no other key (Support's, a firm's agent/*) gives a Studio duty", !reviewer.duties.includes("author") && !approver.duties.includes("author") && contentDutiesOf(["system/firm:read", "system/support:reply", "agent/case:edit", "system/content:authorx"]).length === 0);
  ok("IJ-4 pass (keys): the four keys are named system/content:author|review|sme|approve", Object.values(CONTENT_DUTY_KEYS).join() === "system/content:author,system/content:review,system/content:sme,system/content:approve");
  const seeded = SAMPLE_SYSTEM_STAFF.filter((p) => p.role.startsWith("platform-content-") && p.role !== "platform-content-publisher");
  ok("IJ-4 pass (seed): three Sample content staff, one per content role, labelled Sample", seeded.length === 3 && new Set(seeded.map((p) => p.role)).size === 3 && seeded.every((p) => /\(Sample\)$/.test(p.displayName) && p.email.endsWith("@expatready.example.com")), seeded);

  const h = (o: Record<string, string>) => o;
  ok("IJ-4 pass (paths): a configuration path with our staff's session is the Studio door's (combinations, catalogue, who-am-I)", ["/api/combinations/x", "/api/catalogue", "/api/session", "/api/library/fields"].every((p) => STUDIO_SIDE(p) && studioSessionRequest(h({ "x-system-session": "t" }), p)));
  ok("IJ-4 fail (paths): the case side, our console, the platform, a link and the health checks are never the Studio door's", ["/api/runtime/cases", "/api/releases", "/api/activity", "/api/system/me", "/api/platform/me", "/api/front-office/leads", "/api/link/open", "/api/portal/x", "/api/health/ready", "/api/hooks/x", "/api/public/plans"].every((p) => !studioSessionRequest(h({ "x-system-session": "t", "x-staff-session": "t" }), p)) && CASE_SIDE.test("/api/releases"));
  ok("IJ-4 fail (paths): a configuration path with no session header is not the door's (x-actor decides on Local, as before)", !studioSessionRequest(h({ "x-actor": "user-A" }), "/api/combinations/x"));

  // AUD-3a kept: our staff's word only in our staff's request, and there only a configuration line.
  const adapter = new AuditEventAdapter(), tx = {} as never, ws = randomUUID();
  const ourCtx = (actor: string, fn: () => Promise<void>) => requestScope.run({ correlationId: randomUUID(), firmId: () => undefined, audit: () => ({ actor, actorType: "OUR_STAFF" as const }) } as never, fn);
  const refusal = async (fn: () => Promise<void>) => { try { await fn(); return "written"; } catch (e) { return e instanceof AuditRefused ? e.message : `other: ${String(e).slice(0, 120)}`; } };
  const line = (actor: string, entity = "combination", extra: object = {}) => ({ workspaceId: ws, actor, action: "updated", entity, entityKey: "k", summary: "s", ...extra });
  const firmCtx = (fn: () => Promise<void>) => requestScope.run({ correlationId: randomUUID(), firmId: () => undefined, audit: () => ({ actor: "staff:00000000-0000-4000-8000-000000000009", actorType: "FIRM_STAFF" as const }) } as never, fn);
  const inFirm = await refusal(() => firmCtx(() => adapter.record(tx, line(author.id))));
  ok("IJ-4 fail (audit): an ourstaff word in a firm staff member's signed-in request is refused", /never written in another person's signed-in request/.test(inFirm), inFirm);
  const other = await refusal(() => ourCtx(author.id, () => adapter.record(tx, line(reviewer.id))));
  ok("IJ-4 fail (audit): in our staff's request, a line under another staff member's word is refused", /this request is ourstaff:/.test(other), other);
  const onCase = await refusal(() => ourCtx(author.id, () => adapter.record(tx, line(author.id, "case"))));
  const withCase = await refusal(() => ourCtx(author.id, () => adapter.record(tx, line(author.id, "combination", { caseId: randomUUID() }))));
  ok("IJ-4 fail (audit): our staff's line naming a case (by entity or by id) is refused: configuration lines only", /configuration lines only/.test(onCase) && /configuration lines only/.test(withCase), { onCase, withCase });
  const simulated = await refusal(() => ourCtx(author.id, () => adapter.record(tx, line("user-A"))));
  ok("IJ-4 fail (audit): in our staff's request, a simulated person's word is refused (AUD-3a)", /our staff's \(OUR_STAFF\), so its line names them/.test(simulated), simulated);
  // Review I1 (round 1): a configuration step's automatic line (Audit.log's "system" → system:studio, "rules" →
  // system:rules), written inside our staff's request (an approval returned by its in-transaction re-check), is that
  // staff member's line (AUD-3a: in a signed-in request the line names the request's own actor), never refused.
  const written: { actor?: string; actorType?: string }[] = [];
  const fakeTx = { auditEvent: { create: async (a: { data: { actor: string; actorType: string } }) => { written.push(a.data); return a.data; } } } as never;
  const auto = await refusal(() => ourCtx(author.id, async () => { await adapter.record(fakeTx, line("system:studio")); await adapter.record(fakeTx, line("system:rules")); }));
  ok("IJ-4 pass (audit, review I1): in our staff's request an automatic system:studio or system:rules configuration line is written as that staff member", auto === "written" && written.length === 2 && written.every((w) => w.actor === author.id && w.actorType === "OUR_STAFF"), { auto, written });
  const autoCase = await refusal(() => ourCtx(author.id, () => adapter.record(fakeTx, line("system:studio", "case"))));
  ok("IJ-4 fail (audit, review I1): an automatic line on a case is still refused in our staff's request", /configuration lines only/.test(autoCase), autoCase);
  // Breaker M1: a configuration step run after its request (a form finder or AI draft step) writes under its starter's
  // own word outside any signed-in request; never on a case.
  const deferred = await refusal(() => adapter.record(fakeTx, line(author.id)));
  ok("IJ-4 pass (audit, breaker M1): outside any signed-in request a configuration line under its starter's ourstaff word is written, as OUR_STAFF", deferred === "written" && written.at(-1)?.actor === author.id && written.at(-1)?.actorType === "OUR_STAFF", { deferred, last: written.at(-1) });
  const deferredCase = await refusal(() => adapter.record(fakeTx, line(author.id, "case")));
  ok("IJ-4 fail (audit, breaker M1): outside a request an ourstaff line on a case is still refused", /configuration lines only/.test(deferredCase), deferredCase);
  const outsideAuto = await refusal(() => adapter.record(fakeTx, line("system:studio")));
  ok("IJ-4 pass (audit, review I1): outside our staff's request an automatic line keeps its system:studio word", outsideAuto === "written" && written.at(-1)?.actor === "system:studio" && written.at(-1)?.actorType === "SYSTEM", { outsideAuto, last: written.at(-1) });
  // Review finding 5: two content staff draft at once. The queue starts Y's step from the end of X's step (pump in
  // .finally), so without apartFromRequest Y's step runs in X's request and Y's own lines are refused.
  const twoStarters = async (apart: boolean) => {
    let out = "not run";
    await ourCtx(author.id, async () => {
      const next = () => adapter.record(fakeTx, line(reviewer.id)).then(() => "written", (e) => String((e as Error).message));
      await Promise.resolve().finally(async () => { out = await (apart ? apartFromRequest("ai-step:test-y", next) : next()); });
    });
    return out;
  };
  ok("IJ-4 fail (review finding 5, control): a step started inside X's request cannot write Y's line", /our staff|OUR_STAFF|ourstaff/.test(await twoStarters(false)));
  const yLine = await twoStarters(true);
  ok("IJ-4 pass (review finding 5): a queued step started apart from X's request writes its own starter Y's line", yLine === "written" && written.at(-1)?.actor === reviewer.id, yLine);
  ok("IJ-4 pass (review finding 8): that step's line keeps a correlation id of its own (job:<step>), never none and never X's", (written.at(-1) as { correlationId?: string } | undefined)?.correlationId === "job:ai-step:test-y", written.at(-1));
  // Review nit 6: a starter deactivated since the launch holds no duty, so the finder's need(actor, "author") stops the run.
  const fakeDb = (status: string) => ({ platSystemStaff: { findUnique: async () => ({ id: "aaaaaaaa-0000-4000-8000-000000000001", displayName: "Content author (Sample)", status, grants: [{ roleCode: "platform-content-author" }] }) }, platSystemRolePermission: { findMany: async () => keysOf("platform-content-author").map((permissionKey) => ({ permissionKey })) } }) as never;
  const live = await starterOf(fakeDb("ACTIVE"), author.id), gone = await starterOf(fakeDb("DEACTIVATED"), author.id);
  const stopped = (() => { try { need(gone, "author"); return "ran"; } catch (e) { return String((e as Error).message); } })();
  ok("IJ-4 fail (review nit 6): a starter deactivated since the launch has no duty, so the finder's author check stops the run", live.duties.join() === "author,review" && gone.duties.length === 0 && stopped !== "ran", { live: live.duties, gone: gone.duties, stopped });
  // Review nit 11: a finder run its starter's duty check refused is FAILED, and so are its steps: none stays WAITING.
  const rows = { batch: [{ id: "b1", status: "RUNNING", message: "" }], job: [...["RUNNING", "WAITING", "WAITING", "WAITING", "WAITING", "WAITING"].map((status, i) => ({ id: `j${i}`, batchId: "b1", status, message: "" })),
    { id: "done", batchId: "b1", status: "COMPLETED", message: "kept" }, { id: "cancelled", batchId: "b1", status: "CANCELLED", message: "kept" },
    { id: "other-wait", batchId: "b2", status: "WAITING", message: "kept" }, { id: "other-run", batchId: "b2", status: "RUNNING", message: "kept" }] };
  const hit = (r: Record<string, unknown>, w: Record<string, unknown>) => Object.entries(w).every(([k, v]) => v && typeof v === "object" && "in" in v ? (v as { in: unknown[] }).in.includes(r[k]) : r[k] === v);
  const upd = (list: Record<string, unknown>[]) => ({ updateMany: async (a: { where: Record<string, unknown>; data: Record<string, unknown> }) => { const m = list.filter((r) => hit(r, a.where)); m.forEach((r) => Object.assign(r, a.data)); return { count: m.length }; } });
  await stopFinderRun({ aiBatch: upd(rows.batch), draftingJob: upd(rows.job) } as never, "b1", new Error("Only the content author can do this."));
  ok("IJ-4 fail (review nit 11): a refused finder run is FAILED with the reason, its running step FAILED and its waiting steps SKIPPED (none left WAITING)",
    rows.batch[0].status === "FAILED" && /stopped: Only the content author/.test(rows.batch[0].message) && rows.job[0].status === "FAILED" && rows.job.slice(1, 6).every((j) => j.status === "SKIPPED" && /stopped before this step/.test(j.message))
    && rows.job.slice(6).map((j) => `${j.id}:${j.status}:${j.message}`).join() === "done:COMPLETED:kept,cancelled:CANCELLED:kept,other-wait:WAITING:kept,other-run:RUNNING:kept", rows);
  // (review nit 14: a step already ended, and another run's steps, are never touched)
  const src = (f: string) => readFileSync(join(STUDIO, "api", "src", f), "utf8");
  ok("IJ-4 pass (review finding 5): the AI queue and the form finder start each step apart from the request", /apartFromRequest\(`ai-step:\$\{id\}`, \(\) => this\.step\(id\)\)/.test(src("ai.ts")) && /apartFromRequest\(`finder:\$\{batchId\}`, \(\) => this\.execute\(batchId\)\)\.catch\(\(e\) => stopFinderRun\(/.test(src("finder.ts")));
  ok("IJ-4 pass (review nits 6, 9): the finder run and the AI draft step both re-check their starter's author duty", [src("ai.ts"), src("finder.ts")].every((f) => /await starterOf\([^\n]*\n\s*need\(actor, "author"\)/.test(f)));

}

// ------------------------------------------------------------------------------- 2. through the API
/** Every configuration write the code declares (the Studio side: not the case side and not another guard's paths), as
 *  check_ij3_no_actor_header.ts sweeps them. The demo's actions (/api/demo) are not the Studio side (core.ts NOT_STUDIO,
 *  breaker M2): part (e) checks them on their own. */
function writes(): { method: string; path: string }[] {
  const files = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : p.endsWith(".ts") ? [p] : []; });
  const out = new Map<string, { method: string; path: string }>();
  for (const f of files(join(STUDIO, "api", "src"))) {
    const t = readFileSync(f, "utf8");
    if (!t.includes("@Controller(")) continue;
    let prefix: string | null = null;
    for (const l of t.split("\n")) {
      if (/^\s*(\/\/|\*|\/\*\*)/.test(l)) continue;
      const c = /@Controller\((?:"([^"]*)")?\)/.exec(l);
      if (c) prefix = c[1] ?? "";
      if (prefix === null) continue;
      for (const m of l.matchAll(/@(Post|Put|Patch|Delete)\((?:"([^"]*)")?\)/g)) {
        const raw = `/${prefix}/${m[2] ?? ""}`.replace(/\/+/g, "/").replace(/\/$/, "");
        const path = raw.replace(/:[A-Za-z_]+(\([^)]*\))?\??/g, () => randomUUID()).replace(/\*/g, "x");
        if (!STUDIO_SIDE(path)) continue;
        out.set(`${m[1].toUpperCase()} ${raw}`, { method: m[1].toUpperCase(), path });
      }
    }
  }
  return [...out.values()];
}

async function throughApi() {
  const BASE = `http://127.0.0.1:${PORT}`;
  const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
  const sql = (q: string) => execFileSync(join(BIN, "psql"), ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio", "-d", DB, "-XAtq", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
  type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any
  const api = async (method: string, path: string, h: Record<string, string>, body?: unknown): Promise<Res> => {
    const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", connection: "close", ...h }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(120_000) });
    const t = await r.text(); let b: unknown = t || null; try { b = JSON.parse(t); } catch { /* text */ }
    return { status: r.status, body: b };
  };
  const ours = async (email: string) => { const r = await api("POST", "/system/session/local", {}, { email, secondStep: true }); if (r.status !== 200) throw new Error(`system sign-in ${email}: ${r.status} ${JSON.stringify(r.body)}`); return { token: r.body.token as string, id: String(r.body.staffId).toLowerCase() }; };
  const email = (role: string) => SAMPLE_SYSTEM_STAFF.find((p) => p.role === role)!.email;
  const author = await ours(email("platform-content-author")), reviewer = await ours(email("platform-content-reviewer")), approver = await ours(email("platform-content-approver")), support = await ours(email("platform-support"));
  ok("setup: the three Sample content staff and Support sign in (seeded on Local, local stand-in)", !!author.token && !!reviewer.token && !!approver.token && !!support.token);
  const roleRows = sql(`select string_agg(r.code || '=' || p.permission_key, ',' order by r.code, p.permission_key) from plat_system_role r join plat_system_role_permission p on p.role_code = r.code where p.permission_key like 'system/content:%'`);
  ok("IJ-4 pass (migration): exactly the three content roles hold the system/content keys", roleRows === "platform-content-approver=system/content:approve,platform-content-approver=system/content:review,platform-content-author=system/content:author,platform-content-author=system/content:review,platform-content-reviewer=system/content:review,platform-content-reviewer=system/content:sme", roleRows);
  const fr = await api("POST", "/platform/session/local", {}, { firmKey: "sample-firm", actorId: "user-R", secondStep: true });
  const firmOwner = fr.body?.token as string;
  ok("setup: the Sample firm's Owner signs in (firm local stand-in)", fr.status === 200 && !!firmOwner, fr.status);

  // A combination to edit: any on this copy; the Sample inputs loaded first when there is none.
  const pick = async () => sql(`select coalesce((select id::text from combination order by created_at limit 1), '')`);
  let comb = await pick();
  if (!comb) { await api("POST", "/demo/load", { "x-actor": "user-A" }, {}); comb = await pick(); }
  ok("setup: a combination exists on this copy", !!comb, comb);
  const S = (t: string) => ({ "x-system-session": t });

  // a. the content author edits as themselves, whatever x-actor names
  const who = await api("GET", "/session", { ...S(author.token), "x-actor": "user-B" });
  ok("IJ-4 pass (a): who-am-I with the author's token answers the Sample content author, not the header's user-B", who.status === 200 && who.body?.actor?.name === "Content author (Sample)" && who.body?.actor?.id === `ourstaff:${author.id}`, who.body?.actor);
  const words = `IJ-4 description ${Date.now().toString(36)}`;
  const edit = await api("PATCH", `/combinations/${comb}`, { ...S(author.token), "x-actor": "user-B" }, { description: words });
  ok("IJ-4 pass (a): the content author's token edits the combination (200)", edit.status === 200 && edit.body?.description === words, edit);
  const by = sql(`select actor || '|' || actor_type || '|' || summary from audit_event where combination_id = '${comb}' and action = 'updated' order by at desc limit 1`).split("|");
  ok("IJ-4 pass (a): the change is written as that staff member (ourstaff:<id>, OUR_STAFF), with their name", by[0] === `ourstaff:${author.id}` && by[1] === "OUR_STAFF" && by[2].startsWith("Content author (Sample)"), by);
  const read = await api("GET", `/combinations/${comb}`, S(author.token));
  ok("IJ-4 pass (a): the author's token reads the configuration (200)", read.status === 200, read.status);
  for (const [name, t] of [["content reviewer", reviewer.token], ["content approver", approver.token]] as const) {
    const r = await api("PATCH", `/combinations/${comb}`, { ...S(t), "x-actor": "user-A" }, { description: "not theirs" });
    ok(`IJ-4 fail (a): the ${name}'s token cannot edit (403, no author duty), even with x-actor user-A`, r.status === 403, r);
  }
  ok("IJ-4 fail (a): nothing the refused edits sent was written", sql(`select description from combination where id = '${comb}'`) === words);
  const reviewerRead = await api("GET", `/combinations/${comb}/review`, S(reviewer.token));
  ok("IJ-4 pass (a): the content reviewer reads the review page (200)", reviewerRead.status === 200, reviewerRead.status);

  // e. breaker M1: the form finder a content author starts runs as them (its background steps read their starter), never
  // as a simulated person, and is not stopped by the audit trail
  const t0 = sql("select now()::text");
  const plan = await api("POST", `/combinations/${comb}/forms/find/plan`, S(author.token), { mode: "rules" });
  const find = await api("POST", `/combinations/${comb}/forms/find`, S(author.token), { mode: "rules", planSha256: plan.body?.plan_sha256, idempotencyKey: `ij4-${randomUUID()}` });
  const batch = String(find.body?.id ?? find.body?.batchId ?? find.body?.batch?.id ?? "");
  let state = "";
  for (let i = 0; i < 240 && batch; i++) { state = sql(`select status || '|' || coalesce(message, '') || '|' || started_by from ai_batch where id = '${batch}'`); if (!/^(QUEUED|RUNNING)\|/.test(state)) break; await new Promise((r) => setTimeout(r, 500)); }   // Flaky-reason: waits for the finder's own background steps to end; the assertion below is made once
  ok("IJ-4 pass (e, breaker M1): the content author starts the form finder (rules, no AI) as themselves", find.status < 300 && !!batch && state.endsWith(`|ourstaff:${author.id}`), { plan: plan.status, find, state });
  ok("IJ-4 fail (e, breaker M1): its run is not stopped by the audit trail (never \"audit line refused\", never FAILED)", !!state && !/^FAILED\|/.test(state) && !/audit line refused/.test(state), state);
  const finderBy = sql(`select coalesce(string_agg(distinct actor, ','), '') from audit_event where (combination_id = '${comb}' or summary like '%form finder%') and at >= '${t0}'::timestamptz and actor like 'user-%'`);
  ok("IJ-4 fail (e, breaker M1): no line of the author's run names a simulated person", finderBy === "", finderBy);
  const corr = sql(`select count(*) filter (where correlation_id is null) || '|' || count(*) filter (where correlation_id = 'job:finder:${batch}') from audit_event where actor = 'ourstaff:${author.id}' and at >= '${t0}'::timestamptz`);
  ok("IJ-4 pass (e, review finding 8): every line of the author's finder run has a correlation id; the run's own lines carry job:finder:<batch>", /^0\|[1-9]/.test(corr), corr);
  // e. breaker M2: the demo's actions are not the Studio door's (Local-only tooling; the story writes as its personas)
  const demo = await api("GET", "/demo/status", { ...S(support.token), "x-actor": "user-A" });
  ok("IJ-4 pass (e, breaker M2): /api/demo is not the Studio door's: a session header there is not read (x-actor decides on Local)", demo.status === 200, demo.status);

  // b. a firm Owner's token on every configuration write; c. a support-only token on every configuration write
  const all = writes(), counts = () => sql("select (select count(*) from audit_event) || ':' || (select count(*) from combination) || ':' || (select md5(coalesce(string_agg(id::text || coalesce(description, '') || participants_version, ',' order by id), '')) from combination)");
  ok("setup: the sweep found the configuration writes (at least 100; PATCH /combinations/:id in it)", all.length >= 100 && all.some((r) => r.method === "PATCH" && /^\/api\/combinations\/[0-9a-f-]{36}$/.test(r.path)), all.length);
  const before = counts();
  const supportLines = () => Number(sql(`select count(*) from plat_system_audit where staff_id = '${support.id}' and outcome = 'REFUSED' and code = 'NOT_CONTENT_STAFF'`)), linesBefore = supportLines();
  const wrong: Record<string, string[]> = { firmHeader: [], firmAsOurs: [], firmBearer: [], support: [] };
  const target = (p: string) => p.replace(/^\/api/, "").replace(/^\/combinations\/[0-9a-f-]{36}/, `/combinations/${comb}`);
  for (const r of all) {
    const p = target(r.path);
    const a = await api(r.method, p, { "x-staff-session": firmOwner, "x-actor": "user-A" }, {});
    if (a.status !== 403 || a.body?.code !== "FIRM_SESSION_REFUSED") wrong.firmHeader.push(`${r.method} ${r.path} → ${a.status} ${a.body?.code ?? ""}`);
    const b = await api(r.method, p, { "x-system-session": firmOwner, "x-actor": "user-A" }, {});
    if (b.status !== 403 || b.body?.code !== "FIRM_SESSION_REFUSED") wrong.firmAsOurs.push(`${r.method} ${r.path} → ${b.status} ${b.body?.code ?? ""}`);
    const c = await api(r.method, p, { authorization: `Bearer ${firmOwner}`, "x-actor": "user-A" }, {});
    if (c.status !== 403) wrong.firmBearer.push(`${r.method} ${r.path} → ${c.status}`);
    const d = await api(r.method, p, { "x-system-session": support.token, "x-actor": "user-A" }, {});
    if (d.status !== 403 || d.body?.code !== "NOT_CONTENT_STAFF") wrong.support.push(`${r.method} ${r.path} → ${d.status} ${d.body?.code ?? ""}`);
  }
  ok(`IJ-4 fail (b): a firm Owner's token as x-staff-session is 403 FIRM_SESSION_REFUSED on every configuration write (${all.length})`, wrong.firmHeader.length === 0, wrong.firmHeader.slice(0, 10));
  ok(`IJ-4 fail (b): a firm Owner's token as x-system-session is 403 FIRM_SESSION_REFUSED on every configuration write`, wrong.firmAsOurs.length === 0, wrong.firmAsOurs.slice(0, 10));
  ok(`IJ-4 fail (b): a firm Owner's token as Authorization is 403 on every configuration write`, wrong.firmBearer.length === 0, wrong.firmBearer.slice(0, 10));
  ok(`IJ-4 fail (c): a support-only token is 403 NOT_CONTENT_STAFF on every configuration write (the author steps)`, wrong.support.length === 0, wrong.support.slice(0, 10));
  ok("IJ-4 fail (b, c): the refused writes wrote nothing (no audit line, no combination change)", counts() === before, { before, after: counts() });
  const supRead = await api("GET", `/combinations/${comb}`, S(support.token));
  ok("IJ-4 fail (c): a support-only token is refused a configuration read too (403 NOT_CONTENT_STAFF), in plain words", supRead.status === 403 && supRead.body?.code === "NOT_CONTENT_STAFF" && /content role/.test(supRead.body?.detail ?? ""), supRead);
  const refusedLines = supportLines() - linesBefore;
  ok("IJ-4 pass (c): each refusal of Support is one REFUSED line naming them (SA-7-20)", refusedLines === all.length + 1, { refusedLines, expected: all.length + 1 });

  // d. sessions that are not valid
  const madeUp = await api("PATCH", `/combinations/${comb}`, { "x-system-session": "not-a-session", "x-actor": "user-A" }, { description: "made up" });
  ok("IJ-4 fail (d): a made-up session is 401, never the header's simulated person", madeUp.status === 401, madeUp);
  const empty = await api("GET", `/combinations/${comb}`, { "x-system-session": "", "x-actor": "user-A" });
  ok("IJ-4 fail (d): an empty session header is 401, never the header's simulated person", empty.status === 401, empty);
  const local = await api("PATCH", `/combinations/${comb}`, { "x-actor": "user-A" }, { description: words });
  ok("IJ-4 control (d): with no session header the simulated person still decides on a local copy (200; IJ-6 retires it)", local.status === 200, local.status);
  sql(`update plat_system_staff set status = 'DEACTIVATED' where id = '${author.id}'`);
  try {
    const gone = await api("PATCH", `/combinations/${comb}`, S(author.token), { description: "after deactivation" });
    ok("IJ-4 fail (d): a deactivated author's session is 401 STAFF_NOT_ACTIVE and writes nothing", gone.status === 401 && gone.body?.code === "STAFF_NOT_ACTIVE" && sql(`select description from combination where id = '${comb}'`) === words, gone);
  } finally { sql(`update plat_system_staff set status = 'ACTIVE' where id = '${author.id}'`); }
}

await decisions();
if (PORT && DB) await throughApi(); else console.log("INFO  part 2 skipped: no <port> <db> given");
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
