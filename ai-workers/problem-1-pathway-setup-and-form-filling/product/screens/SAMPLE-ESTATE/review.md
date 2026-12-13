# Review: SAMPLE-ESTATE (R1.80), round 1

* **Commit reviewed:** `f9ee766021f41552c5ed57a5da538f29ad45402c` on `claude/nifty-allen-gj5tey` (parent `529f51a041`, origin/main)
* **Diff:** docs only. `product/design/sample-estate-2026-12.md` (175 lines) and `product/qa/reviews/claude-nifty-allen-gj5tey.pr-body.md` (41 lines). No product code changed (`git diff --name-only 529f51a041..HEAD` lists only those two files).
* **Acceptance:** the BACKLOG row SAMPLE-ESTATE on `origin/lead/2026-12-12`.
* **Journey test:** not applicable. This is a design page with no screen, so no journey score is given.

**3 Important, 3 Nit, 0 Pre-existing**

## What holds

* **Five parts:** all present (§1 to §5). The PR body's greps give 5 parts, 5 SE rows, 5 "Stop after 3 tries" and 3 questions.
* **Build rows:** each of SE-1 to SE-5 has a Duplicate check, a touch list, a testable Done when with "Stop after 3 tries", and a size. `brief-check.sh` passes each row's text. SE-4 is L with "concept first", and SE-5 is L split into 5a to 5c, which matches the BACKLOG rule "L = split".
* **Founder questions:** 3, each with a recommendation.
* **Names (rule 5):** no real person's name. People are named by actor id and role.
* **Fees (rule 4):** checked against `studio/samples/fee-table.json:8-24` at 529f51a041. Visitor visa CAD 100 per person, family maximum CAD 500 from 5 people, IRCC fee list, read 2026-11-02. All correct.
* **IMM 5484 (rule 4):** checked against `prototype/expected/source-text/imm5484e.xfa-template.txt:2`. Found word for word: the title "Document checklist for a Temporary Resident Visa", edition 12-2013, and all five quotes. "IELTS" and "police" do not appear in the file. The SHA-256 `e48deef4…` given in `document-supplies.json:2` matches the template's header line.
* **Citations spot-checked** with `git show 529f51a041:<path>` and awk/sed. These are correct:
  * lines 1-5, 6, 7 (both migrations), 8, 9 (`sample-staff.ts:13-15`, `:25`), 10 (`core.ts:45-62`), 11 (`demo-golden.sh:1-8`, `:18-23`, `:36-39`), 12 (`demo.ts:116-134`), 13 (`demo.ts:460-496`), 14 and 15 (checkpoint 120, 125, 200 headers; finished-story.json `paper_line`, `thin_case`, `SAMPLE-VV-THIN-1`, `SAMPLE-RECEIPT-1`; sample-cases.json `vv.single`, `SAMPLE-VV-FAMILY-1`), 16, 17 (`finished-story.ts:95-104`: blank page, words in a comment), 18, 19, 20 (`demo.ts:47-51`, `:472-473`, `:577`, `:635`, `:650`), 21, 22, 23, 24, 25 (all 8 tests exist), 26 (`service-checks.ts:75`), 30 (`deploy-smoke.sh:30`, `:246`, `:258-264`), 31;
  * `package.json:76` (`pdfjs-dist` 6.5.438);
  * `walk-personas.json` is absent, as claimed;
  * `check_staging_wall_owner.ts` and `check_staging_wall_user_job.ts` exist.

## Findings

### 1. Important: two inventory citations do not say what the page claims (wrong citation)

* **Line 27**, `sample-estate-2026-12.md:50`: the page cites `studio/api/src/core.ts:25`, `:30` (`isDemoWorkspace`) for "`/api/demo/*` answers 404 off local". Those lines check the **workspace key** (`WORKSPACE_KEY === "demo"`), not the environment. The 404 off local comes from DEMO-OFF: `studio/api/src/demo-off.ts:20` ("off local, /api/demo and /api/demo/* end here with a bare 404"), mounted at `studio/api/src/main.ts:247`.
* **Line 29**, `:52`: `studio/deploy/RUNBOOK-deploy.md:44` describes the smoke staff user but does not say it was made with the first-Owner invitation. The line that does is `RUNBOOK-deploy.md:50` ("made the way the smoke user was: `tools/first-owner.ts` …").
* **Fix:** line 27 cites `demo-off.ts:20` and `main.ts:247` (keep `core.ts:30` only if the page also wants to note the demo-workspace check). Line 29 cites `RUNBOOK-deploy.md:44`, `:50`.

### 2. Important: inventory line 28 misreads #6625, and SE-2's carrier depends on it (unsupported staging claim)

* **The claim** (`sample-estate-2026-12.md:51`): "a one-off run of `seed-sample-firms.ts` added `sample-firm` and `sample-solo`".
* **What #6625 says:** its "Caveat for the dry run" is conditional: "A one-off run of `seed-sample-firms.ts`, or the demo reset, adds only `sample-firm` and `sample-solo`. So `sample-demo` may not be on staging." It does not report that such a run happened on staging. Nothing on main or in #6625 records how the Sample firms got onto staging.
* **What is on record about staging:**
  * #6625's first paragraph: the `staging-wall-user` dry run 48969884616 was refused with "no free seat" on `sample-solo`, whose one seat "the seed's one staff member holds".
  * #6625's table: `sample-firm` is "the smoke user's firm".
* **Why it matters:** SE-2's Carrier (`:129`) reads "staging gets the row through the one-off seed run that added the firms (line 28)". That carrier is not on record, so SE-2 has no known way to reach staging.
* **Fix:**
  * Line 28 states what is sourced: the firms and the seed's staff rows are there, per run 48969884616 as quoted in #6625. It marks how they got there as "not known".
  * SE-2's carrier names a path that exists or is planned, for example SE-5's L-PIPE11 tool, or a named one-off run left to the Lead.
  * Question 2's "very likely takes a fourth" (`:172`) cites #6625's table ("the smoke user's firm"; seed staff 3/0) in place of "very likely".

### 3. Important: SE-1's Done when cannot pass as written (acceptance contradicts itself)

* **The conflict:** SE-1 (`sample-estate-2026-12.md:122`) requires two things:
  * the watermark "SAMPLE — NOT A REAL DOCUMENT" and "Sample field lines" on page 1;
  * "No file text matches a residue pattern".
* **Why both cannot pass:** `studio/samples/demo-residue-names.json:6` holds `\bSample\b`, and `:2` says matching ignores case. Every specimen the row asks for therefore matches a residue pattern, so the check fails on correct output (or gets weakened to pass).
* **Fix:** scope the residue check to the person-name fields on each specimen (the name lines SE-1 writes), or exclude the watermark and title strings by name. Keep the 9-digit passport-number check as it is.

### 4. Nit: §3 wording suggests `specimen()` already draws content (misleading wording)

* **Where:** `:101` says the target "is built the way `specimen()` already builds its PDF (`finished-story.ts:97-104`): a content stream with a standard PDF font".
* **What the code does:** `specimen()` today writes no content stream and no font. It writes a blank page, which is what line 17 says.
* **Fix:** reword to "the same hand-written PDF objects as `specimen()`, plus a page content stream using a standard PDF font".

### 5. Nit: the IMM 5484 citation has no form page number (incomplete citation, AGENTS rule 4: page, quote and date)

* **Where:** `:103` gives the form, edition, quote, read date and the committed copy's line, but not the page of IMM 5484 where each quote sits.
* **Why only a Nit:** the page adds no new value, and the quotes are exact.
* **Fix:** add the page number from `official-sources/ircc/checklists/imm5484e.pdf`.

### 6. Nit: open range `:27-` and "probably" (imprecise citation)

* **Where:** `:64` cites `fee-table.json:27-` (open-ended), and `:55` (line 32) says `sample-demo` is "probably absent".
* **Fix:** use a closed range, `:26-47` or the biometrics line's real end. For line 32, quote #6625's own words ("may not be on staging"), or write "not known".

## Questions (left-out work, REVIEW.md §1)

* SE-2's touch list changes `check_staging_wall_owner.ts`'s `sample-firm` seat count. On main that test runs on `sample-solo`; #6625 (open) moves it to `sample-demo` and adds the seat check. SE-2 depends on #6625 merging first. Worth one line under SE-2's "Waits on".
* **Possible precision gap, not raised as a finding:** "Official letter of employment" and "Original letter from their employer" do appear in IMM 5484, under its SUPER VISA section. The page's claim ("the checklist's TRV section does not name it") holds for the visitor items, and labelling the employment letter Sample stays correct. A precise version would say "named only under Super Visa".

## Verdict

**Verdict: Changes.** Findings 1 to 3 are open Important findings with clear fixes. This is not a risky PR (no money, permissions, schema or CI change).

Reviewer: Changes f9ee766021f41552c5ed57a5da538f29ad45402c

---

# Round 2: diff only (REVIEW.md §6; P-277)

* **Head reviewed:** `db792a5b849bf542d7d329e737ae71d2811e338a` (branch `claude/nifty-allen-gj5tey`, rebased on main after #6644 merged at f9ee766021)
* **What was read:** only `git diff f9ee766021 db792a5b84 -- design/sample-estate-2026-12.md qa/reviews/claude-nifty-allen-gj5tey.pr-body.md`.
* **The PR's own files:** against its merge base the PR changes only the page, the PR body and this report. The other files in the f9ee766021..db792a5b84 range come from main, not from this PR.
* **Where the new citations were checked:** on current origin/main `ed4c7e6e1a`. The cited lines there are unchanged from 529f51a041.

**0 Important, 0 Nit, 0 Pre-existing** (new in this round)

| Round-1 finding | Status | Evidence |
|---|---|---|
| 1. Important: wrong citations, lines 27 and 29 | **Closed** | Line 27 now cites `studio/api/src/demo-off.ts:20` ("off local, /api/demo and /api/demo/* end here with a bare 404") and `studio/api/src/main.ts:247` (`demoOff(app)` mounted, DEMO-OFF). Line 29 cites `RUNBOOK-deploy.md:44` (the smoke staff user) and `:50` ("made the way the smoke user was: `tools/first-owner.ts`"). All verified on origin/main. |
| 2. Important: line 28 misread #6625; SE-2 had no carrier | **Closed** | See the notes below this table. |
| 3. Important: SE-1's Done when could not pass | **Closed** | The residue check is now limited to the person-name fields (the holder, account or addressee line). The page explains why: the watermark and the word Sample fall outside them, because `demo-residue-names.json` refuses `\bSample\b` ignoring case. The check can now pass on correct output and still fails on the blank-page mutation. |
| 4. Nit: `specimen()` wording | Closed | §3 now says "`specimen()` writes a blank page today" and that SE-1 adds the content stream. |
| 5. Nit: IMM 5484 page number | Closed (with reason) | The page now says the extract carries no printed page number because the form's page field is computed at run time. That is true: line 2 of the template holds `this.rawValue = xfa.layout.page(this)`. The citation stays form, edition 12-2013, quote, SHA-256 and date. Accepted. |
| 6. Nit: `:27-` range and "probably" | Closed | `fee-table.json:27-57` is exactly the biometrics entry (`{` at :26, `"key": "biometrics"` at :27, closing `},` at :57, next key `spouse_sponsorship` at :59). Line 32 now quotes #6625: "So `sample-demo` may not be on staging." |

**Notes on finding 2:**
* **Line 28 now cites two things in #6625's body,** both quoted correctly (read through the REST API):
  * dry run 48969884616, refused on `sample-solo` with "the firm's plan has no free seat";
  * the table, which names `sample-firm` "the smoke user's firm".
* **It marks the route onto staging "not known".** It also says #6625's sentence about a seed run is conditional, which is accurate.
* **SE-2's carrier is now STAGING-DEMO-FIRM's staging-only route.** That BACKLOG row on `lead/2026-12-12` says "an idempotent, staging-only route that adds `sample-demo` through `seedDemoFirm` itself …, refuses production", with two route options. SE-2 names a fallback for the second option (SE-5's tool) and waits on #6625.
* **Question 2** now says whether the smoke user is a fourth seat "is not known".
* **The "Staging today" line** adds "(route not known)".

**Other text in the diff, checked:**
* **Super Visa wording:** "the checklist names an employer's letter only in its Super Visa section (for the host's income)" matches the template: "Original letter from their employer stating job title, job description and salary", under SUPER VISA, about the host child or grandchild meeting the LICO minimum.
* **PR body Done when:** its greps give 1, 5 and 1 hits, and none for `very likely\|probably absent`. There are still 5 SE rows, 5 stop rules and 3 founder questions.
* **No product code** in the PR's own change.

Nothing new is raised outside the diff.

## Verdict, round 2

**Verdict: Approve.** All three round-1 Important findings and all three Nits are closed. This is not a risky PR (docs only).

Reviewer: Approve db792a5b849bf542d7d329e737ae71d2811e338a
