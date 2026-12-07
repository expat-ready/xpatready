Title: runtime: IR-2b — realistic names in the demo seed, no "(Sample)" suffix; validated hashes recomputed only by familyFactsHash, filled values proven unchanged

## Explainer
What changed: the demo's people now have realistic, made-up names instead of "Client A (Sample)", "Representative (Sample)" and the like. The one "Sample data" ribbon (IR-2a) stays and says the people are made up.
* The family case SAMPLE-VV-FAMILY-1 (`samples/sample-cases.json`): Priya Raman (principal), Arjun Nair (partner), Meera Raman (child), Kiran Raman (child 18 or over). The study-permit family: Lucas Moreau, Camille Moreau, Leo Moreau. The thin case (`samples/finished-story.json`): Tomas Novak.
* The Sample firms' staff (`samples/firms.json`, display names only): Elena Marchetti (representative, Owner), Jordan Reyes (case officer), Daniel Osei (second representative), Hannah Lindqvist (solo representative). Their legal-name fields, emails, licences and the forms' facts are unchanged.
* The saved Adobe read-backs (`samples/validated-imm5257.json`, `samples/validated-imm5257-paper.json`): only each copy's `person` and `family_facts_hash` changed, written by the checked-in `tools/ir2b-recompute-validated-hashes.ts` through `familyFactsHash`. Before it writes, the script finds, for every saved read-back, the copy whose hash under the OLD names equals the saved hash (the same facts) and whose `valuesHash` equals the saved `values_sha256` (byte-identical filled form fields); it stops if any read-back has no such copy, or if a fact's own value is a person's name. All 5 matched; `values_sha256`, `copy_sha256` and `validated_sha256` are untouched.
* The demo reset (`platform/identity/demo-reset.ts`): the seed never changes an existing staff row, so on a database seeded before this PR (the Mac demo) the reset now gives a Sample staff member the seed's new name only while their name is still the one the seed gave before (`FORMER_SAMPLE_NAMES`); one audit line each (`platform.staff.renamed`, actor `system:demo-reset`, before and after); a name a person changed is kept.
Why: IR-2b (BACKLOG; second track `design/second-track-IR-rows-2026-12-07.md`, Lead 44 on #5580), after IR-2a merged.
What could break: tests that read the seeded names (13 updated here); tests that make their own people by SQL or API with "(Sample)" names keep them (pf4ps, as2*, c72, j_107, qa285, b99, c102, aud4s: their own fixtures). The forms are unchanged: the names on the filled PDFs still come from the existing sample record ("CLIENTA EXAMPLE" and so on), not from the display names; renaming those would change the filled values and void the Adobe validations (the row's stop).

Duplicate check: searched BACKLOG.md (IR-2, IR-2a-d rows), history/BACKLOG-done-*.md, qa/BUGS.md, open PRs (titles and branches: none for IR-2b, realistic names or the demo seed's names) and main's code (`samples/*.json`, `api/src/demo*.ts`, `sample-validated.ts`); none.
Docs read: none (no new library API).
Card unchanged: api/src/MODULE.demo.md and api/src/platform/MODULE.md (their row files `MODULE.demo.rows/IR-2b.md` and `platform/MODULE.rows/IR-2b.md` name the new test, the tool and the reset step).

## Plan
1. A browser check first (`tests/check_ir2b_realistic_names_browser.ts`): Demo › Reset, then the finished story; IR-2a's walk of screens 3-10 at 1440 px finding no "(Sample)" suffix after a name; the validated-copy words; the lock button.
2. The renames in the three sample files.
3. `tools/ir2b-recompute-validated-hashes.ts`, run on a copy that loaded the finished story with the new names (check mode, then `--write`, then check mode again: unchanged).
4. The reset's staff rename, audited.
5. The tests that read the seeded names.

## Done when; stop after 3 tries on any one failing check
Done when: `tests/check_ir2b_realistic_names_browser.ts` passes on an isolated copy:
* after a demo reset, screens 3-10 (Home, Plan and billing, Pipeline, Leads, a prospect, its sent retainer, the client's signing link, the family case and its People tab, the questionnaire) show no name with a "(Sample)" suffix;
* "Validated copy uploaded back" still shows on the family case, and the finished story still says "4 validated in Adobe on the Mac and read back equal" (release 1) and "Kiran Raman's Paper IMM 5257 was validated in Adobe on the Mac and read back equal" (the hash test: the saved hashes match the copies under the new names);
* the reset renames staff still holding the old seeded name, with an audit line, and keeps a name a person changed.

Mutation: saved read-backs not recomputed (old hashes kept with the new names) -> the two validated-copy steps fail (30/32, exit 1)
Mutation: demo-reset.ts without renameFormerSampleStaff -> "the reset renames Sample staff …" and 8 screen steps fail ("Representative (Sample)"; 20/31, exit 1)
Mutation: demo-reset.ts renames any Sample staff name (the FORMER_SAMPLE_NAMES guard removed) -> "a name a person changed is kept by the reset" fails (exit 1)

## Left on purpose (question for the tech lead)
Two "(Sample)" words stay on screens 3-10; the check names them and skips only these two:
* "Team (Sample)" on Plan and billing: the plan catalogue's name, written by the PF-3 migration (`20261114015002_pf3_platform_tables`) in every environment, not a sample file; prices are billing. Recommendation: a separate small row (a data migration renaming the three Sample plans, or a display rule on the billing page), the Lead's call because it changes what every environment shows.
* "Letter of invitation (Sample)" on the case: a document kind marked Sample until the immigration expert confirms it (`api/src/documents/case-kinds.ts`), a reasoned label like IR-2a's kept milestone pill, not a name. Recommendation: keep.
Also not changed: the firm names ("Sample immigration firm", "Sample solo practice") carry no suffix; the firm name and logo are IR-2's wider scope (IR-3 header), not this row.

## Checks
(filled in below with exit codes before the review)
