// QA371-LAST-STAGE-KEYS (P-1019, QA-371 second half): the last stage of a case's route records its own key details, like a
// stage done before we started (B139 concept BR-3). On the configured checkpoint's Sample route "Study, then work": a case
// opened on the study permit, Start next stage → the work permit stage is CURRENT and the route's last; its "Work permit
// valid until" is recorded by the API (typed check, version check, the UCI also Client A's answer, an audit line) and on its
// panel at 1440 px. A non-last CURRENT stage is still refused with today's words; a stale version is refused. Main's
// keyDetails (the CURRENT refusal for every stage) fails this test. Every key detail is Sample (P-412 F13). No model call (US$0).
//   zsh studio/tools/isolated.sh runtime_lastkeys 4452 start && tsx studio/tests/check_qa371_last_stage_keys.ts 4452 xr_studio_runtime_lastkeys
import { AUTHOR, CLIENT, OFFICER, PORT, call, main, ok, prepare, run, sql } from "../acceptance/lib/m3.ts";
import { walker } from "../acceptance/lib/browser.ts";

type Detail = { field: string; label: string; type: string; value: string | null; same_every_stage: boolean };
type Stage = { id: string; key: string; state: string; version: number; ord: number; key_details: Detail[] };
type Stages = { stages: Stage[]; current: string; next: string | null };
type Openable = { combination_id: string; startable: boolean; stage?: { route: string; key: string; earlier: { key: string }[] } };
const stagesOf = async (id: string) => (await call("GET", `/runtime/cases/${id}/stages`)).body as Stages;
const words = (r: { body: { detail?: string } | null }) => String(r.body?.detail ?? "");
const put = (caseId: string, stageId: string, version: number, kd: Record<string, string | null>) =>
  call("PUT", `/runtime/cases/${caseId}/stages/${stageId}/key-details`, { stage_version: version, key_details: kd });
const VALID = "2028-05-06", UCI = "87654321", TODAY_WORDS = "The current stage's key details are recorded when the next stage starts.";

await main("QA371-LAST-STAGE-KEYS", "the route's last stage records its own key details", async () => {
  await call("POST", "/demo/reset", { confirm: "RESET" }, AUTHOR);
  const load = await call("POST", "/demo/load", { sample: "configured" }, AUTHOR);
  const rows = ((await call("GET", "/runtime/openable")).body ?? []) as Openable[];
  const later = rows.find((r) => r.startable && r.stage && r.stage.earlier.length > 0);
  const firstKey = later ? sql(`select (stages->0->>'combination_key') from route where key='${later.stage!.route}'`) : null;
  const first = rows.find((r) => r.startable && !r.stage && sql(`select combination_key from combination where id='${r.combination_id}'`) === firstKey);
  ok("setup: the configured checkpoint's Sample route has a startable first and last stage (fails, never skips)", load.status < 300 && !!later && !!first, { load: load.status });
  if (!later || !first) return;

  // ---------------------------------------------------------------- a study permit case, started on to the work permit
  const made = await call("POST", "/runtime/cases", { combinationId: first.combination_id, reference: `QA371L-${run}`, clientActor: CLIENT, principal: { displayName: "Sample Client A" } });
  const C = made.body?.id as string;
  const principal = ((made.body?.people ?? []) as { subject_id: string; role: string }[]).find((p) => p.role === "principal")?.subject_id ?? "";
  await prepare(C);
  const s1 = (await stagesOf(C)).stages.find((x) => x.state === "CURRENT")!;
  // A non-last CURRENT stage: still refused, today's words, nothing written.
  const early = await put(C, s1.id, s1.version, { "stage.permit_valid_until": VALID });
  ok("QA371L-1 fail: a CURRENT stage that is not the route's last is still refused (409 not_done_before, today's words); nothing written",
    early.status === 409 && early.body?.code === "not_done_before" && words(early) === TODAY_WORDS && !sql(`select key_details->>'stage.permit_valid_until' from case_stage where id='${s1.id}'`),
    { status: early.status, words: words(early) });
  const started = await call("POST", `/runtime/cases/${C}/stages/next`, { from_stage: s1.id, stage_version: s1.version, reason: "Sample: the study permit is filed on paper" });
  const st = await stagesOf(C);
  const last = st.stages.find((x) => x.state === "CURRENT")!;
  const validField = last?.key_details.find((d) => d.type === "DATE")?.field ?? "", sameField = last?.key_details.find((d) => d.same_every_stage)?.field ?? "";
  ok("setup: Start next stage made the work permit stage CURRENT, the route's last, with a date and a same-every-stage key detail",
    started.status === 201 && !!last && st.next === null && !st.stages.some((x) => x.ord > last.ord) && /Work permit valid until/.test(last.key_details.find((d) => d.field === validField)?.label ?? "") && !!sameField,
    { started: started.status, words: words(started), stages: st.stages.map((x) => `${x.key}:${x.state}`) });
  if (!last) return;
  const rec0 = (await call("GET", `/runtime/cases/${C}/stages/${last.id}`)).body;
  ok("QA371L-2 pass: the last stage's record offers its key details for editing (key_details_editable); the ended stage's does not",
    rec0?.key_details_editable === true && (await call("GET", `/runtime/cases/${C}/stages/${s1.id}`)).body?.key_details_editable === false, { editable: rec0?.key_details_editable });

  // ---------------------------------------------------------------- the API: typed, recorded, also the client's answer
  const badDate = await put(C, last.id, last.version, { [validField]: "6 May 2028" });
  ok("QA371L-3 fail: text in the date key detail is a 400 on that field; nothing written", badDate.status === 400 && (badDate.body?.errors ?? []).some((e: { field: string }) => e.field === `key_details.${validField}`) && sql(`select version from case_stage where id='${last.id}'`) === String(last.version),
    { status: badDate.status, body: badDate.body });
  const saved = await put(C, last.id, last.version, { [validField]: VALID, [sameField]: UCI });
  ok("QA371L-4 pass: the CURRENT last stage records \"Work permit valid until\" and the UCI (200); its record reads them",
    saved.status === 200 && saved.body?.key_details.some((d: Detail) => d.field === validField && d.value === VALID) && saved.body?.key_details.some((d: Detail) => d.field === sameField && d.value === UCI) && saved.body?.state === "CURRENT",
    { status: saved.status, words: words(saved) });
  ok("QA371L-4 pass: the UCI is also Client A's one current answer, through the stage record; the date is not an answer",
    sql(`select string_agg(value_json #>> '{}' || '|' || (source_json->>'channel'), ',') from client_canonical_answer where subject_id='${principal}' and canonical_field_key='${sameField}' and superseded_by_id is null`) === `${UCI}|stage_record`
    && Number(sql(`select count(*) from client_canonical_answer where subject_id='${principal}' and canonical_field_key='${validField}'`)) === 0);
  ok("QA371L-4 pass: an audit line names the last stage's key details", Number(sql(`select count(*) from audit_event where summary like '%changed the key details of%(the route''s last stage)%'`)) === 1);
  const stale = await put(C, last.id, last.version, { [validField]: "2029-01-01" });
  ok("QA371L-5 fail: the same edit on a stale version is a 409 (stale); the recorded date stays", stale.status === 409 && stale.body?.code === "stale" && sql(`select key_details->'${validField}'->>'value' from case_stage where id='${last.id}'`) === VALID,
    { status: stale.status, words: words(stale) });
  const ended = (await stagesOf(C)).stages.find((x) => x.id === s1.id)!;
  const endedPut = await put(C, ended.id, ended.version, { [validField]: VALID });
  ok("QA371L-6 fail: the ended study permit stage is still kept as it was (409 not_done_before)", endedPut.status === 409 && endedPut.body?.code === "not_done_before", { status: endedPut.status, words: words(endedPut) });

  // Review r1 Nit: a case on no route (one stage) is not a route's last stage: its current stage is still refused.
  const lone = rows.find((r) => r.startable && !r.stage && r.combination_id !== first.combination_id && !sql(`select 1 from route, jsonb_array_elements(stages) s where s->>'combination_key' = (select combination_key from combination where id='${r.combination_id}') limit 1`));
  const loneMade = lone ? await call("POST", "/runtime/cases", { combinationId: lone.combination_id, reference: `QA371N-${run}`, clientActor: CLIENT, principal: { displayName: "Sample Client B" } }) : null;
  const loneStage = loneMade?.body?.id ? (await stagesOf(loneMade.body.id)).stages.find((x) => x.state === "CURRENT") : undefined;
  const lonePut = loneStage ? await put(loneMade!.body.id, loneStage.id, loneStage.version, {}) : null;
  ok("QA371L-9 fail (review r1 Nit): the current stage of a case on no route is still refused (409 not_done_before, today's words); its version stays",
    lonePut?.status === 409 && lonePut.body?.code === "not_done_before" && words(lonePut) === TODAY_WORDS && sql(`select version from case_stage where id='${loneStage?.id}'`) === String(loneStage?.version),
    { lone: !!lone, made: loneMade?.status, status: lonePut?.status, words: lonePut ? words(lonePut) : null });
  ok("QA371L-4 pass: the audit line is written only for the last stage's save (none for refused ones)", Number(sql(`select count(*) from audit_event where summary like '%(the route''s last stage)%'`)) === 1);

  // ---------------------------------------------------------------- the panel at 1440 px
  const w = await walker(`http://127.0.0.1:${PORT}`);
  try {
    const p = await w.open(OFFICER, 1440);
    await p.goto(`/cases/${C}`); await w.settle(p, "case");
    await p.locator('button[data-state="CURRENT"]').click();
    const dlg = p.getByRole("dialog");
    await dlg.getByRole("button", { name: "Edit key details" }).click();
    await dlg.getByLabel(/Work permit valid until/).fill("2028-07-08");
    await dlg.getByRole("button", { name: "Save key details" }).click();
    // Review r1 Important: wait for the date typed here (not the earlier API value) to read on the panel; fails loudly.
    await dlg.getByText("8 Jul 2028").waitFor({ timeout: 10_000 });
    const t = (await dlg.innerText()).replace(/\s+/g, " ");
    ok("QA371L-7 pass (panel, 1440 px): the work permit stage's panel offers Edit key details; the date typed there (8 Jul 2028) reads on the panel, never \"Not recorded\"",
      sql(`select key_details->'${validField}'->>'value' from case_stage where id='${last.id}'`) === "2028-07-08" && /Work permit valid until ?8 Jul 2028/.test(t) && !/6 May 2028/.test(t), { panel: t.slice(0, 400) });
    await p.getByRole("button", { name: "Close" }).first().click();
    await p.locator('button[data-state="ENDED_NEXT_STARTED"]').click();
    ok("QA371L-8 fail (panel): the ended stage's panel offers no edit", (await p.getByRole("dialog").getByRole("button", { name: "Edit key details" }).count()) === 0);
  } finally { await w.close(); }
});
