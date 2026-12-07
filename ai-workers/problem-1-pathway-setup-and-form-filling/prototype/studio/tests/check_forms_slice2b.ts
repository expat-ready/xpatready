// F1 forms channels, slice 2b (forms lane): evidence findings F5 (a static form's page fields set with their appearances,
// so the as-written file shows its values outside Adobe) and F6 (the oath block of IMM 5409 is a person step), QA-33 and
// QA-34's fill refusals. Every rule has a passing and a failing case. The filler runs on copies of the official forms in
// a temporary folder; the API part runs on an isolated copy (its own database and files; the demo is never touched). NO
// model call (US$0). W1-02 (P-102): QA-15 (capture form codes) and D3 (screen-map drafts) are parked with the extension.
//   zsh studio/tools/isolated.sh forms_s2b 4452 start && tsx studio/tests/check_forms_slice2b.ts 4452 xr_studio_forms_s2b
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { byAPerson, isOathBox, isSignatureBox, oathBoxes, personSteps } from "../engine/form-steps.ts";
import { planDraft, type Prior } from "../engine/parts.ts";
import { ROOT as REPO_ROOT, repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths

const PORT = Number(process.argv[2] ?? 4452), DB = process.argv[3] ?? "xr_studio_forms_s2b";
const STUDIO = join(import.meta.dirname, "..");
const PROTOTYPE = repoPath("prototype");
const ROOT = REPO_ROOT;
const PY = join(ROOT, ".tools", "solution-1-prototype", ".venv", "bin", "python");
const log: { name: string; ok: boolean; detail?: unknown }[] = []; let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; log.push({ name, ok: !!c, detail }); console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 240)}` : ""}`); };
type Res = { status: number; body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any -- test responses are read loosely, as in the other API checks
const call = async (method: string, path: string, body?: unknown, actor = "user-A"): Promise<Res> => {
  const r = await fetch(`http://localhost:${PORT}/api${path}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j: unknown = t; try { j = JSON.parse(t); } catch { /* not JSON */ }
  return { status: r.status, body: j };
};
const sql = (q: string) => execFileSync("/opt/homebrew/opt/postgresql@18/bin/psql", [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim();
type Field = { data_path?: string | null; som?: string | null; ui?: string | null; caption?: string | null; required?: boolean | null };
const inventory = (f: string) => JSON.parse(readFileSync(join(PROTOTYPE, "p1", "inventory", `${f}.inventory.json`), "utf8")) as { fields: Field[]; groups?: [] };
const TMP = mkdtempSync(join(tmpdir(), "forms-s2b-"));
/** The product's filler (p5/fill.py, as the API runs it) on a copy of an official form; returns its report. */
const filler = (form_file: string, values: Record<string, string>, page_fields: Record<string, string>, name: string) => {
  const req = join(TMP, `${name}.request.json`), out = join(TMP, `${name}.pdf`);
  writeFileSync(req, JSON.stringify({ form_file, values, page_fields, out }));
  const p = spawnSync(PY, ["-I", join(PROTOTYPE, "p5", "fill.py"), req], { encoding: "utf8", cwd: ROOT, maxBuffer: 20 * 1024 * 1024 });
  if (p.status !== 0) return { error: p.stderr.slice(-400), out };
  return { ...JSON.parse(p.stdout.trim().split("\n").pop()!), out };
};
/** What a viewer that does not run XFA shows: poppler's text of page 1 (page fields drawn from their appearances). */
const shown = (pdf: string) => { try { return execFileSync("pdftotext", ["-layout", "-l", "1", pdf, "-"], { encoding: "utf8" }); } catch { return ""; } };

(async () => {
  // ──────────────────────────────────────────── F6: the oath block of IMM 5409 (no server)
  const inv5409 = inventory("imm5409e");
  const S5 = "IMM_5409[0].Page1[0].Section5[0].";
  const oath = oathBoxes(inv5409.fields).map((f) => f.data_path);
  const expected = ["City", "AdminDecl", "County", "Province", "Country", "Title", "Day", "Month", "Year", "SignatureAdminDecl"].map((n) => `${S5}${n}[0]`);
  ok("F6: IMM 5409's oath block is the place declared, the administrator's name, title and signature, and the date (10 boxes)", oath.length === 10 && expected.every((p) => oath.includes(p)), oath);
  ok("F6 fail: the declarants' own names and signatures, the jurisdiction and the links are not oath boxes", ![`${S5}NameDecl[0]`, `${S5}NamePartner[0]`, `${S5}SignatureDecl[0]`, "IMM_5409[0].Page1[0].Info[0].City[0]", `${S5}link[0]`].some((p) => oath.includes(p)));
  const steps5409 = personSteps(inv5409.fields, { [`${S5}NameDecl[0]`]: "CLIENTA EXAMPLE" }, inv5409.groups ?? []);
  const f6 = steps5409.find((s) => s.finding === "F6");
  ok("F6: filling IMM 5409 gives the person step 'at the oath' listing those boxes, said in plain words", f6?.kind === "oath" && f6.boxes.length === 10 && /never fills them/.test(f6.say) && /Declared before me/.test(f6.say), f6?.say);
  ok("F6 fail: forms with no solemn declaration (IMM 5476, IMM 1295, IMM 1344, IMM 5707) get no oath step", ["imm5476e", "imm1295e", "imm1344e", "imm5707e"].every((f) => { const i = inventory(f); return oathBoxes(i.fields).length === 0 && !personSteps(i.fields, {}, i.groups ?? []).some((s) => s.finding === "F6"); }));
  const moved = inv5409.fields.map((f) => (f.data_path === `${S5}City[0]` ? { ...f, caption: "City" } : f));
  ok("F6 fail: without the 'Declared before me' box the block is found only through the administrator's boxes (no guessing)", oathBoxes(moved).map((f) => f.data_path).join() === `${S5}AdminDecl[0],${S5}SignatureAdminDecl[0]`, oathBoxes(moved).map((f) => f.data_path));
  ok("F6 with F2: the administrator's signature is both an oath box and a signature box; neither is ever written", isOathBox(inv5409.fields, { data_path: `${S5}SignatureAdminDecl[0]` }) && isSignatureBox(inv5409.fields.find((f) => f.data_path === `${S5}SignatureAdminDecl[0]`)!));
  const box = (p: string) => inv5409.fields.find((f) => f.data_path === p)!;
  ok("F6 (fill rule, review 5): a mapped oath box is 'by a person' for the oath, a declarant's signature for signing; a name box may be written", /^the oath/.test(byAPerson(inv5409.fields, box(`${S5}City[0]`)) ?? "") && /^a signature/.test(byAPerson(inv5409.fields, box(`${S5}SignatureDecl[0]`)) ?? "") && byAPerson(inv5409.fields, box(`${S5}NameDecl[0]`)) === null);
  // Review 2: static forms mark nothing required, yet are signed: each signature is listed for the person.
  const sign5409 = steps5409.find((s) => s.finding === "F2");
  ok("F2 on a static form (review 2): IMM 5409 lists both declarants' signatures (not the administrator's: that is the oath), signed by hand", sign5409?.boxes.join() === `${S5}SignatureDecl[0],${S5}SignaturePartner[0]` && /by hand on the printed form/.test(sign5409.say), sign5409);
  const inv5476s = inventory("imm5476e");
  const sign5476 = personSteps(inv5476s.fields, {}, inv5476s.groups ?? []).find((s) => s.finding === "F2");
  ok("F2 on a static form (review 2): IMM 5476 lists its signature boxes for the person", (sign5476?.boxes.length ?? 0) >= 2 && sign5476!.boxes.every((b) => isSignatureBox(inv5476s.fields.find((f) => f.data_path === b)!)), sign5476?.boxes);
  const inv1344 = inventory("imm1344e");
  const sign1344 = personSteps(inv1344.fields, {}, inv1344.groups ?? []).find((s) => s.finding === "F2");
  ok("F2 fail: a form that marks its signatures required (IMM 1344) keeps listing only those, with 'types their own name, then Validate'", !!sign1344 && sign1344.boxes.every((b) => inv1344.fields.find((f) => f.data_path === b)?.required) && /types their own name/.test(sign1344.say));

  // ──────────────────────────────────────────── F5: page fields on static forms (the filler, no server)
  const ev = JSON.parse(readFileSync(join(PROTOTYPE, "evidence-lane", "E1", "imm5409", "values.complete.json"), "utf8")).values as Record<string, string>;
  const som = new Map(inv5409.fields.filter((f) => f.data_path).map((f) => [f.data_path!, f.som!]));
  const pages = (v: Record<string, string>, m = som) => Object.fromEntries(Object.entries(v).map(([p, x]) => [m.get(p) ?? p, x]));
  const r5409 = filler("imm5409e.pdf", ev, pages(ev), "imm5409");
  const pf = r5409.page_fields ?? {};
  ok("F5: IMM 5409 (static) as written: the 18 values are in the form data AND its page fields, each read back by a fresh reader", r5409.read_back_equal === 18 && pf.form_kind === "static" && pf.written === 18 && pf.read_back_equal === 18 && pf.shown_outside_adobe === true, { data: r5409.read_back_equal, pf, error: r5409.error });
  ok("F5: the as-written file is still intact: original bytes kept, nothing else changed, the IRCC usage-rights signature verifies, poppler opens it cleanly", r5409.intact === true && r5409.original_bytes_kept && r5409.signatures?.["/UR3"] === "verified" && r5409.poppler_syntax_errors === 0, { intact: r5409.intact, sigs: r5409.signatures });
  const text = r5409.out ? shown(r5409.out) : "";
  ok("F5: a viewer without XFA (poppler) shows the values on the page: names, place, years and dates", ["CLIENTA EXAMPLE", "PARTNER EXAMPLEP", "NEW DELHI", "2015-06-01", "2026-10-24"].every((v) => text.includes(v)));
  const blank = filler("imm5409e.pdf", ev, {}, "imm5409-data-only");
  ok("F5 fail (the finding reproduced): written as before (form data only), the same viewer shows none of the values", blank.read_back_equal === 18 && blank.page_fields?.form_kind === "none" && !["CLIENTA EXAMPLE", "NEW DELHI"].some((v) => shown(blank.out).includes(v)), blank.page_fields);
  const radio = `${"IMM_5409[0].Page1[0].Section2[0]."}yesno[0]`;
  const odd = filler("imm5409e.pdf", { [radio]: "9" }, { [radio]: "9" }, "imm5409-odd");
  ok("F5 fail: a choice value with no widget of its own on the page is not guessed: left unset, reported, not 'shown outside Adobe'", odd.page_fields?.not_set?.[0]?.name === radio && odd.page_fields.shown_outside_adobe === false && odd.page_fields.written === 0, odd.page_fields);
  const radios = filler("imm5409e.pdf", { [radio]: "1" }, { [radio]: "1" }, "imm5409-yes");
  ok("F5: a radio group's page field turns on the widget of the value written (Yes = 1), read back as 1", radios.page_fields?.read_back_equal === 1 && radios.intact === true, radios.page_fields);
  const inv5476 = inventory("imm5476e");
  const som5476 = new Map(inv5476.fields.filter((f) => f.data_path).map((f) => [f.data_path!, f.som!]));
  const v5476 = { "IMM_5476[0].Page1[0].SectionA[0].familyName[0]": "EXAMPLE", "IMM_5476[0].Page1[0].SectionA[0].givenName[0]": "CLIENTA", "IMM_5476[0].Page1[0].SectionA[0].DOB[0]": "1990-01-01" };
  const r5476 = filler("imm5476e.pdf", v5476, pages(v5476, som5476), "imm5476");
  ok("F5: IMM 5476 (the other static form) shows its values outside Adobe too, intact", r5476.page_fields?.shown_outside_adobe === true && r5476.intact === true && shown(r5476.out).includes("CLIENTA"), { pf: r5476.page_fields, error: r5476.error });
  const inv1295 = inventory("imm1295e");
  const p1295 = inv1295.fields.find((f) => f.data_path && f.ui === "textEdit")!;
  const r1295 = filler("imm1295e.pdf", { [p1295.data_path!]: "EXAMPLE" }, { [p1295.som!]: "EXAMPLE" }, "imm1295");
  ok("F5 fail: a dynamic form (IMM 1295) has no page fields for its boxes: none set, said 'dynamic', the file intact as before", r1295.page_fields?.form_kind === "dynamic" && r1295.page_fields.written === 0 && r1295.intact === true, { pf: r1295.page_fields, error: r1295.error });
  // Break M1, M2 / review 1: a page field is set only when it can draw the value exactly; "shown" means drawn.
  const first = "IMM_5409[0].Page1[0].Info[0].FirstName[0]", country = "IMM_5409[0].Page1[0].Info[0].Country[0]", other = "IMM_5409[0].Page1[0].Section4[0].TextField2[0]";
  const hostile = { [first]: "ŁUKASZ ŻÓŁĆ", [country]: "भारत", [other]: "line one\nline two" };
  const rh = filler("imm5409e.pdf", hostile, hostile, "imm5409-hostile");
  const why = (n: string) => rh.page_fields?.not_set?.find((x: { name: string }) => x.name === n)?.why ?? "";
  ok("F5 fail (break M1): letters the page font cannot draw (Polish Ł, Devanagari) are not drawn as '?': left unset with the reason, not 'shown outside Adobe'", /cannot draw/.test(why(first)) && /cannot draw/.test(why(country)) && rh.page_fields.shown_outside_adobe === false && !shown(rh.out).includes("?UKASZ"), rh.page_fields?.not_set);
  ok("F5 fail (break M2): several lines in a one-line page field are not cut to the first line: left unset with the reason", /several lines/.test(why(other)) && !shown(rh.out).includes("line one"));
  ok("F5 (break M1): those values are still in the form data, read back exactly, and the file is intact (Adobe shows them)", rh.read_back_equal === 3 && rh.intact === true, { data: rh.read_back_equal, intact: rh.intact });
  const long = { [first]: "CLIENTA " + "EXAMPLE".repeat(10) };
  const rl = filler("imm5409e.pdf", long, long, "imm5409-long");
  ok("F5 fail (break M2, m4): a name longer than the page field's width is not drawn cut off at both ends: left unset, 'too long'", /too long/.test(rl.page_fields?.not_set?.[0]?.why ?? "") && rl.page_fields.written === 0, rl.page_fields?.not_set);
  const unit = "IMM_5476[0].Page1[0].SectionB[0].question7[0].unit[0]";
  const rm = filler("imm5476e.pdf", { [unit]: "UNIT 123456789" }, { [unit]: "UNIT 123456789" }, "imm5476-maxlen");
  ok("F5 fail (break m3): a value longer than the page field's maximum length (IMM 5476 unit, 10) is not set", /maximum length|10 characters/.test(rm.page_fields?.not_set?.[0]?.why ?? ""), rm.page_fields?.not_set);
  const accents = { [first]: "JOSÉ FRANÇOIS MÜLLER" };
  const ra = filler("imm5409e.pdf", accents, accents, "imm5409-accents");
  ok("F5: letters the font does have (é, ç, ü) are drawn and read back from the drawing itself", ra.page_fields?.read_back_equal === 1 && ra.page_fields.shown_outside_adobe === true && shown(ra.out).includes("JOSÉ FRANÇOIS MÜLLER"), ra.page_fields);
  const zero = filler("imm5409e.pdf", { [radio]: "0" }, { [radio]: "0" }, "imm5409-zero");
  ok("F5 fail (break m1): a radio value that is not one of its options ('0') never turns on the widget that happens to be named /0 (Yes)", zero.page_fields?.written === 0 && zero.page_fields.not_set?.length === 1, zero.page_fields);
  const unknown = filler("imm5409e.pdf", { [first]: "X" }, { "IMM_5409[0].Nowhere[0]": "X" }, "imm5409-unknown");
  ok("F5 fail (break m2, review 6): static is read from the file: a static form whose names all miss is 'static', with the miss counted, not 'dynamic'", unknown.page_fields?.form_kind === "static" && unknown.page_fields.without_page_field === 1 && unknown.page_fields.shown_outside_adobe === false, unknown.page_fields);
  const sig1295 = filler("imm1295e.pdf", { [p1295.data_path!]: "EXAMPLE" }, { [p1295.som!]: "EXAMPLE", "IMM_1295[0].Page1[0].Sig[0]": "X" }, "imm1295-sig");
  ok("F5 fail (break m2): a dynamic form stays 'dynamic' and untouched even when a request names one of its few page fields", sig1295.page_fields?.form_kind === "dynamic" && sig1295.page_fields.written === 0 && sig1295.intact === true, sig1295.page_fields);

  // ──────────────────────────────────────────── QA-33: A4 reuse compares the kind of box (no server)
  const inv5257 = inventory("imm5257e");
  const uci = inv5257.fields.find((f) => f.data_path && f.ui === "textEdit" && /UCI/i.test(f.caption ?? ""))!;
  const prior = (ui?: string | null): Prior => ({ data_path: uci.data_path!, caption: uci.caption ?? null, outcome: "mapped", fact: "person.uci", person: "form_subject", transform: "as_is", row: null, condition: null, edition: "IMM 5257 (01-2020)", options: null, ...(ui === undefined ? {} : { ui }) });
  ok("QA-33: a form field that is the same kind of box as in the earlier edition is reused", planDraft(inv5257, [prior("textEdit")]).reused.length === 1);
  ok("QA-33 fail: the earlier edition's date box that is a text box now (UCI) is not reused: the AI or a person drafts it", planDraft(inv5257, [prior("dateTimeEdit")]).reused.length === 0, uci.caption);
  ok("QA-33: a prior that does not know its kind of box (older callers) is compared on caption and choices as before", planDraft(inv5257, [prior(undefined)]).reused.length === 1);

  // ──────────────────────────────────────────── through the API (isolated copy, US$0)
  await call("POST", "/demo/load");
  const rowId = (k: string) => sql(`select id from combination where combination_key='${k}'`);
  const vv = rowId("vv.single"), wp = rowId("wp.family");
  // QA-34: fill refusals no suite reached (P-69 coverage floor). W1-02 (P-102): the capture refusals, QA-15 (a form code
  // in any case at capture start) and D3 (screen-map drafts reused) are parked with the browser extension.
  let r = await call("POST", `/combinations/${wp}/fill`, { form: "IMM 1295", person: "nobody", mode: "draft" });
  ok("QA-34 fail: filling a form for a person it does not apply to is a 404 in plain words", r.status === 404 && /does not apply to that person/.test(r.body.message), r.body?.message);
  r = await call("POST", `/combinations/${wp}/fill`, { form: "IMM 1295", person: "principal" });
  ok("QA-34: with no mode the fill uses the latest release (or says plainly why it cannot)", (r.status === 201 && r.body.label) || (r.status >= 400 && r.status < 500 && typeof r.body.message === "string"), { status: r.status, label: r.body?.label, message: r.body?.message });

  // F5 through the API: IMM 1295 is dynamic: no page fields set, said so in the report and the artifact.
  const f = (await call("POST", `/combinations/${wp}/fill`, { form: "IMM 1295", person: "principal", mode: "draft" })).body;
  const art = f.artifact_id ? sql(`select detail->'page_fields'->>'form_kind' from generated_artifact where id='${f.artifact_id}'`) : "";
  ok("F5 (API): the fill report and the artifact say whether page fields were set; IMM 1295 is dynamic (none), still intact", f.report?.page_fields?.form_kind === "dynamic" && f.report.page_fields.requested > 0 && art === "dynamic" && f.report.intact === true, { pf: f.report?.page_fields, art });
  ok("F6 fail (API): IMM 1295 has no oath block: no box is 'the oath' and no F6 step", !f.boxes.some((b: { why?: string }) => /the oath/.test(b.why ?? "")) && !f.person_steps.some((s: { finding: string }) => s.finding === "F6"));
  // Review 4 / break: a static form through the API (IMM 5476 for the work permit family's principal).
  const g = (await call("POST", `/combinations/${wp}/fill`, { form: "IMM 5476", person: "principal", mode: "draft" })).body;
  const shownApi = g.artifact_id ? shown(join(ROOT, sql(`select path from generated_artifact where id='${g.artifact_id}'`))) : "";
  ok("F5 (API, review 4): IMM 5476 filled through the API is static: every value written is drawn on its page field, read back, intact", g.report?.page_fields?.form_kind === "static" && g.report.page_fields.requested > 0 && g.report.page_fields.read_back_equal === g.report.page_fields.written && g.report.intact === true && shownApi.length > 0, { pf: g.report?.page_fields, error: g.message });
  ok("F2 (API, review 2): the IMM 5476 fill lists its signatures for the person; none is written", g.person_steps?.some((s: { finding: string }) => s.finding === "F2") && !g.boxes?.some((b: { result: string; why?: string }) => b.result === "written" && /signature/.test(b.why ?? "")), g.person_steps?.map((s: { finding: string }) => s.finding));

  // ──────────────────────────────────────────── evidence for the Lead and reset
  const out = join(STUDIO, "evidence", "forms-slice2b"); mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "f5-imm5409-report.json"), JSON.stringify({ written_with_page_fields: { ...r5409, output: "(temporary)", out: undefined }, data_only: { page_fields: blank.page_fields, read_back_equal: blank.read_back_equal } }, null, 1));
  writeFileSync(join(out, "f5-imm5409-page1-text.txt"), text);
  await call("POST", "/demo/reset", { confirm: "RESET" });
  console.log(`\n${pass}/${pass + fail} passed`);
  writeFileSync(join(out, "check_forms_slice2b.json"), JSON.stringify({ at: new Date().toISOString(), port: PORT, database: DB, paid_calls: 0, pass, fail, log }, null, 1));
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
