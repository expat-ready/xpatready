# Review: claude/evidence-xfa-survey (XFA-ENGINE-SURVEY), round 1, whole head 18f632f0470fa87c41d88641adef48cfccff1774

1 Important, 3 Nit, 0 Pre-existing

Root `REVIEW.md` followed, with the 18 judgement rules (`product/rules/review-judgement-rules.md`). This is a fresh, independent reviewer with no earlier round on this PR. It is a records-only PR: a design and research document plus a scratch harness, and no screen. So the screen-review and journey-test steps do not apply and there is no journey score. Not risky under REVIEW.md §5: no money, permissions, schema, migration, CI or merge rules are touched.

Paths below are under `ai-workers/problem-1-pathway-setup-and-form-filling/product/`. "Survey" means `design/xfa-engine-survey-2026-12-14.md`.

## What was checked
* **Diff** (`git diff origin/main...18f632f047`, main at 8bb2c752e): 7 files, all for this row (rule 12, every file belongs to the row). They are the survey, the five harness files and the PR body. No PDF, `node_modules`, output or key is in the diff.
* **(b) Harness re-run by me.** I ran `bash design/xfa-engine-survey-2026-12-14/run.sh /tmp/xfa-review-17548` and it took 8.9 s. Results: `install exit 0`, `probe exit 0`, `roundtrip exit 0` (`incremental:true`, the 3 Sample values read back, 1,365,471 → 1,452,954 bytes, 1,016 ms) and `savecheck exit 0` (`/DocMDP verified`, `/UR3 verified`, `base_bytes_kept`, `template_unchanged`, the 3 values found in the datasets, poppler 0 syntax errors). `out/probe.jsonl` has 22 lines. All 18 rows of survey §4.1 (kind, pages, boxes, buttons) match it exactly. The 4 extra files match too (IMM 0008 Sch 4 13, IMM 5406 98, IMM 5669 320, IMM 5782 67). "35 to 341 boxes" over the 13 dynamic editions is correct. The survey's 1.1-1.2 s for the save is close to my 1.0 s, which is run-to-run noise. `git status` stayed clean after the run.
* **(a) Numbers against the spike** (`design/ag7109-spike-2026-12-08.md`). These all match: the quote "2 of 18 open for editing; 2 more open but show nothing to edit; 14 are refused" (§4 line 75); 194 fields with 141 open on IMM 5257 (§3.1); 5 of 5 barcodes and 186 of 186 positions (§2 step 3); and the reason given for each of the 18 refusals (survey §4.1, last column, against spike §4 rows 1-18). The app rows of 3 + 5 + 1.5 + 2 + 1.5 add up to 13 (spike §5). The writer-trial figures (2,693 values, 25 of 25 signatures) match `design/xfa-writer-trial-2026-11-13.md` lines 7 and 42.
* **(a) Numbers against the census.** I read the census at `origin/claude/cool-ptolemy-0u00w3` head `ab924e69ac17fd95e0b3963c6c51d19fd9cbdf4a`, which is the head the survey names. The edition counts in survey §5.1 match census §4: flow 15, occur 6, binds 2, pictures 6, FormCalc 2, JavaScript "yes, apart from those 9 scripts", FormCalc 6 not running, PDF417 on 6. The yardstick rows 4, 6, 9, 10, 14, 15 and 17 are census §6 word for word. The gap sizes 1.5 + 2 + 2.5 + 3 + 9 + 10 + 1.5 + 2 add up to 31.5. The range 26-38 is copied from census §5. Census §5's own low and high columns give 28.5-34.5, so the census's range is the wider one, and the survey copies it faithfully. 31.5 + 13 = 44.5, and 26-38 + 13 = 39-51. In survey §5.3 the lanes add up to 13, 18 and 13.5, which total 44.5. Option B is 2 + 8 + 9 = 19. 18 × 1.4 = 25.2. There are 75 calendar days from 15 Dec to 28 Feb. All of these add up.
* **(2) The census is referenced, not contained.** Survey line 3 and §5 name the census's lane, file, branch head and draft PR, and §5 promises a re-check if the census changes. The survey has no census tables of its own.
* **(c) Tested and untested claims.** Every tool row carries T or U. The only rows marked T are our engine (from the spike) and pdf.js (my re-run above). Every PDFium "yes" is U ("in tree"). The "(excerpt)" caveat in §3.3 is plain: the vendor hosts were refused, the quotes are web-search excerpts of the named official pages, and the pages were not opened. §6 q2 names the rows a decision rests on so that a person can verify them. I tried four vendor pages from here (developer.adobe.com, developers.foxit.com, kb.itextpdf.com, experienceleague.adobe.com): all four were refused by the session proxy (403), so this confirms the survey's account of the network. The survey says "host not resolvable", which is a small difference in wording. This session has no web-search tool, so I could not spot-check the vendor quotes themselves. I did check these open-source quotes against the live sources:
  * O5: PDFium README line 80, "the XFA feature requires JavaScript", is present.
  * O6: `fpdf_formfill.h` line 358, "All the XFA related interfaces are experimental", is present.
  * O8: Chromium `pdf_features.cc` line 57 has `kPdfXfaSupport` set to `FEATURE_DISABLED_BY_DEFAULT`.
  * O1: in `pdfjs-dist@6.5.438`, `pdf.worker.mjs` defines `template_Script` as a `StringObject` (line 54394), and click scripts go only to `recoverJsURL` (line 51685).
  * Option E's "// TODO: incomplete" for subforms: present in pdf.js `src/core/xfa/template.js` (class `Subform`, line 5038 on master). This is not in the build, and the survey has no O-ID for it.
  * O3 (GitHub issues): `gh` was refused in this session, so not checked.
* **(d) The recommendation follows from the sources.** Option A is the only candidate proven on rows 14 and 17 and on the barcode payload on our forms (spike). Census §6 says one engine covers both families, and the survey's "no STANDARDS §1 gate entry" is correct because A adds no tool. The Foxit gate entry is kept as a draft that applies only if the trial passes, which matches the brief. Rejecting C (AEM 6.5 core support ends 28 Feb 2027, A13; no barcode in HTML5, A7) and D (it re-does passing rows, P-470) is consistent with the sources. The issue is in the 28 Feb lane count and the start date (finding 1).
* **House rules.** No personal names, apart from an npm package identifier, which is noted under Questions. The survey states no immigration facts beyond IRCC form numbers, and the Paper barcode need is cited to P-171. Each legal point (re-extending usage rights, UR3 after added instances, Validate counting for filing) carries "Unconfirmed: no counsel" (survey lines 37, 54, 209, 223, 225, 238). Rule 80 is met: no account, key or purchase was made. Aspose ran in evaluation mode with no key, and the Foxit trial is left to the founder. Rule 104 is met: the PDFium refusal and the Aspose OpenSSL block are named, not worked around. Rule 103 is met: the survey reuses the spike, the reuse analysis and the writer trial.
* **(e) The harness is safe.** It uses Sample values only (`SAMPLE`, `TESTER`, `0000000000`, marked "made-up, never submit"). It reads the blank forms already tracked in `official-sources/ircc/forms` and writes only to the work dir (by default `mktemp -d`) and to a `tempfile.mkdtemp()` (savecheck). The blank and the saved copy are never written into the repository. It runs no downloaded native binary. `aspose-probe.py` is kept but was not run by `run.sh`. I ran no downloaded native binary myself. Finding 3 is the one way an output could land outside the work dir.

## Findings
1. **Important: the 28 Feb verdict's lane count and start date do not follow from the survey's own arithmetic** (bug class: unsupported claim, inconsistent schedule). The survey says 28 Feb holds for all 18 editions "**only on three lanes in parallel**" (survey line 11 and line 238). Census §5 (line 229 on `ab924e69ac`), which the survey takes as its yardstick, says "fits **two or three** lanes in parallel". The survey does not say why two lanes fail, and its own method says they do not:
   * A two-lane split could be lane X = ES3, pictures, FormCalc, binds, flow, host calls and view gaps (21.5) and lane Y = app rows and occur (23).
   * 23 × 1.4 is about 32 working days, which ends about 1 Feb from 15 Dec. That still leaves most of February for the per-family Adobe check.

   The start date also differs in two places. Option A's row says "three lanes in parallel **from early January**" (line 223). §5.3 counts "**from 15 Dec**" and finishes "by mid to late January" (lines 233 and 237). Starting on 4 Jan, the same 25 working days end about 5-8 Feb, not in January. The founder and the Lead decide staffing on this line, so it has to match its numbers. **Fix:** pick one start date and use it in both line 223 and line 237. Then either say "two or three lanes", as the census does, with the two-lane longest lane and end date, or state the reason two lanes are not enough (for example, how much time the per-family Adobe check of condition (2) needs).
2. **Nit: §5.1 row 4 marks pdf.js as tested for flowed layout beyond what was measured** (bug class: tested/untested overclaim). Survey line 203 reads "yes as layout (T: 18 of 18 open with boxes)". 5 of the 15 flow editions are the static ones, and for those pdf.js shows the AcroForm widgets, not its XFA layout (§4.1, line 175). §4.1 itself says it is "Not measured" whether the layout matches Adobe. **Fix:** "partly (T): boxes laid out on the 10 dynamic flow editions; flow correctness not measured; the 5 static editions shown through AcroForm widgets".
3. **Nit: `run.sh` installs pdf.js with no package.json in the work dir** (bug class: unbounded write location). In `design/xfa-engine-survey-2026-12-14/run.sh:7`, `npm i` in a dir with no `package.json` walks up to the nearest parent project. If someone passes a work dir inside the repository (for example `./tmp`), npm can write `node_modules` and edit a parent `package.json` there. The default (`mktemp -d`) and my `/tmp` run were fine. **Fix:** `npm i --prefix "$W" …` (or `npm init -y` in `$W` first), and refuse a work dir inside `$ROOT`.

## Questions (left-out work, for the Lead)
* The decisive vendor quotes are still excerpts that nobody has verified: A1, A5, A6, A7, A13, F1-F6 and I2 (survey §6 q2). Allow the hosts named there, or have the Mac open those pages.
* The Foxit trial (founder's sign-up), the Mac line for Adobe Reader re-opening a browser-saved IMM 5257, and the PDFium-with-XFA run are all open (survey §6 q1, q3, q4). Each needs its own row.
* The open-source table names the package `@patrickdk77/xfa-flatten` (survey line 142). Its scope is a person's handle. It is kept as a citation identifier, but the Lead may prefer "an npm flatten package built on pdf.js, `xfa-flatten` 0.2.0" under AGENTS.md rule 5 (no personal names).
* The PR body's Plan step 1 still says the open-source report is "being folded in". It is already in, as survey §3.4.

Reviewer: Changes 18f632f0470fa87c41d88641adef48cfccff1774

---

# Round 2: diff only, 18f632f0470fa87c41d88641adef48cfccff1774..9f3d53069b1f6d1759778f3c2acd5ec52147e126

0 Important, 1 Nit, 0 Pre-existing

Read only `git diff 18f632f047..9f3d53069b`, 4 files: the survey, `run.sh`, the PR body, and this review file, which the builder added unchanged. Nothing outside that diff is raised (REVIEW.md §6).

## Round-1 findings
* **Finding 1 (Important): fixed (root cause).** The start date is now 15 Dec everywhere: survey line 11, option A's row and §5.3. The verdict now reads "two or three lanes in parallel from 15 Dec, three recommended", which matches census §5. I checked the two-lane arithmetic in §5.3:
  * One lane: 1.5 + 2 + 2.5 + 3 + 9 + 1.5 + 2 = 21.5.
  * The other: 13 + 10 = 23.
  * 23 × 1.4 is about 32 working days, which ends about 1 Feb counting from 15 Dec. That is "the end of January or early February".

  The new later-start line is also right: from 4 Jan, three lanes take 25 working days and end about 5-8 Feb ("early February"), and two lanes take 32 and end about mid-February. The reason for recommending three lanes is stated: the margin for the Adobe checks.
* **Finding 2 (Nit): fixed.** The §5.1 row 4 pdf.js cell now reads "partly (T)". It names the 10 dynamic flowed editions, says the 5 static ones show plain form fields, and says parity with Adobe was not checked. This matches §4.1.
* **Finding 3 (Nit): fixed.** `run.sh` now resolves the work dir, refuses one inside the repository, writes its own `package.json` and installs with `--prefix "$W"`. I re-ran the head's `run.sh` from a scratch worktree of `9f3d53069b`:
  * With a fresh `/tmp` work dir, install, probe, roundtrip and savecheck each printed exit 0 (DocMDP and UR3 verified, `incremental:true`, 3 of 3 values back). The probe wrote 22 lines, and `node_modules` and `package.json` landed in the work dir.
  * With a work dir inside the worktree, it printed "work dir must be outside the repository" and exited 2.
  * `git status` was clean afterwards.
* **Questions from round 1, also answered in the diff.** The two npm scopes that are handles are gone (survey lines 47, 141 and 142). The PR body's plan step 1 is updated. "Host not resolvable" now reads "refused by the network proxy or did not resolve", which matches what I saw.

## New findings (in the diff only)
4. **Nit: the refusal comes after the folder is created** (bug class: check after side effect). `run.sh:6` runs `mkdir -p "$W/out"` before the repository check on line 9. A refused run therefore leaves an empty `out/` folder inside the repository; I saw it at `<worktree>/tmpwork/out`. Git ignores empty folders and nothing else is written, so it is harmless. **Fix:** run the `case` check before `mkdir`, for example by resolving the path with `realpath -m "$W"` first.

**Correction to round 1 (the reviewer's own error, not the builder's):** the round-1 count line says "1 Important, 3 Nit". Round 1 had only 2 Nits (findings 2 and 3); the npm handles and the PR body's plan step were Questions. The PR body's new "## Review" line repeats that count ("3 Nits (… two npm scopes that are handles)"). This is not a finding against the PR. If the builder touches the PR body again: "1 Important, 2 Nits (the pdf.js flow cell; run.sh), 2 Questions (npm handles; plan step 1)".

No open Important.

Reviewer: Approve 9f3d53069b1f6d1759778f3c2acd5ec52147e126
