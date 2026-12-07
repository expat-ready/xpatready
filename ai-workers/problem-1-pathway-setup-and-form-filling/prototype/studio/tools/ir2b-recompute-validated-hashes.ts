// IR-2b (Lead 44 on #5580; second track): the Sample family got realistic names (samples/sample-cases.json,
// samples/finished-story.json) in place of "Client A (Sample)" and the like. A saved read-back's family facts hash names
// each person by their name on the case (api/src/sample-validated.ts familyFactsHash), so the renamed people need new
// hashes, or the validated copies stop counting. This script is the one way they change: for each saved read-back in
// samples/validated-imm5257.json and samples/validated-imm5257-paper.json it finds the case's IMM 5257 copy that
//   (1) reads the same facts as the copy validated in Adobe: familyFactsHash of the copy's facts, with each person named
//       by their OLD name, equals the saved hash (or, once rewritten, with the new name: then nothing changes), and
//   (2) writes byte-identical values: valuesHash of the copy equals the saved values_sha256 (the filled form fields),
// and only then writes the person's new name and familyFactsHash with the new names. Nothing else in the files changes.
// It stops, writing nothing, if any saved read-back has no such copy (a fact or a filled value would change) or if a fact
// names a person (a fact's own value equal to an old name: renaming would change the facts themselves).
// Run on an isolated copy that loaded Demo › Load the finished story with the new names (the release 1 copies of the
// checkpoint and the release 2 Paper copy both stay on the case):
//   cd prototype/studio && DATABASE_URL=postgresql://xr_studio@127.0.0.1:54329/<db> TSX_TSCONFIG_PATH=api/tsconfig.json \
//     node --import tsx tools/ir2b-recompute-validated-hashes.ts [--write]
// Without --write it only checks: exit 0 when the saved files already hold the new names and hashes, else 1.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Db, STUDIO } from "../api/src/core.ts";
import { withFirm } from "../api/src/platform/firm-scope.ts";
import { SAMPLE_CASE } from "../api/src/sample-case.ts";
import { familyFactsHash, valuesHash, VALIDATED_FILE, VALIDATED_PAPER_FILE, type SavedFile } from "../api/src/sample-validated.ts";

/** IR-2b's renames of the Sample family case (old name → new name). */
export const RENAMES: Record<string, string> = {
  "Client A (Sample)": "Priya Raman",
  "Partner (Sample)": "Arjun Nair",
  "Child (Sample)": "Meera Raman",
  "Child 18 or over (Sample)": "Kiran Raman",
};
type Fact = { box: string; fact: string; about: string; row: number | null; value: unknown };

const write = process.argv.includes("--write");
const db = new Db();
const c = await db.case.findFirst({ where: { reference: SAMPLE_CASE.reference }, select: { id: true, firmId: true } });
if (!c?.firmId) { console.error(`No case ${SAMPLE_CASE.reference} with a firm in this database: load the finished story first.`); process.exit(2); }
const out = await withFirm(c.firmId, async () => {
  const people = await db.caseParticipant.findMany({ where: { caseId: c.id }, select: { subjectId: true, subject: { select: { label: true } } } });
  const nameOf = (about: string) => about === "case" ? "case" : people.find((p) => p.subjectId === about)?.subject.label ?? about;
  const back = Object.fromEntries(Object.entries(RENAMES).map(([o, n]) => [n, o]));
  const oldNameOf = (about: string) => back[nameOf(about)] ?? nameOf(about);
  const copies = (await db.formInstance.findMany({ where: { caseId: c.id, formNumber: "IMM 5257", status: "GENERATED" }, select: { id: true, path: true, snapshot: { select: { factsJson: true } } } }))
    .map((x) => {
      const facts = ((x.snapshot?.factsJson as { facts?: Fact[] } | null)?.facts ?? []);
      return { id: x.id, facts, newHash: familyFactsHash(facts, nameOf), oldHash: familyFactsHash(facts, oldNameOf), values: valuesHash(x.path) };
    });
  // A fact whose own value is a person's old or new name would change with the rename: stop.
  const named = copies.flatMap((x) => x.facts.filter((f) => typeof f.value === "string" && (Object.hasOwn(RENAMES, f.value) || Object.hasOwn(back, f.value))).map((f) => `${f.fact} = ${String(f.value)}`));
  if (named.length) return { stop: `A fact holds a person's name, so renaming would change the facts: ${[...new Set(named)].join("; ")}` };
  const results: { file: string; changed: number; unchanged: number }[] = [], missing: string[] = [];
  const next = new Map<string, SavedFile>();
  for (const file of [VALIDATED_FILE, VALIDATED_PAPER_FILE]) {
    const saved = JSON.parse(readFileSync(join(STUDIO, file), "utf8")) as SavedFile;
    let changed = 0, unchanged = 0;
    for (const s of saved.copies) {
      const to = RENAMES[s.person] ?? s.person;
      const done = copies.find((x) => x.newHash === s.family_facts_hash && x.values === s.values_sha256);
      if (done && to === s.person) { unchanged++; continue; }
      const copy = copies.find((x) => x.oldHash === s.family_facts_hash && x.values === s.values_sha256);
      if (!copy) { missing.push(`${file}: ${s.person} (no copy with the same facts and byte-identical values)`); continue; }
      s.person = to; s.family_facts_hash = copy.newHash; changed++;
    }
    results.push({ file, changed, unchanged });
    next.set(file, saved);
  }
  return { results, missing, next };
});
await db.$disconnect();
if ("stop" in out) { console.error(`STOP  ${out.stop}`); process.exit(1); }
console.log(JSON.stringify({ results: out.results, missing: out.missing }));
if (out.missing.length) { console.error("Nothing written: a saved read-back has no copy with the same facts and the same filled values."); process.exit(1); }
const changed = out.results.reduce((n, r) => n + r.changed, 0);
if (!changed) { console.log("The saved read-backs already hold the new names and their hashes."); process.exit(0); }
if (!write) { console.error(`${changed} saved read-back(s) still hold the old names: run again with --write.`); process.exit(1); }
for (const [file, saved] of out.next) writeFileSync(join(STUDIO, file), JSON.stringify(saved, null, 1) + "\n");
console.log(`Written: ${changed} read-back(s) renamed, hashes recomputed by familyFactsHash; values_sha256 unchanged (byte-identical filled values).`);
