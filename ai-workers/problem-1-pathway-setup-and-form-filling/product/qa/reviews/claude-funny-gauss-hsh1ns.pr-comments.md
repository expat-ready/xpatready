# PR #5102 (AS-2c) — comment lines for the Lead to post (P-911: a lane posts no gate line)

* Round 1 (after the reviewer's verdict on 169ec64e8d): `Reviewer: Changes 169ec64e8d482000c6087a8395d65742c694268d`
* Round 2 (the reviewer read only the diff since 169ec64e8d; screens/AS-2c/review-r2.md): `Reviewer: Approve f9fe4d356edeb9454d1705a570cd2bd47aa8c9b5`
  Commits after f9fe4d356e are records only (this file, the round-2 review files, the PR body): no code, test or migration change (`git diff --stat f9fe4d356e HEAD` lists only product/ files).
  Round 2's two Nits are left open by the two-round limit (P-916), as follow-ups for AS-2cs or a minor PR: (1) `share.ts` prints a needed answer's words when they equal an undotted key (fix: `x.words === x.ref`); (2) a decomposed accent prints "?" (fix: `normalize("NFC")` in `literal` and `asPrinted`).
  Still waiting: #4932 (FO-15b) to merge; then `git merge origin/main` (a pure merge) and `migration-slots.py check`. The lane does not ready, label or merge (the brief).

## After #4932 merged (Lead 30, 5 Dec; runtime lane)
origin/main merged at afedda4271 (clean); migration re-stamped 20261205070000 → 20261205143000 at 61b5e087c8 (migration-slots PASS). Diff-only re-review of the merge (Opus, screens/AS-2c/review-r3-merge.md): 0 Important, 1 Nit (PR body's stale "Stacked on #4932" paragraph, fixed in the records commit). j_107 23/23 on a fresh isolated copy; the PR's own and related suites exit 0 on 61b5e087c8 (PR body, last section). Commits after 61b5e087c8 are records only (this file, the review file, the PR body): `git diff --stat 61b5e087c8 HEAD` lists only product/ files.

### Gate line (post as is)
Reviewer: Approve 61b5e087c821435ce944fc27034de793ebc898a1

Lead: mark ready (then the label; the lane does not ready, label or merge, P-911). The PR body on GitHub still has the old "Stacked on #4932" paragraph: replace it from screens/AS-2c/pr-body.md.

## CI fix after ready (16:52Z, `fast` red on 3008530755)
LR-138's utc-day check, added on main after AS-2c was written, flagged share.ts: the client copy printed its days ("Assessed on", "Reviewed … on", "Copy made on") as UTC days. Fixed at b00b9e6724: the firm's TIME_ZONE setting with localDate, as the firm and person exports do. New case DW12 (UTC+14 and UTC−11) checks it; mutated back to the UTC day it fails 2, restored 30/30. On b00b9e6724: utc-day-check ok; check_as2c_client_copy 30/30, pf11 71/71, pf21d 84/84; j_107 23/23 on a fresh isolated copy (`runtime_as2cz` :4482); typecheck no new errors; eslint clean.
Diff-only review of `3008530755..b00b9e6724` (Opus, screens/AS-2c/review-r4-utc-day.md): Approve, 0 Important, 1 Nit (DW12 could also assert "Assessed on" and "Reviewed on" in the zone: optional, left for AS-2cs). This push came after the merge round, so it is a further review round: the Lead's `Lead allows round 3:` line (or a ruling that a CI-red fix round counts as the brief's) goes with the gate line.

### Gate line (post as is; replaces the earlier one on 61b5e087c8)
Reviewer: Approve b00b9e672418331b5fc9ed0733b35d4f85a1f0e6

Commits after b00b9e6724 are records only (this file, review-r4-utc-day.md, the PR body). Copilot's two medium findings (comment 7441661479) still wait on the Lead: fix in this PR (recommended) or carry them to AS-2cs.

## Round 3 (Lead 31 allowed it on #5102, comment 7441794724): the utc-day fix and both Copilot findings
Fixed at 29aaf189d2: (A) the shape CHECK also requires `split_part("file_key", '/', 2) = "assessment_id"::text` (the key must be in its own run's folder; new DW9 fail case with another run's folder); (B) a rule with no source prints "Source: Sample (not an official value)", never "Source: not given" (AGENTS rule 4; new DW11 case with `"source": null`). Mutations: the folder condition removed → the new DW9 case fails; "not given" restored → the new DW11 case fails.
On 29aaf189d2: check_as2c_client_copy 32/32; fo15a 45/0, fo15b 40/0, pf11 71/0, pf12 110/0, pf21d 84/0 (run-suites.sh --only, exit 0); j_107 23/23 on a fresh isolated copy (`runtime_as2cc` :4483); migration-slots PASS; check-migration-additive 59/0; utc-day-check ok.
Diff-only Opus review of `3008530755..29aaf189d2` (screens/AS-2c/review-r5-round3.md): Approve, 0 Important, 0 Nit, 0 Pre-existing. Note: a copy that applied this migration's earlier text needs a fresh database (checksum); main and the demo never had it.

### Gate line (post as is; replaces the earlier ones)
Reviewer: Approve 29aaf189d2737b956d5afab80de965043bb6b219

Commits after 29aaf189d2 are records only (this file, review-r5-round3.md, the PR body). The Lead sends the gate line (P-911).

## CI fixes after round 3 (`fast` red on 29aaf189d2; then check_pffp_pdf C4)
Two checks from main that AS-2c's code had never run:
* **7b333cd462:** check-port-contracts.mjs: "real adapter docxTextPdf runs no contract". docxTextPdf now keeps the port's time limit and a sent count, and the AS-2c check runs DocumentPdfPort's contract (5/5; the mutation with no race fails TIMEOUT). Review r6: Approve, 0 Important, 2 Nits. (1) The time limit bounds only async work, and the conversion is synchronous. (2) A zip with no word/document.xml gives a blank PDF, not FAILED. Production input is always our own render, so both are follow-ups for AS-2cs.
* **eb30e0b0a9:** check_pffp_pdf "C4: no app file wires Gotenberg". The share feature binds only docxTextPdf, and the token is renamed SHARE_PDF. Review r7: Approve, 0 Important, 1 Nit: "FO-5p part 2" is named as the converter's owner, as C4 itself says, but FO-5p is the retainer preview.
* **On eb30e0b0a9:** as2c 39/39, pffp 41/41, features_registry 27/27, port contracts 0, typecheck no new errors, eslint clean; j_107 23/23 on a fresh copy at 7b333cd462. These pushes come after the Lead's round 3: two more diff-only rounds, each on a CI-red fix with a code cause (Lead 31's ruling 1).

Question for the tech lead: the client copy now has no path to a real Word-to-PDF converter. It needs a line on FO-5p part 2, or its own row, to bind pdfFromEnv() to SHARE_PDF.

### Gate line (post as is; replaces the earlier ones)
Reviewer: Approve eb30e0b0a9ec03f2b1c967692e03adcb1f31271c

Commits after eb30e0b0a9 are records only (this file, review-r6/r7, the PR body).

## Second merge (fast refused the stamp on 0397ae9518: main's newest became 20261205161700)
origin/main (2bde24aac7) merged in, clean. The migration was re-stamped to 20261205174000_shared__as2c_assessment_share (migration-slots PASS); the SQL is unchanged. On 4f0bc5974a: as2c 39/39, pffp 41/41, fo15b 40/0, pf11 71/0, pf21d 84/0, features_registry 27/0, j_107 23/23 on a fresh isolated copy (`runtime_as2ce` :4485); additive 59/0, utc-day ok, port contracts 0. Diff-only review of the merge (review-r8-merge2.md): Approve, 0 Important; its Nit (a PR-body line) is fixed in the records commit.

### Gate line (post as is; replaces the earlier ones)
Reviewer: Approve 4f0bc5974afa39d4e767028033392100cce85da6

Commits after 4f0bc5974a are records only.
