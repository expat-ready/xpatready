// B84 (QA-235, C7.7): the filler's own checks on a schedule and a dependants' form. IMM 0008 DEP's blank file holds an
// empty <xfa:data/>, which the read-back (p1/e5_roundtrip.py read_back) read as one data leaf at path "": once a value
// was written that root was no longer a leaf, so it counted as "other data changed" and every copy was refused as not
// intact. The data root is an ancestor of every written path, so it is never "other" data. A real change to another leaf
// is still caught, and so is a value nobody wrote in a leaf the blank did not hold (review m1: on DEP every leaf is new).
// Also releaseForms (engine/runtime/forms.ts), the form numbers a case's fill accepts (QA-235). IRCC's blank files in
// official-sources, Sample values; no server, no database, US$0.
//   tsx studio/tests/check_b84_fill_intact.ts
import fc from "fast-check";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { releaseForms } from "../engine/runtime/forms.ts";
import { recorder } from "./runtime/api.ts";
import { ROOT as REPO_ROOT, repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths

const { ok, summary } = recorder();
const SOL = repoPath("solution"), ROOT = REPO_ROOT;
const PY = join(ROOT, ".tools", "solution-1-prototype", ".venv", "bin", "python");
const P1 = join(SOL, "prototype", "p1"), FILL = join(SOL, "prototype", "p5", "fill.py");
const dir = mkdtempSync(join(tmpdir(), "b84-fill-"));
type Report = { written: number; read_back_equal: number; other_data_leaves_changed: number; intact: boolean };

/** p5/fill.py, the filler a case's copy uses (api/src/fill.ts), on IRCC's blank file. */
function fill(file: string, values: Record<string, string>): Report {
  const req = join(dir, `${file}.request.json`);
  writeFileSync(req, JSON.stringify({ form_file: `${file}.pdf`, values, page_fields: {}, out: join(dir, `${file}.pdf`) }));
  const r = spawnSync(PY, ["-I", FILL, req], { encoding: "utf8", timeout: 120_000, maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(r.stderr.slice(-400));
  return JSON.parse(r.stdout.trim().split("\n").pop()!);
}
/** read_back on a copy that writes `values` plus one more leaf (the blank's leaf ending `extraEnd`, or the path `extraEnd`
 *  itself when `fresh`), checked against `values` alone. */
function tampered(file: string, values: Record<string, string>, extraEnd: string, fresh = false): { other: number; extra: string | null } {
  const code = `
import sys, json, xml.etree.ElementTree as ET
sys.path.insert(0, ${JSON.stringify(P1)})
import e5_roundtrip as E
b = E.official(${JSON.stringify(`${file}.pdf`)}).read_bytes(); values = json.loads(${JSON.stringify(JSON.stringify(values))})
parts = {k: v.get_object().get_data() for k, v in E.xfa_streams(E.open_reader(b)).items()}
extra = ${JSON.stringify(extraEnd)} if ${fresh ? "True" : "False"} else next((p for p, _ in E.leaves(E.data_root(ET.fromstring(parts["datasets"]))) if p.endswith(${JSON.stringify(extraEnd)}) and p not in values), None)
out, _ = E.write(b, E.new_datasets(parts["datasets"], {**values, **({extra: "SAMPLE-OTHER"} if extra else {})}), "append-only-encrypted-diagnostic" if E.open_reader(b).is_encrypted else "append-only")
print(json.dumps({"other": E.read_back(out, values, parts)["other_data_leaves_changed"], "extra": extra}))`;
  const r = spawnSync(PY, ["-I", "-c", code], { encoding: "utf8", timeout: 120_000, maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(r.stderr.slice(-400));
  return JSON.parse(r.stdout.trim().split("\n").pop()!);
}

try {
  const dep = fill("imm0008depe", { "form1[0].Page1[0].AddDependant[0].q1[0].FamilyName[0]": "SAMPLE", "form1[0].Page1[0].AddDependant[0].q1[0].GivenName[0]": "SAMPLE A" });
  ok("C7.7 B84 pass: IMM 0008 DEP (blank data root) filled with two values reads both back, counts no other data changed, and is intact", dep.written === 2 && dep.read_back_equal === 2 && dep.other_data_leaves_changed === 0 && dep.intact === true, dep);
  const sch = fill("imm5257_1e", { "Schedule1[0].FamilyName[0]": "SAMPLE", "Schedule1[0].GivenName[0]": "SAMPLE A" });
  ok("C7.7 B84 pass: IMM 5257 SCH1 filled with two values is intact", sch.written === 2 && sch.read_back_equal === 2 && sch.intact === true, sch);
  const other = tampered("imm5257e", { "form1[0].Page1[0].PersonalDetails[0].Name[0].FamilyName[0]": "SAMPLE" }, "GivenName[0]");
  ok("C7.7 B84 fail: another data leaf changed beside the written one is still counted (IMM 5257), so such a copy is not intact", !!other.extra && other.other >= 1, other);
  const stray = tampered("imm0008depe", { "form1[0].Page1[0].AddDependant[0].q1[0].FamilyName[0]": "SAMPLE" }, "form1[0].Page1[0].AddDependant[0].q1[0].GivenName[0]", true);
  ok("C7.7 B84 fail (review m1): on IMM 0008 DEP (no data in the blank) a value nobody wrote beside the written one is counted, so such a copy is not intact", stray.other >= 1, stray);
  const placeholders = tampered("imm0008depe", { "form1[0].Page1[0].AddDependant[2].q1[0].FamilyName[0]": "SAMPLE" }, "form1[0].Page1[0].AddDependant[0].q1[0].FamilyName[0]", true);
  ok("C7.7 B84 pass: the empty placeholders a write adds before its row (DEP's third dependant) are not other data; only the stray value is", placeholders.other === 1, placeholders);
  // releaseForms: exactly the numbers the release writes (its form lines and field maps), as written.
  const rel = releaseForms({ forms: [{ form_number: "IMM 5257" }, { form_number: "IMM 5257 SCH1" }, { form_number: "IMM 5409" }], field_maps: [{ form_number: "IMM 5257" }, { form_number: "IMM 0008 DEP" }] });
  ok("C7.7 B84 pass (QA-235): releaseForms holds every form line and every field map, schedules and dependants' forms included, once each", JSON.stringify([...rel].sort()) === JSON.stringify(["IMM 0008 DEP", "IMM 5257", "IMM 5257 SCH1", "IMM 5409"]), [...rel]);
  ok("C7.7 B84 fail (QA-235): a number the release does not write is not in it, nor the same number in other case, spacing or with a space added", ["IMM 9999", "imm 5257 sch1", "IMM5257SCH1", "IMM 5257 SCH1 ", "IMM 0008", ""].every((f) => !rel.has(f)));
  ok("C7.7 B84 fail: a release with no forms and no field maps accepts nothing", releaseForms({ forms: [], field_maps: [] }).size === 0);
  // STANDARDS §7 [M] (an engine change): generated releases, with duplicates, other case, spacing and numbers in neither
  // list. Membership is exactly the union of the two lists' numbers as written: nothing added, nothing normalised.
  const num = fc.oneof(fc.constantFrom("IMM 5257", "IMM 5257 SCH1", "imm 5257 sch1", "IMM 5257 SCH1 ", "IMM5257SCH1", "IMM 0008 DEP", "IMM 0008", ""), fc.string({ maxLength: 12 }));
  const lines = fc.array(num.map((form_number) => ({ form_number })), { maxLength: 6 });
  try {
    fc.assert(fc.property(lines, lines, num, (forms, field_maps, asked) => {
      const got = releaseForms({ forms, field_maps }), want = [...forms, ...field_maps].map((f) => f.form_number);
      return got.has(asked) === want.includes(asked) && got.size === new Set(want).size && want.every((f) => got.has(f));
    }), { numRuns: 1000 });
    ok("C7.7 B84 property (QA-235, STANDARDS §7): for generated releases a number is accepted exactly when a form line or a field map writes it, as written", true);
  } catch (e) { ok("C7.7 B84 property (QA-235, STANDARDS §7): for generated releases a number is accepted exactly when a form line or a field map writes it, as written", false, (e as Error).message.slice(0, 400)); }
  const empty = readFileSync(join(SOL, "official-sources", "ircc", "forms", "imm0008depe.pdf")).length > 0;
  ok("C7.7 B84 (setup): IRCC's blank IMM 0008 DEP is in official-sources", empty);
} finally { rmSync(dir, { recursive: true, force: true }); }
process.exit(summary() ? 1 : 0);
