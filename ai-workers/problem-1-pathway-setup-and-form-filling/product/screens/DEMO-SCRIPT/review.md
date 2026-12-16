# Review: DEMO-SCRIPT (CR-837, the 3-minute demo script), round 1

**1 Important, 3 Nit, 0 Pre-existing**

Branch `claude/beautiful-noether-2gtdb3`, head fc9b09ab07287bdd07650721c92d9936cfb7cd75, base origin/main 145bf8b43a.
Records and tooling only (4 files, no app code). Read under the root `REVIEW.md` (severity, rounds), AGENTS.md rules 4 and 5,
P-989 and P-990 D2. Not a screen, so the screen-review skill's D1–D20 scores, BIC table and graph step do not apply.
**Journey test: not applicable (no score).** The PR changes no screen and no app code, so there is nothing to walk. The
journey for this script is qa's DEMO-REHEARSAL tonight.

## What I ran (from `product/`)
* `python3 -I product/tools/demo-script-check.py`: **exit 0**, "12 scenes, 0 failing, capabilities read on origin/main"
  (origin/main = 145bf8b43a after fetch).
* `bash product/tools/test-demo-script-check.sh`: **exit 0**, "6 passed, 0 failed".
* My own extra mutations: scene 6 plus C6.6 (Partial), C7.4 (Not built) or C2.10 (Partial, Parked) → each exit 1, naming
  scene 6. "R1.72, Concept" → exit 1 ("Concept is not a capability row"). With scene 12 removed (no concept scene) → exit 0.

## Checks asked for
* **Status parsing, R1 rows and C rows.** `read_caps` (demo-script-check.py:36-43) takes the first status word in
  cells 2-5. R1 rows: cell 3 is Status (cell 2 Module). C rows have one more column: cell 3 is the milestone (M2, T,
  Parked…) and cell 4 is Status. I parsed all 222 rows on origin/main both ways (R1 → cell 3, C → cell 4): 0 mismatches and 0
  duplicate ids (208 Works, 4 Partial, 10 Not built). An odd cell such as `**Works**` reads as "unknown" and fails.
  Unknown values therefore fail the check rather than pass.
* **Can a non-Works capability pass?** No. Any id whose status is not exactly `Works`, any non-id text, or an empty
  "Backed by" fails (lines 98-102). Only a cell that is exactly `Concept` skips the check, and that scene must carry the
  label (lines 90-95).
* **URLs are real routes.** `/`, `/cases/*`, `/link` (App.tsx:51); `/pricing`, `/trust`, `/sign-up`
  (modules/platform/routes.tsx:57,59,67); `/home` (routes.tsx:46); `/front-office/pipeline`, `/prospects/:id`,
  `/retainers/:id` (front-office/routes.tsx:34,36,37); `/sign/:token` (front-office/routes.tsx:55); `/money/pay/:token`
  (+`/done`) (client-money/routes.tsx:29-30); `/platform/trust` (account-sections.ts:32); `#forms`, `#review`
  (runtime/cases.tsx:506-507). On-screen words the script names all exist in web/src: "Get your firm ready", "No conflict",
  "Confirm & use", "Ready to file", "Why we ask", "Verify now", "Wall holds", "Start free trial". Recording mode hides
  Stand-in chips (components/stand-in.tsx:8), so filming Review does not break "Do not film".
* **Scene claims and their rows.** Each row's description on origin/main fits its scene (R1.53 retainer with 26 items, R1.61
  sign and pay by link, R1.58 trust or operating, R1.72 case with pinned release, C6.2 one group at a time, C7.1 and C7.2 read-back
  and barcodes, C6.12 fees with basis, C6.5 Confirm & use, C7.10 and C8.3 readiness and representative review, R1.97 and R1.3 audit
  chain and walls). Two exceptions are Important 1 and Nit 1. The script drops the audit's "CAD 470" and "IRCC's own validation":
  good (rule 4). No personal names (rule 5). P-990 D2 holds: scene 12 is the only concept scene and it is labelled, and
  scene 9 shows the assists as replayed runs with a person deciding.

## Findings
1. **Important. Legal claims with no source in the voice-over** (AGENTS.md rule 4: "Legal points are marked
   'Unconfirmed: no counsel'"). Bug class: uncited regulatory claim.
   * `design/demo-script-2026-12.md:27` (scene 3) says the conflict and identity checks are recorded "as the regulator
     expects". The app's own source note says the opposite: `web/src/modules/front-office/compliance/conflict/conflict-panel.tsx:7`
     reads "Code SOR/2022-128 s. 5, 15, 16 (our product rule; the Code names no check step). Unconfirmed: no counsel."
     The video would state a rule that the codebase says the regulator does not set.
   * Line 28 (scene 4, "the regulator's 26 items") and line 25 (scene 1, "One typo, a refusal") are also legal or
     immigration claims, and the page gives no source or marker for them. The code does cite the 26 items: Code s. 24(3),
     marked Unconfirmed (front-office/retainers/templates-page.tsx:5).
   * Fix: in scene 3, change the words to something the app supports, e.g. "the conflict check and the identity check are
     recorded before anyone is taken on". Add one line under "Rule for every scene": the 26 items are Code s. 24(3)
     (SOR/2022-128), and the legal points are "Unconfirmed: no counsel". Soften or source "One typo, a refusal". The
     wording came from the audit (§4), but this PR is the one that ships it to camera.
2. **Nit. Scene 9 names a row the scene does not show** (line 33). C3.2 (Library: the reviewer accepts, edits or rejects
   each field-mapping proposal) is a set-up screen in the Pathway Configurator, not on `/cases/:id`. Nothing in "What the
   viewer sees" films it. Bug class: backing row not on screen. Fix: drop C3.2 from scene 9, or add the Library review
   screen to the scene.
3. **Nit. Scene 9 quotes on-screen text that the app does not show** (line 33: the line "recorded run, replayed"). The app
   shows a "Replayed" pill (runtime/findings.tsx:101) and "A saved AI read, replayed: US$0" (runtime/documents-drawer.tsx:38).
   Bug class: quoted UI text drift. Fix: quote the real words, so DEMO-REHEARSAL looks for the right thing.
4. **Nit. "Exactly one" concept scene is really "at most one".** demo-script-check.py:7 and the PR body (line 8) say exactly
   one, but line 116 fails only when there are more than one. A script with no concept scene exits 0 (I checked). Bug
   class: doc and code mismatch. Fix: add `or not concepts` to the failure, plus a self-test case. Or change the words to
   "at most one".

## Questions (left-out work, P-582)
* The check is not in ci (the PR says so: a ci.yml change is the founder's merge). A later edit to the script, or a row
  that drops to Partial, will not be caught until someone runs it by hand. An X-row to add it to ci (or to the
  DEMO-REHEARSAL steps) is the Lead's call.
* Journey paths are checked on the working tree. Capabilities are checked on `--ref`. The two agree here because the
  branch changes nothing under `prototype/studio/`.

Reviewer: Changes fc9b09ab07287bdd07650721c92d9936cfb7cd75
