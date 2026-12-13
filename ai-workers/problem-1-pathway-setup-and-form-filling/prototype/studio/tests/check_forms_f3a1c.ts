// F3a-1c (forms lane, F3 plan D4, slice 2): the second-draft guard. The same file (checksum) being mapped in another
// combination is never drafted again: the AI plan skips it with where and how far it is, the form's own Draft setup
// button is refused too, and two launches of one file at the same moment queue one job. On the loaded demo, IMM 5257 is
// attached to the Visitor visa and the Super visa (the same official file, no field map yet). The other combination's
// drafting step is set into each state by the check (queued, waiting with proposals, decided, applied, stub, superseded):
// a real non-stub draft needs a paid call or a saved answer, and IMM 5257 has no saved answer. The race uses IMM 5707's
// saved answer (replayed). Isolated copy with the queue held (steps stay queued), NO model call (US$0).
//   zsh studio/tools/isolated.sh forms_f3a1c 4454 start STUDIO_HOLD_QUEUE=1 && tsx studio/tests/check_forms_f3a1c.ts 4454 xr_studio_forms_f3a1c
import { execFileSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";

const PORT = Number(process.argv[2] ?? 4454), DB = process.argv[3] ?? "xr_studio_forms_f3a1c";
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };
type Res = { status: number; body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any -- test responses are read loosely, as in the other API checks
const call = async (method: string, path: string, body?: unknown, actor = "user-A"): Promise<Res> => {
  const r = await fetch(`http://localhost:${PORT}/api${path}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j: unknown = t; try { j = JSON.parse(t); } catch { /* not JSON */ }
  return { status: r.status, body: j };
};
const sql = (q: string) => execFileSync("/opt/homebrew/opt/postgresql@18/bin/psql", [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim();
/** Planning IMM 5707 with its library map taken out writes its drafting job file; the check removes it again when it
 *  made it (Lead check Minor 4: a check leaves nothing in the repository folder). */
const JOB_5707 = join(import.meta.dirname, "..", "..", "p2", "jobs", "studio-fieldmap-imm5707e.json");
const hadJob = existsSync(JOB_5707);
const planOf = async (attachmentId: string, mode = "STUB", draftAgain = false) => (await call("POST", "/ai/plan", { scope: { kind: "source", ids: [attachmentId] }, mode, draftAgain })).body.targets[0];

(async () => {
  let r = await call("POST", "/demo/load");
  ok("setup: the demo loads (Visitor visa and Super visa both attach the official IMM 5257, which has no field map yet)", r.status < 300, r.body?.message ?? r.status);
  const att = (label: string) => sql(`select a.id from source_attachment a join combination c on c.id = a.combination_id where c.label = '${label}' and a.edition like 'IMM 5257 (%' limit 1`);
  const aV = att("Visitor visa"), aS = att("Super visa"), vv = sql(`select combination_id from source_attachment where id='${aV}'`);
  ok("setup: one file, two combinations (same checksum, no field map in the library)", !!aV && !!aS && sql(`select count(distinct sha256) from source_attachment where id in ('${aV}','${aS}')`) === "1" && sql(`select count(*) from form_field_map m join form_edition e on e.id = m.form_edition_id where e.sha256 = (select sha256 from source_attachment where id='${aV}')`) === "0");
  let t = await planOf(aS);
  ok("C3.1: D4 pass: nothing is being mapped elsewhere, so the Super visa's IMM 5257 is planned (stub pass)", t.action === "draft" && !t.elsewhere, t);

  // The Visitor visa's draft of the same file, in each state (the check sets the state; see the header).
  const job = sql(`insert into drafting_job (id, workspace_id, combination_id, attachment_id, kind, mode, status, started_by, message) select gen_random_uuid(), workspace_id, combination_id, id, 'field_map', 'REPLAY', 'QUEUED', 'user-A', 'F3a-1c check' from source_attachment where id='${aV}' returning id`).split("\n")[0];
  t = await planOf(aS);
  ok("C3.1: BR-7 fail case: IMM 5257 queued for the Visitor visa: the Super visa's plan skips it, says where and how far, and links to that job", t.action === "skip" && /^Being mapped in Visitor visa: the AI draft is queued\. Its decisions are reused here once they are added to the draft; no second AI draft\.$/.test(t.why) && t.elsewhere?.combination === "Visitor visa" && t.elsewhere?.job_href === `/c/${vv}/jobs/${job}`, t);
  for (const mode of ["REPLAY", "LIVE"]) { const x = await planOf(aS, mode); ok(`C3.1: D4 fail case: in ${mode.toLowerCase()} mode too (a saved answer or a paid call): skipped, no cost`, x.action === "skip" && x.worst_usd === 0 && !!x.elsewhere, x); }
  const before = sql(`select count(*) from drafting_job where attachment_id='${aS}'`);
  r = await call("POST", `/attachments/${aS}/draft`, { mode: "stub" });
  ok("C3.1: D4 fail case: the form's own Draft setup button (draft again) is refused too (409, in words), and no job is made", r.status === 409 && /Being mapped in Visitor visa/.test(r.body.message) && sql(`select count(*) from drafting_job where attachment_id='${aS}'`) === before, r.body.message);
  sql(`update drafting_job set status='RUNNING' where id='${job}'`);
  ok("C3.1: BR-7 running: \"the AI draft is running\"", /the AI draft is running/.test((await planOf(aS)).why));
  sql(`update drafting_job set status='COMPLETED' where id='${job}'`);
  sql(`insert into proposal_item (id, workspace_id, kind, run_id, step, lands_on, reuse, payload, source, rounds, agreement, confidence, origin, identity, identity_key, work) select gen_random_uuid(), workspace_id, 'field', '${job}', 'field_map', 'library', '{"match":"new","existingKey":null}', jsonb_build_object('kind', 'field', 'label', 'person.sample_' || g, 'aliases', '[]'::jsonb, 'meaning', 'Sample proposal ' || g, 'valueType', 'string', 'subject', null, 'formBox', null), null, '{"draft":null,"check":null}', 'one_round', 'check', 'ai', jsonb_build_object('key', 'person.sample_' || g, 'near', '[]'::jsonb, 'nearReason', null), 'person.sample_' || g, jsonb_build_object('proposedKey', 'person.sample_' || g, 'outcome', 'NEW', 'reason', 'F3a-1c check') from drafting_job, generate_series(1, 12) g where id='${job}'`);
  t = await planOf(aS, "STUB", true);
  ok("C3.1: BR-7 done with 12 proposals to decide: \"12 proposals left · a content publisher\" (draft again changes nothing)", t.action === "skip" && /Being mapped in Visitor visa: 12 proposals left · a content publisher\./.test(t.why), t.why);
  sql(`update proposal_item set status='accepted', choice='ACCEPTED' where run_id='${job}'`);
  ok("C3.1: BR-7 every proposal decided, not yet added: still skipped (\"the configuration author adds them to the draft\")", /every proposal is decided · the configuration author adds them to the draft/.test((await planOf(aS)).why));
  sql(`update drafting_job set status='APPLIED' where id='${job}'`);
  t = await planOf(aS);
  ok("C3.1: D4 applied elsewhere: no longer \"being mapped\" (an applied draft is in the library and is added from there)", t.action !== "skip" && !t.elsewhere, t);
  const ed = sql(`select id from form_edition where sha256 = (select sha256 from source_attachment where id='${aV}')`);
  sql(`insert into form_field_map (id, workspace_id, form_edition_id, data_path, outcome, version, status, origin, updated_by) select gen_random_uuid(), workspace_id, id, 'f3a1c.check', 'not_a_fact', 1, 'PUBLISHED', 'HUMAN', 'user-A' from form_edition where id='${ed}'`);
  t = await planOf(aS);
  ok("C3.1: BR-6 applied and in the library: the Super visa is offered \"Add from library\" (no AI call, US$0)", t.action === "reuse_library" && t.worst_usd === 0, t);
  sql(`delete from form_field_map where data_path='f3a1c.check'`);
  // Break M4: a newer step that is no draft to review (a stub pass, a failed draft, a failed "add from the library")
  // never hides the draft still waiting; a newer real draft that was applied does.
  sql(`update drafting_job set status='COMPLETED', started_at = now() - interval '1 hour' where id='${job}'`);
  sql(`update proposal_item set status='waiting', choice=null where run_id='${job}'`);
  const newer = (kind: string, mode: string, status: string) => sql(`insert into drafting_job (id, workspace_id, combination_id, attachment_id, kind, mode, status, started_by, message) select gen_random_uuid(), workspace_id, combination_id, id, '${kind}', '${mode}', '${status}', 'user-A', 'F3a-1c check (newer step)' from source_attachment where id='${aV}' returning id`).split("\n")[0];
  for (const [kind, mode, status, what] of [["field_map", "STUB", "COMPLETED", "a newer stub pass"], ["field_map", "REPLAY", "FAILED", "a newer failed draft"], ["reuse_map", "LOCAL", "FAILED", "a newer failed \"add from the library\""], ["field_map", "REPLAY", "BLOCKED", "a newer draft blocked by the usage limit"], ["field_map", "LIVE", "CANCELLED", "a newer cancelled draft"]] as const) {
    const id = newer(kind, mode, status);
    t = await planOf(aS);
    ok(`C3.1: D4 break M4 fail case: ${what} never hides the draft waiting with 12 proposals: still skipped`, t.action === "skip" && /12 proposals left/.test(t.why), t.why);
    sql(`delete from drafting_job where id='${id}'`);
  }
  const applied = newer("field_map", "REPLAY", "APPLIED");
  t = await planOf(aS);
  ok("C3.1: D4 an older draft superseded by a newer real draft that was added to the draft no longer blocks", t.action !== "skip" && !t.elsewhere, t);
  sql(`delete from drafting_job where id='${applied}'`);
  ok("setup: the older draft is the newest again: skipped", (await planOf(aS)).action === "skip");
  // Keyed by checksum: a byte-different file is its own file.
  const sha = sql(`select sha256 from source_attachment where id='${aV}'`);
  sql(`update source_attachment set sha256 = repeat('a', 64) where id='${aV}'`);
  t = await planOf(aS);
  ok("C3.1: D4 a byte-different file (another checksum) waiting elsewhere does not block: planned", t.action === "draft" && !t.elsewhere, t);
  sql(`update source_attachment set sha256 = '${sha}' where id='${aV}'`);

  // A stub pass is no draft to review (no AI, nothing to decide): two at the same moment both queue (break B3 of slice 2).
  sql(`delete from proposal_item where run_id='${job}'`); sql(`delete from drafting_job where id='${job}'`);
  const stubs = await Promise.all([call("POST", `/attachments/${aV}/draft`, { mode: "stub" }), call("POST", `/attachments/${aS}/draft`, { mode: "stub" })]);
  ok("C3.1: D4 two stub passes of one file at the same moment both queue (no AI, nothing to review, US$0)", stubs.every((x) => x.status < 300), stubs.map((x) => x.status));
  sql(`delete from drafting_job where attachment_id in ('${aV}','${aS}')`);

  // Race: two real drafts of one file at the same moment queue one job. IMM 5707 (both visas attach it) has saved AI
  // answers; its library field map is taken out here so a draft is planned (the saved answer is replayed: no model call).
  const v5707 = sql(`select a.id from source_attachment a join combination c on c.id = a.combination_id where c.label = 'Visitor visa' and a.edition like 'IMM 5707 (%'`);
  const s5707 = sql(`select a.id from source_attachment a join combination c on c.id = a.combination_id where c.label = 'Super visa' and a.edition like 'IMM 5707 (%'`);
  sql(`delete from form_field_map where form_edition_id in (select id from form_edition where edition_label like 'IMM 5707 (%')`);
  const [pV, pS] = await Promise.all([call("POST", "/ai/plan", { scope: { kind: "source", ids: [v5707] }, mode: "REPLAY" }), call("POST", "/ai/plan", { scope: { kind: "source", ids: [s5707] }, mode: "REPLAY" })]);
  ok("setup: both visas' IMM 5707 are planned from the saved AI answer before either launch (US$0)", pV.body.targets[0].action === "reuse_saved_output" && pS.body.targets[0].action === "reuse_saved_output", [pV.body.targets[0], pS.body.targets[0]].map((x) => `${x.action}: ${x.why}`));
  const both = await Promise.all([
    call("POST", "/ai/batches", { scope: { kind: "source", ids: [v5707] }, mode: "REPLAY", idempotencyKey: `f3a1c-v-${Date.now()}`, planSha256: pV.body.plan_sha256 }),
    call("POST", "/ai/batches", { scope: { kind: "source", ids: [s5707] }, mode: "REPLAY", idempotencyKey: `f3a1c-s-${Date.now()}`, planSha256: pS.body.plan_sha256 }),
  ]);
  const jobs = sql(`select count(*) from drafting_job where kind='field_map' and attachment_id in ('${v5707}','${s5707}')`);
  ok("C3.1: D4 race fail case: two drafts of one file at the same moment: one is queued, the other refused (409 \"Being mapped in …\"), one job", both.filter((x) => x.status < 300).length === 1 && both.some((x) => x.status === 409 && /Being mapped in (Visitor|Super) visa/.test(x.body.message)) && jobs === "1", { statuses: both.map((x) => x.status), messages: both.map((x) => x.body?.message), jobs });
  const queuedFor = sql(`select attachment_id from drafting_job where kind='field_map' and attachment_id in ('${v5707}','${s5707}')`);
  const otherSide = queuedFor === v5707 ? s5707 : v5707;
  r = await call("POST", `/attachments/${otherSide}/draft`, { mode: "replay" });
  ok("C3.1: D4 while that draft is queued, a later draft of the same file in the other visa is refused (409, in words)", r.status === 409 && /Being mapped in (Visitor|Super) visa: the AI draft is queued/.test(r.body.message), r.body.message);
  // FORMS-LAUNCH-RACE (#6543 (19)): the losing launch of two is often re-planned after the winner has queued, so its plan no
  // longer matches the one it reviewed. That launch is refused in the "Being mapped in …" words, made here step by step
  // (deterministic); a plan that changed in any other way as well still says "The work changed …".
  const replay = (id: string) => call("POST", "/ai/plan", { scope: { kind: "source", ids: [id] }, mode: "REPLAY" });
  const start = (scope: unknown, planSha256: string, key: string) => call("POST", "/ai/batches", { scope, mode: "REPLAY", idempotencyKey: `f3a1c-${key}-${Date.now()}`, planSha256 });
  const WORK_CHANGED = "The work changed since you reviewed it (a source, a draft or a running step changed). Review the updated plan, then start again.";
  sql(`delete from drafting_job where kind='field_map' and attachment_id in ('${v5707}','${s5707}')`);
  const lateS = await replay(s5707), winV = await replay(v5707);
  r = await start({ kind: "source", ids: [v5707] }, winV.body.plan_sha256, "win");
  const lose = await start({ kind: "source", ids: [s5707] }, lateS.body.plan_sha256, "lose");
  ok("C3.1: FORMS-LAUNCH-RACE fail case: a launch whose plan was reviewed before the same file was queued elsewhere: 409 \"Being mapped in Visitor visa …\", never \"The work changed\"; one job",
    r.status < 300 && lose.status === 409 && /^Being mapped in Visitor visa: the AI draft is queued\./.test(lose.body.message) && sql(`select count(*) from drafting_job where kind='field_map' and attachment_id in ('${v5707}','${s5707}')`) === "1", [r.status, lose.status, lose.body?.message]);
  sql(`delete from drafting_job where kind='field_map' and attachment_id in ('${v5707}','${s5707}')`);
  const superVisa = { kind: "combinations", ids: [sql(`select id from combination where label='Super visa'`)] };
  const lateC = await call("POST", "/ai/plan", { scope: superVisa, mode: "REPLAY" });
  r = await start({ kind: "source", ids: [v5707] }, (await replay(v5707)).body.plan_sha256, "win2");
  const stubS = await call("POST", `/attachments/${aS}/draft`, { mode: "stub" }); // a second change: the Super visa's IMM 5257 is now queued
  const changed = await start(superVisa, lateC.body.plan_sha256, "changed");
  ok("C3.1: FORMS-LAUNCH-RACE fail case: queued elsewhere and another change to the plan (its IMM 5257 queued): 409 \"The work changed …\", nothing queued",
    r.status < 300 && stubS.status < 300 && changed.status === 409 && changed.body.message === WORK_CHANGED && sql(`select count(*) from drafting_job where kind='field_map' and attachment_id='${s5707}'`) === "0", [r.status, stubS.status, changed.status, changed.body?.message]);
  sql(`delete from drafting_job where attachment_id='${aS}' and mode='STUB'`);
  // Break m1: two launches of the same two files in opposite order at the same moment take their locks in one order:
  // one is queued, the other refused in words (409), never a 500 from a deadlock.
  sql(`delete from drafting_job where kind='field_map' and attachment_id in ('${v5707}','${s5707}')`);
  // The Visitor visa and the Super visa attach the same IMM 5257 and IMM 5707; the Super visa's IMM 5707 is made its
  // first source here, so its plan names the two files in the other order.
  sql(`update source_attachment set created_at = created_at - interval '1 day' where id='${s5707}'`);
  const ids = (label: string) => sql(`select id from combination where label='${label}'`);
  const scopeA = { kind: "combinations", ids: [ids("Visitor visa")] }, scopeB = { kind: "combinations", ids: [ids("Super visa")] };
  for (let round = 0; round < 3; round++) {
    sql(`delete from drafting_job where kind='field_map' and mode <> 'STUB' and attachment_id in (select a.id from source_attachment a where a.edition like 'IMM 5707 (%' or a.edition like 'IMM 5257 (%')`);
    const [pA, pB] = await Promise.all([call("POST", "/ai/plan", { scope: scopeA, mode: "REPLAY" }), call("POST", "/ai/plan", { scope: scopeB, mode: "REPLAY" })]);
    const order = (pl: Res) => (pl.body.targets as { action: string; source: string }[]).filter((x) => x.action === "reuse_saved_output").map((x) => x.source.split(" (")[0]);
    if (round === 0) ok("setup: the two plans name IMM 5257 and IMM 5707 in opposite order", order(pA).join() === "IMM 5257,IMM 5707" && order(pB).join() === "IMM 5707,IMM 5257", [order(pA), order(pB)]);
    const two = await Promise.all([
      call("POST", "/ai/batches", { scope: scopeA, mode: "REPLAY", idempotencyKey: `f3a1c-a${round}-${Date.now()}`, planSha256: pA.body.plan_sha256 }),
      call("POST", "/ai/batches", { scope: scopeB, mode: "REPLAY", idempotencyKey: `f3a1c-b${round}-${Date.now()}`, planSha256: pB.body.plan_sha256 }),
    ]);
    ok(`C3.1: D4 break m1 fail case (round ${round + 1}): two launches of the same files in opposite order: one queued, the other 409 in words, never a 500`, two.some((x) => x.status < 300) && two.every((x) => x.status < 300 || (x.status === 409 && /Being mapped in/.test(x.body.message))), two.map((x) => [x.status, x.body?.message?.slice(0, 80)]));
  }
  // PR #36 review: a retry takes the same file lock and re-check as a launch. The Visitor visa's IMM 5707 draft fails;
  // meanwhile the Super visa starts, then finishes, its own: retrying the Visitor visa's work is refused, nothing queued.
  sql(`delete from drafting_job where kind='field_map' and attachment_id in ('${v5707}','${s5707}')`);
  const pR = await call("POST", "/ai/plan", { scope: { kind: "source", ids: [v5707] }, mode: "REPLAY" });
  const bR = await call("POST", "/ai/batches", { scope: { kind: "source", ids: [v5707] }, mode: "REPLAY", idempotencyKey: `f3a1c-r-${Date.now()}`, planSha256: pR.body.plan_sha256 });
  sql(`update drafting_job set status='FAILED', message='F3a-1c check: failed' where attachment_id='${v5707}' and kind='field_map'`);
  const sJob = sql(`insert into drafting_job (id, workspace_id, combination_id, attachment_id, kind, mode, status, started_by, message) select gen_random_uuid(), workspace_id, combination_id, id, 'field_map', 'REPLAY', 'QUEUED', 'user-A', 'F3a-1c check (Super visa)' from source_attachment where id='${s5707}' returning id`).split("\n")[0];
  const vJobs = () => sql(`select count(*) from drafting_job where kind='field_map' and attachment_id='${v5707}'`);
  let rr = await call("POST", `/ai/batches/${bR.body.id}/retry`, {});
  ok("C3.1: PR #36 review fail case: retrying a failed draft while another combination's draft of the same file is queued is refused (409, in words); nothing inserted",
    bR.status < 300 && rr.status === 409 && /^Being mapped in Super visa/.test(rr.body.message) && vJobs() === "1", [bR.status, rr.status, rr.body?.message, vJobs()]);
  sql(`update drafting_job set status='COMPLETED' where id='${sJob}'`);
  sql(`insert into proposal_item (id, workspace_id, kind, run_id, step, lands_on, reuse, payload, source, rounds, agreement, confidence, origin, identity, identity_key, work) select gen_random_uuid(), workspace_id, 'field', '${sJob}', 'field_map', 'library', '{"match":"new","existingKey":null}', jsonb_build_object('kind', 'field', 'label', 'person.retry_' || g, 'aliases', '[]'::jsonb, 'meaning', 'Sample proposal ' || g, 'valueType', 'string', 'subject', null, 'formBox', null), null, '{"draft":null,"check":null}', 'one_round', 'check', 'ai', jsonb_build_object('key', 'person.retry_' || g, 'near', '[]'::jsonb, 'nearReason', null), 'person.retry_' || g, jsonb_build_object('proposedKey', 'person.retry_' || g, 'outcome', 'NEW', 'reason', 'F3a-1c check') from drafting_job, generate_series(1, 3) g where id='${sJob}'`);
  rr = await call("POST", `/ai/batches/${bR.body.id}/retry`, {});
  ok("C3.1: PR #36 review fail case: retrying after the other combination finished its draft (3 proposals pending) is refused too; nothing inserted",
    rr.status === 409 && /Being mapped in Super visa: 3 proposals left/.test(rr.body.message) && vJobs() === "1", [rr.status, rr.body?.message, vJobs()]);
  sql(`delete from proposal_item where run_id='${sJob}'`); sql(`delete from drafting_job where id='${sJob}'`);
  rr = await call("POST", `/ai/batches/${bR.body.id}/retry`, {});
  ok("C3.1: PR #36 review with nothing mapped elsewhere the retry is queued (attempt 2, saved answer, US$0)", rr.status < 300 && vJobs() === "2", [rr.status, rr.body?.message, vJobs()]);
  ok("C3.1: D4 no model call was made: no drafting step of IMM 5257 or IMM 5707 is live (US$0)", sql(`select count(*) from drafting_job where mode='LIVE' and attachment_id in ('${aV}','${aS}','${v5707}','${s5707}')`) === "0");

  if (!hadJob) rmSync(JOB_5707, { force: true });
  ok("C3.1: Lead check Minor 4 the check leaves no drafting job file of its own behind in the repository folder", hadJob || !existsSync(JOB_5707));
  console.log(`\n${pass}/${pass + fail} passed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log(`FAIL  the check stopped: ${String((e as Error)?.message ?? e).slice(0, 300)}`); console.error(e); process.exit(1); });
