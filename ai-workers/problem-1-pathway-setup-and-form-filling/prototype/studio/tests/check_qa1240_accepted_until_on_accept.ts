// QA-1240-FIX (C7.6, C9.1; P-237, P-151 (1), P-170): accepting a new form edition records the previous edition's
// accepted-until date, confirmed by the author from IRCC's own quoted words (the form's saved IRCC page in the official
// library), so a case still on the old edition shows the CRITICAL "edition … was accepted by IRCC until …" line. Through
// the API on an isolated copy with the local sign-in; this check runs the golden script itself. No model call (US$0).
//   pass: on the golden copy the author accepts the held IMM 5476 (11-2025) with the date the review showed: one
//         form_edition_accepted_until row on IMM 5476 (11-2021) dated 2026-03-12 whose reason holds IRCC's quote and
//         address, one audit line; the family case's Kiran then shows the Must fix line. An edition whose newest row
//         already holds that date gets no second row.
//   fail: before the accept Kiran shows no such line; accept without the date writes no row (the default); a date that
//         is not IRCC's quoted date → 409, nothing accepted, no row; a date that is not text → 400; a form whose IRCC
//         page has no such sentence (IMM 5257) → the review offers no date and a sent date is refused with 409; a Case
//         officer → 403.
//   zsh studio/tools/isolated.sh forms_qa1240 4474 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa1240_accepted_until_on_accept.ts 4474 xr_studio_forms_qa1240
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { client, recorder } from "./runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4474), DB = process.argv[3] ?? "xr_studio_forms_qa1240";
const { call, sql } = client(PORT, DB);
const { ok, summary } = recorder();
const STUDIO = join(import.meta.dirname, ".."), OFFICIAL = join(STUDIO, "..", "..", "official-sources", "ircc");
const AUTHOR = "user-A", OFFICER = "user-O", UNTIL = "2026-03-12";
// Taking in imm5257e-pre-2023.pdf makes the form reader write its field list beside the committed ones; it is this
// check's by-product, not a source (check_forms_c31_formats.ts reads the committed ones only), so it is removed at exit
// unless it was there before.
const BYPRODUCT = join(STUDIO, "..", "p1", "inventory", "imm5257e-pre-2023.inventory.json"), hadByproduct = existsSync(BYPRODUCT);
process.on("exit", () => { if (!hadByproduct) rmSync(BYPRODUCT, { force: true }); });
const QUOTE = "We will continue to accept the previous versions of the form until March 12, 2026.", PAGE = "application-forms-guides/imm5476.html";
const n = (q: string) => Number(sql(q) || 0);
const words = (r: { body: any }) => String(r.body?.detail ?? r.body?.message ?? ""); // eslint-disable-line @typescript-eslint/no-explicit-any
const rows = (edition?: string) => n(`select count(*) from form_edition_accepted_until a join form_edition e on e.id = a.form_edition_id${edition ? ` where e.edition_label = '${edition}'` : ""}`);
const editions = (form: string) => n(`select count(*) from form_edition e join gov_form_def g on g.id = e.gov_form_def_id where g.form_key = '${form}'`);
const heldOf = (form: string) => sql(`select id from intake_item where outcome = 'new_edition_held' and status = 'HELD' and code = '${form}' limit 1`);
const audits = () => n(`select count(*) from audit_event where action = 'accepted_until'`);
/** An empty library takes one earlier edition of a form; sample six then holds the form's current edition as new over it. */
const holdOver = async (file: string, form: string) => {
  await call("POST", "/demo/reset", { confirm: "RESET" });
  const fd = new FormData(); fd.append("files", new Blob([new Uint8Array(readFileSync(join(OFFICIAL, "previous-editions", file)))]), file);
  await fetch(`http://127.0.0.1:${PORT}/api/intake`, { method: "POST", headers: { "x-actor": AUTHOR }, body: fd });
  await call("POST", "/demo/load", { sample: "six" });
  return heldOf(form);
};
const accept = (id: string, body: unknown, actor = AUTHOR) => call("POST", `/intake/held/${id}/impact/accept`, body, actor);

(async () => {
  // ── A form whose IRCC page says no accepted-until date: nothing to record, and a sent date is refused ──
  let id = await holdOver("imm5257e-pre-2023.pdf", "IMM 5257");
  let imp = (await call("GET", `/intake/held/${id}/impact`)).body;
  ok("setup: IMM 5257 (09-2023) is held as a new edition over an earlier one", id !== "" && !!imp?.library_edition, imp?.library_edition);
  ok("QA-1240 fail: IMM 5257's saved IRCC page has no accepted-until sentence, so the review offers no date to record", imp?.previous_accepted_until === null && imp?.previous_accepted_source === null);
  let r = await accept(id, { expected: imp.counts.form_fields, previous_accepted_until: UNTIL });
  ok("QA-1240 fail: a date sent for a form whose IRCC page gives none is refused (409): nothing accepted, no row", r.status === 409 && /does not say until when/.test(words(r)) && heldOf("IMM 5257") === id && editions("IMM 5257") === 1 && rows() === 0, { status: r.status, words: words(r) });

  // ── The default (the box unticked): the accept step works as before and records nothing ──
  id = await holdOver("imm5476e-2021.pdf", "IMM 5476");
  imp = (await call("GET", `/intake/held/${id}/impact`)).body;
  ok("QA-1240: the review of IMM 5476 (11-2025) shows IRCC's date for the previous edition with its quote and address", imp?.previous_accepted_until === UNTIL && imp?.previous_accepted_source?.quote === QUOTE && String(imp?.previous_accepted_source?.url).endsWith(PAGE), imp?.previous_accepted_source);
  r = await accept(id, { expected: imp.counts.form_fields });
  ok("QA-1240 fail (the default): accept without the date adds the edition and records no accepted-until row and no audit line", r.status === 201 && r.body?.previous_accepted_until === undefined && editions("IMM 5476") === 2 && rows() === 0 && audits() === 0, { status: r.status, rows: rows() });

  // ── The newest row already holds IRCC's date: the accept adds no second row ──
  id = await holdOver("imm5476e-2021.pdf", "IMM 5476");
  imp = (await call("GET", `/intake/held/${id}/impact`)).body;
  const old = sql(`select e.id from form_edition e join gov_form_def g on g.id = e.gov_form_def_id where g.form_key = 'IMM 5476'`);
  const set = await call("PATCH", `/editions/${old}/accepted-until`, { acceptedUntil: UNTIL, reason: "IRCC's form page gives this date for the previous versions of the form." });
  r = await accept(id, { expected: imp.counts.form_fields, previous_accepted_until: UNTIL });
  ok("QA-1240 pass: an edition whose newest row already holds IRCC's date gets no second row on accept", set.status === 200 && r.status === 201 && rows("IMM 5476 (11-2021)") === 1 && audits() === 1, { set: set.status, accept: r.status, rows: rows() });

  // ── The golden copy (tools/demo-golden.sh): the held IMM 5476 (11-2025) and the family case on IMM 5476 (11-2021) ──
  const golden = spawnSync("bash", [join(STUDIO, "tools", "demo-golden.sh"), String(PORT)], { encoding: "utf8", timeout: 20 * 60_000 });
  ok("setup: the golden script passes on this copy", golden.status === 0, `${golden.stdout ?? ""}${golden.stderr ?? ""}`.trim().split("\n").slice(-2).join(" | "));
  id = heldOf("IMM 5476");
  imp = (await call("GET", `/intake/held/${id}/impact`)).body;
  const family = (await call("GET", "/demo/status")).body?.story?.cases?.family as string | undefined;
  ok("setup: the golden copy holds IMM 5476 (11-2025) over IMM 5476 (11-2021), with no accepted-until row yet", id !== "" && imp?.library_edition === "IMM 5476 (11-2021)" && imp?.edition === "IMM 5476 (11-2025)" && rows() === 0 && !!family, { id, family });
  const kiran = async () => {
    const p = (await call("GET", `/runtime/cases/${family}/prepare`, undefined, OFFICER)).body;
    const f = (p?.filings ?? []).find((x: { label?: string }) => /Kiran/.test(String(x.label)));
    const rd = (p?.readiness ?? []).find((x: { filing: string }) => x.filing === f?.id);
    return ((rd?.warns ?? []) as { severity: string; code: string; words: string }[]).filter((w) => w.code === "edition_expired");
  };
  const LINE = `edition IMM 5476 (11-2021) was accepted by IRCC until ${UNTIL}`;
  let lines = await kiran();
  ok("QA-1240 fail: before the accept, the family case › Ready to file › Kiran shows no expired-edition line", lines.length === 0, lines);

  r = await accept(id, { expected: imp.counts.form_fields, previous_accepted_until: UNTIL }, OFFICER);
  ok("QA-1240 fail: a Case officer posting accept is refused (403): nothing accepted, no row", r.status === 403 && heldOf("IMM 5476") === id && rows() === 0, { status: r.status, words: words(r) });
  r = await accept(id, { expected: imp.counts.form_fields, previous_accepted_until: "2026-03-13" });
  ok("QA-1240 fail: a date that is not IRCC's quoted date is refused (409): nothing accepted, no row, no audit line", r.status === 409 && /not the one IRCC's saved page/.test(words(r)) && heldOf("IMM 5476") === id && editions("IMM 5476") === 1 && rows() === 0 && audits() === 0, { status: r.status, words: words(r) });
  r = await accept(id, { expected: imp.counts.form_fields, previous_accepted_until: 20260312 });
  ok("QA-1240 fail: a date that is not text is refused (400): nothing accepted, no row", r.status === 400 && heldOf("IMM 5476") === id && rows() === 0, { status: r.status, words: words(r) });

  r = await accept(id, { expected: imp.counts.form_fields, previous_accepted_until: UNTIL });
  const row = sql(`select a.accepted_until || '|' || a.set_by || '|' || a.reason from form_edition_accepted_until a join form_edition e on e.id = a.form_edition_id where e.edition_label = 'IMM 5476 (11-2021)'`);
  ok("QA-1240 pass: the author accepts with the date the review showed: one row on IMM 5476 (11-2021) dated 2026-03-12 whose reason holds IRCC's quote, its address, the saved day, the author and the new edition", r.status === 201 && r.body?.previous_accepted_until?.edition === "IMM 5476 (11-2021)" && r.body?.previous_accepted_until?.until === UNTIL && rows() === 1 && row.startsWith(`${UNTIL}|${AUTHOR}|IRCC: "${QUOTE}" (`) && row.includes(PAGE) && /, saved \d{4}-\d{2}-\d{2}\); recorded by .+ when accepting IMM 5476 \(11-2025\)$/.test(row) && editions("IMM 5476") === 2, { status: r.status, row });
  const audit = sql(`select summary from audit_event where action = 'accepted_until'`);
  ok("QA-1240 pass: one audit line says who set IMM 5476 (11-2021)'s accepted-until date, with IRCC's quote", audits() === 1 && audit.includes(`set IMM 5476 (11-2021)'s accepted-until date to ${UNTIL}`) && audit.includes(QUOTE), audit);
  lines = await kiran();
  ok(`C7.6 pass: the family case › Ready to file › Kiran shows the CRITICAL (Must fix) line "${LINE}"`, lines.length === 1 && lines[0].severity === "critical" && lines[0].words.includes(LINE), lines);
  process.exit(summary() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
