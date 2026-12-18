// MINOR-BATCH-S3 (screens minor batch, 13 Dec): QA-354, QA-356, QA-370, QA-371, QA-372, QA-410. Each line names its
// finding and fails on main 9675287ce (before the fix):
//   QA-347 C8.3: a ticked review checklist item its own live state contradicts says so; review rounds read "Round 1, …"
//     (the words, and the representative's page on a round 2 from tests/runtime/setup_c83_walk.ts).
//   QA-410 C5.1: Review and release names a question placement change by its question, never its fact key.
//   QA-354 C7.8: the add-a-form panel's "fills" is the number a copy of the added form writes.
//   QA-356 C7.8 / C11.6: an added form, under "How each form is filed", says the case officer added it, never "The
//     combination's default".
//   QA-370 C6.17: the Start next stage dialog's Deadline follows the "valid until" date typed in it.
//   QA-371 C6.17: the current stage's panel shows the client's answer for a key detail the route marks the same at every
//     stage (the UCI), never "Not recorded".
//   QA-372 C6.17: Start next stage counts only the forms the new stage lists at once; the ones that may apply are apart.
// US$0, configured checkpoint (loaded by Demo › Load when missing), live AI off. Never the demo.
//   zsh studio/tools/isolated.sh screens_mb3 4441 start && tsx studio/tests/check_minor_batch_s3.ts 4441 xr_studio_screens_mb3
import { AUTHOR, CLIENT, DB, FAMILY, PORT, answer, call, fillEverything, filingOf, generateCopy, main, needVisitorVisa, ok, openCase, prepare, run, sql } from "../acceptance/lib/m3.ts";
import { walker } from "../acceptance/lib/browser.ts";
import { diff } from "../engine/validate.ts";
import type { Snapshot } from "../engine/snapshot.ts";
import { contradicts, roundsWords } from "../web/src/runtime/review-check-words.ts";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

type Openable = { combination_id: string; startable: boolean; stage?: { route: string; earlier: { key: string; key_details: { field: string; same_every_stage: boolean }[] }[] } };

await main("MINOR-BATCH-S3", "QA-347, QA-354, QA-356, QA-370, QA-371, QA-372, QA-410", async () => {
  if (PORT === 4400) throw new Error("never the demo");
  if (sql("select count(*) from config_release r join combination c on c.id=r.combination_id where c.combination_key='sp.outside'") === "0") {
    const load = await call("POST", "/demo/load", { sample: "configured" }, AUTHOR);
    ok("setup: the configured checkpoint loads", load.status < 300, { status: load.status });
  }

  // ---------------------------------------------------------------- QA-347 (pure: the checklist's words)
  {
    const docs = contradicts({ key: "default:documents", live: { verified: 0, required: 3 }, live_now: null });
    const crit = contradicts({ key: "default:no_critical", live: null, live_now: { open: 6 } });
    const fine = contradicts({ key: "default:documents", live: { verified: 3, required: 3 }, live_now: null }) ?? contradicts({ key: "default:no_critical", live: null, live_now: { open: 0 } });
    ok(`QA-347 C8.3: a tick its live state contradicts says so ("${docs}"; "${crit}"); a true one says nothing`, /0 of 3 required documents/.test(docs ?? "") && /6 critical warnings are open now/.test(crit ?? "") && fine === null, { docs, crit, fine });
    const rounds = roundsWords([{ filing_round: 1, status: "approved" }, { filing_round: 2, status: "sent_back" }]);
    ok(`QA-347 C8.3: the rounds name each round, never a number that reads as a count (reads "${rounds}")`, rounds === "Rounds of this filing: Round 1, approved · Round 2, sent back", { rounds });
  }

  // ---------------------------------------------------------------- QA-410 (pure: the release diff's words)
  {
    const snap = (required: boolean, text: string | null) => ({ canonical_fields: [{ id: "case.visit_purpose_other", meaning: "The other purpose of the visit." }], sections: [],
      placements: [{ lineage: "pl-1", fact: "case.visit_purpose_other", question_text: text, section_id: "s1", required }] }) as unknown as Snapshot;
    const changed = diff(snap(false, null), snap(true, null)).find((c) => c.kind === "Question placement");
    const asked = diff(snap(false, "What else is the visit for?"), snap(true, "What else is the visit for?")).find((c) => c.kind === "Question placement");
    const gone = diff(snap(false, null), { ...snap(false, null), placements: [] } as unknown as Snapshot).find((c) => c.kind === "Question placement");
    ok(`QA-410 C5.1: a changed question placement is named in words, never by its key (reads "${changed?.label}", "${asked?.label}", removed "${gone?.label}")`,
      changed?.label === "The other purpose of the visit" && asked?.label === "What else is the visit for?" && gone?.label === "The other purpose of the visit", { changed, asked, gone });
  }

  // ---------------------------------------------------------------- QA-354 and QA-356 (one Visitor visa case)
  const c = await openCase(needVisitorVisa(), FAMILY.slice(0, 1));
  await fillEverything(c.id);
  const P = Object.values(c.subjects)[0] as string;
  const fP = filingOf((await prepare(c.id)).p, P)?.id ?? "";
  const forms = ((await call("GET", `/runtime/filings/${fP}/addable-forms?q=`)).body?.forms ?? []) as { form: string; kind: string; why_not: unknown }[];
  const fills = forms.find((f) => f.kind === "fills" && !f.why_not)?.form ?? "";
  const det = (await call("GET", `/runtime/filings/${fP}/addable-forms/${encodeURIComponent(fills)}`)).body as { coverage?: { fills: number; total: number; by_hand?: number } | null } | null;
  const add = await call("POST", `/runtime/filings/${fP}/form-additions`, { form: fills });
  ok("setup: a form that fills is added for the principal", add.status === 201 && !!fills, { fills, add: add.status, body: add.body });
  const copy = await generateCopy(c.id, fills, P);
  const row = ((await call("GET", `/runtime/cases/${c.id}/forms`)).body?.forms ?? []).find((f: { form: string; subject_id: string }) => f.form === fills && f.subject_id === P);
  const counts = row?.copies?.find((x: { id: string }) => x.id === copy)?.counts as { written: number; by_hand: number } | undefined;
  ok(`QA-354 C7.8: ${fills}: the panel's "${det?.coverage?.fills} of ${det?.coverage?.total} fill" is what its copy writes (${counts?.written}; by hand ${counts?.by_hand})`,
    !!counts && det?.coverage?.fills === counts.written, { coverage: { fills: det?.coverage?.fills, by_hand: det?.coverage?.by_hand }, counts });

  const items = ((await prepare(c.id)).p as { items?: { kind: string; form?: string; subject: string; added?: unknown }[] } | null)?.items ?? [];
  ok(`QA-356 C7.8: Prepare marks ${fills}'s item as added by the case officer`, items.some((i) => i.kind === "form" && i.form === fills && i.subject === P && !!i.added));

  const w = await walker(`http://127.0.0.1:${PORT}`);
  try {
    const p = await w.open("user-O", 1440);
    await p.goto(`/cases/${c.id}/documents`); await w.settle(p, "case"); // UI-9: "How each form is filed" is on Documents
    const why = p.locator(`[data-channel-item][data-form="${fills}"] [data-channel-why]`).first();
    await why.waitFor({ timeout: 30_000 });
    const t = (await why.innerText()).trim();
    ok(`QA-356 C11.6: "How each form is filed" says ${fills} was added by the case officer, never the combination's default (reads "${t}")`,
      /^Added by the case officer on \d{1,2} \w{3} \d{4}, as (PDF upload|Paper)/.test(t) && !/combination’s default/.test(t), { t });

    // -------------------------------------------------------------- QA-370, QA-371, QA-372 (a route's stages)
    const rows = ((await call("GET", "/runtime/openable")).body ?? []) as Openable[];
    const later = rows.find((r) => r.startable && r.stage && r.stage.earlier.length > 0);
    const firstKey = later?.stage ? sql(`select (stages->0->>'combination_key') from route where key='${later.stage.route}'`) : null;
    const first = rows.find((r) => r.startable && !r.stage && sql(`select combination_key from combination where id='${r.combination_id}'`) === firstKey);
    const made = first ? await call("POST", "/runtime/cases", { combinationId: first.combination_id, reference: `MB3-${run}`, clientActor: CLIENT, principal: { displayName: "Sample Client D" } }) : null;
    const id = made?.body?.id as string | undefined;
    ok("setup: a case on a route's first stage", made?.status === 201, { status: made?.status });
    if (!id) return;
    await prepare(id);

    await p.goto(`/cases/${id}`); await w.settle(p, "case");
    await p.getByRole("button", { name: /Start next stage/ }).click();
    const dlg = p.locator("[role=dialog]").filter({ has: p.locator("[data-start-dialog]") });
    await dlg.getByText("This cannot be undone.").waitFor();
    await dlg.getByLabel(/valid until/i).first().fill("2027-05-31");
    // The server's answer for the typed date; not there in 15 s is this line's FAIL (main shows none), and the rest still runs.
    const answered = async (v: string) => { try { await dlg.locator(`[data-typed-deadline="${v}"]`).waitFor({ timeout: 15_000 }); return true; } catch { return false; } };
    const seen = await answered("2027-05-31");
    const line = (await dlg.locator("[data-stage-deadline]").first().innerText()).trim();
    ok(`QA-370 C6.17: with "valid until" 31 May 2027 typed, the dialog's Deadline names that date as the case shows it, with its weekday (reads "${line}")`, seen && /Mon 31 May 2027/.test(line) && !/Can't set/.test(line), { line });
    // Review I-3: the server works the typed date out as the case will show it: Missed when past, refused as the start refuses.
    const typedLine = async (v: string) => { await dlg.getByLabel(/valid until/i).first().fill(v); if (!(await answered(v))) return "(no deadline worked out from the typed date)"; return (await dlg.locator("[data-stage-deadline]").first().innerText()).replace(/\s+/g, " ").trim(); };
    const past = await typedLine("2026-11-01"), wknd = await typedLine("2027-05-30"), bad = await typedLine("1800-01-01");
    ok(`QA-370 (review I-3): a past date reads Missed ("${past}"), a Sunday says so ("${wknd}"), a date the start refuses is not a deadline ("${bad}")`,
      /1 Nov 2026/.test(past) && /Missed/.test(past) && /Sun 30 May 2027 \(weekend\)/.test(wknd) && /Can't set from the date typed below: .*between 1950 and 2100/.test(bad), { past, wknd, bad });
    const formsLine = (await dlg.locator("[data-start-counts] li").filter({ hasText: /^\d+ forms?:/ }).first().innerText()).trim();
    await dlg.getByRole("button", { name: "Cancel" }).click();

    // Review I-2: the client's UCI answer shows on the current stage's panel (QA-371) but never pre-fills the dialog.
    const pr = (made?.body?.people ?? []).find((x: { role: string }) => x.role === "principal")?.subject_id as string | undefined;
    const pv0 = (await call("GET", `/runtime/cases/${id}/stages/next`)).body as { key_details: { field: string; value: string | null; same_every_stage?: boolean }[] };
    const uciField = pv0.key_details.find((k) => k.same_every_stage)?.field;
    if (pr && uciField) {
      const put = await answer(id, pr, uciField, "11112222");
      ok("setup: the client's UCI answered on the first stage", put.status < 300, { status: put.status, body: put.body });
      const pv1 = (await call("GET", `/runtime/cases/${id}/stages/next`)).body as { key_details: { field: string; value: string | null }[] };
      const curId = ((await call("GET", `/runtime/cases/${id}/stages`)).body as { current: string }).current;
      const panelKd = ((await call("GET", `/runtime/cases/${id}/stages/${curId}`)).body as { key_details: { field: string; value: string | null }[] }).key_details.find((k) => k.field === uciField);
      ok(`QA-371 (review I-2): the client's ${uciField} shows on the current stage (${panelKd?.value}) but the Start next stage dialog is pre-filled only from the stage record (${pv1.key_details.find((k) => k.field === uciField)?.value ?? "empty"})`,
        panelKd?.value === "11112222" && (pv1.key_details.find((k) => k.field === uciField)?.value ?? null) === null, { panelKd, dialog: pv1.key_details });
    } else ok("setup: the first stage has a key detail the same at every stage", false, { pr, kd: pv0.key_details });
    const st = (await call("GET", `/runtime/cases/${id}/stages`)).body as { current: string; stages: { id: string; version: number }[] };
    const cur = st.stages.find((s) => s.id === st.current)!;
    const pv = (await call("GET", `/runtime/cases/${id}/stages/next`)).body as { forms: string[]; may_apply?: string[]; words: string };
    const go = await call("POST", `/runtime/cases/${id}/stages/next`, { from_stage: cur.id, stage_version: cur.version, reason: "MINOR-BATCH-S3 check (Sample)" });
    ok("setup: the next stage starts", go.status === 201, { status: go.status, body: go.body?.detail });
    const listed = [...new Set((((await prepare(id)).p as { items?: { kind: string; form?: string }[] } | null)?.items ?? []).filter((i) => i.kind === "form").map((i) => i.form as string))];
    ok(`QA-372 C6.17: Start next stage's forms (${pv.forms.join(", ")}) are the forms the new stage lists (${listed.join(", ")}); those that may apply are named apart (${(pv.may_apply ?? []).join(", ")}): "${formsLine}"`,
      JSON.stringify([...pv.forms].sort()) === JSON.stringify([...listed].sort()) && (pv.may_apply ?? []).every((f) => formsLine.includes(f) && !listed.includes(f)) && ((pv.may_apply ?? []).length === 0 || /if the answers call for/.test(formsLine)),
      { forms: pv.forms, may: pv.may_apply, listed, formsLine });

    // QA-371: opened at the later stage with the UCI recorded on the done-before stage (also the client's answer).
    const e = later?.stage?.earlier[0], same = e?.key_details.find((d) => d.same_every_stage)?.field;
    const at = later && e && same ? await call("POST", "/runtime/cases", { combinationId: later.combination_id, reference: `MB3U-${run}`, clientActor: CLIENT, principal: { displayName: "Sample Client E" }, earlier: [{ stage: e.key, done_before: true, key_details: { [same]: "12345678" } }] }) : null;
    const uid = at?.body?.id as string | undefined;
    ok("setup: a case opened at the later stage with its UCI", at?.status === 201 && !!same, { status: at?.status });
    if (!uid) return;
    const sv = (await call("GET", `/runtime/cases/${uid}/stages`)).body as { current: string };
    const own = (await call("GET", `/runtime/cases/${uid}/stages/${sv.current}`)).body as { key_details: { field: string; value: string | null; by: string | null }[] };
    const kd = own.key_details.find((d) => d.field === same);
    ok(`QA-371 C6.17: the current stage's ${same} is the client's answer 12345678 (API: ${kd?.value}, ${kd?.by})`, kd?.value === "12345678" && kd?.by === "the client's answer now", { kd });
    await p.goto(`/cases/${uid}`); await w.settle(p, "case");
    await p.locator('[data-stage-strip] button[data-state="CURRENT"]').click();
    const panel = p.locator("[data-stage-panel]");
    await panel.waitFor();
    const txt = (await panel.innerText()).replace(/\s+/g, " ");
    const uci = (txt.match(/\(also the client's answer\) ?(Not recorded|\d+[^A-Z]*)/) ?? [])[0] ?? "";
    ok(`QA-371 C6.17: the current stage's panel reads the client's UCI, never "Not recorded" (reads "${uci}")`, /12345678/.test(uci) && !/Not recorded/.test(uci), { uci });

    // -------------------------------------------------------------- QA-347 on the page (review I-4)
    // A round 2 for a filing with a round 1 (tests/runtime/setup_c83_walk.ts, the product's own routes); the representative
    // ticks the documents and critical-warnings items; the page then says where the live state contradicts a tick.
    const studio = join(import.meta.dirname, "..");
    const su = spawnSync(join(studio, "node_modules", ".bin", "tsx"), ["--tsconfig", join(studio, "api", "tsconfig.json"), join(studio, "tests/runtime/setup_c83_walk.ts"), String(PORT), DB], { encoding: "utf8", timeout: 900_000, maxBuffer: 1 << 26 });
    const d = JSON.parse(String(su.stdout).trim().split("\n").pop() || "{}") as { caseId?: string; r2?: string; fP?: string; rep?: string };
    ok("setup: a review round 2 for a filing with a round 1 (setup_c83_walk.ts)", !!d.caseId && !!d.r2 && !!d.fP && !!d.rep, { exit: su.status, err: String(su.stderr).slice(-300) });
    if (!d.caseId || !d.r2 || !d.fP || !d.rep) return;
    const opened = await call("POST", `/runtime/reviews/${d.r2}/open`, { filing: d.fP }, d.rep); // BR-3: ticks only once the filing is open
    const ticks = [];
    for (const item of ["default:documents", "default:no_critical"]) ticks.push((await call("POST", `/runtime/reviews/${d.r2}/checks`, { filing: d.fP, item, ticked: true }, d.rep)).status);
    const rv = (await call("GET", `/runtime/reviews/${d.r2}`, undefined, d.rep)).body as { filings: { filing: string; checks: { key: string; live: Record<string, number> | null; live_now: Record<string, number> | null; ticked: unknown }[] }[] };
    const checks = rv.filings.find((f) => f.filing === d.fP)?.checks ?? [];
    const docs = checks.find((k) => k.key === "default:documents"), crit = checks.find((k) => k.key === "default:no_critical");
    const docsOff = !!docs?.live && docs.live.verified < docs.live.required, critOff = !!crit?.live_now && crit.live_now.open > 0;
    ok("setup: both items ticked by the representative, and at least one is contradicted by its live state", !!docs?.ticked && !!crit?.ticked && (docsOff || critOff), { opened: opened.status, ticks, docs, crit });
    const r = await w.open(d.rep, 1440);
    await r.goto(`/cases/${d.caseId}/representative-review/${d.r2}?filing=${d.fP}`); await w.settle(r, "representative review");
    const item = (k: string) => r.locator(`[data-checklist] [data-check="${k}"]`).first();
    await item("default:documents").waitFor();
    const dText = (await item("default:documents").innerText()).replace(/\s+/g, " "), cText = (await item("default:no_critical").innerText()).replace(/\s+/g, " ");
    ok(`QA-347 C8.3 (page): a ticked item its live state contradicts says so, a true one does not (documents: "${dText}"; warnings: "${cText}")`,
      /Ticked, but/.test(dText) === docsOff && /Ticked, but/.test(cText) === critOff, { dText, cText, docsOff, critOff });
    const hist = (await r.locator("[data-history]").first().innerText()).trim();
    ok(`QA-347 C8.3 (page): the round history names each round (reads "${hist}")`, /Rounds of this filing: Round 1, [a-z ]+ · Round 2, [a-z ]+/.test(hist), { hist });
  } finally { await w.close(); }
});
