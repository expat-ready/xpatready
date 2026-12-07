Title: runtime: IR-10 — one status per form under Prepare application (evidence in a drawer); the Sample starter retainer marks all 26 Code items, shown as 26 ticked lines

**IR-10 (Lead 44's brief, `design/second-track-IR-rows-2026-12-07.md` "IR-10"; second track, investor-ready audit 7 Dec §5 row 10, draft PR https://github.com/expat-ready/xpatready/pull/5503).** No migration. No shared contract file changed (`contracts/` untouched); one additive API field: `draftChecklist` items carry `text` (the Code's own words), parsed by the retainer page's own contract. Runtime and screens parts in one PR: together about 250 changed lines, so not split.

## Explainer
What changed: two screens an investor walks now say less and show more.
* **Prepare application (case page), each form row:** up to five chips side by side ("Checked copy, not for filing" · "Facts confirmed" · "Validate before filing" · the read-back pill · "n mandatory form fields left empty") are now **one status per form**, its parts joined by " · " (for example "Facts confirmed · Validated copy read back"), computed by the new pure `web/src/runtime/form-status.ts`. The words are the ones the row said before (QA-229: "Ready to file" stays the filing's word, never a form's; QA-318: never "Facts confirmed" over a fact still open). Behind it, an **Evidence** drawer (closed) says each part in words: what a copy is for (fill trial or Online), the facts, the mandatory fields left empty, the validated read-back (values equal, barcodes read), the latest copy. The "Not yet: … no fill trial is recorded …" note moves into that drawer; the "Not yet: n facts …" note stays beside the disabled lock buttons (it says what to do). The read-back's not-validated words and its button stay on the row (BK-19).
* **Retainer page, Regulator's Code:** the Sample starter template (`samples/fo5-starter-retainer.txt`) gains 26 clause lines, one per Code s. 24(3) item (a)-(z), each carrying its item's clause marker and Sample wording with bracketed lines for the firm to replace (Unconfirmed: no counsel). A template uploaded from the starter now reads **26 of 26 items marked**. The retainer page lists all 26 items as lines, each the Code's own words with a tick (marked) or an empty circle (not marked), without opening anything; "Unconfirmed: no counsel" and the Code's source and date move into a **Details** fold-out. "Shown to help you check; it never stops a send." stays visible.

Why: the audit's top-10 fix 10 (screens 6 and 10): "1 of 26 items marked" made the moat look weak, and five chips per form read as noise.
What could break: a browser test pinning a chip's place or the counsel note's visibility. Updated: `check_fo5s_retainer_screens_browser.ts` (the note is now read in Details; adds the 26 ticked lines). Read and kept passing by design (same words, same `data-validated` values): `check_runtime_r1c.cjs`, `check_bk19_validate_browser.ts`, `check_c3_jc3_browser.ts`, `check_qa391_kept_forms_browser.cjs`, `j_53.ts` (its "n of 26" regex and "marked" texts hold).

## Plan
1. `formStatus` (pure) + the row's one status and Evidence drawer (done). 2. The starter's 26 marked clause lines; `text` on the draft's items; the page's 26 lines and Details (done). 3. Tests: `check_ir10_form_status.ts` (new), IR-10 checks in `check_fo5b_retainer_checklist.ts`, `check_fo5s_retainer_screens_browser.ts`, `check_runtime_r1c.cjs` (done). 4. Suites of the touched files, walk at 1440 px, fresh reviewer on the exact head, staged Approve line.

## Done when; stop after 3 tries on any failing step
* Browser, forms screen: `tests/runtime/check_runtime_r1c.cjs` step "IR-10 pass: each of the n forms under Prepare application shows one status, and its Evidence drawer opens".
* Browser, retainer screen: `tests/check_fo5s_retainer_screens_browser.ts` step "R1.53 FO-5b/FO-5s BR-17 pass: … (IR-10) one line per item in the Code's words, ticked when marked, Unconfirmed: no counsel in Details" (26 lines, one tick per marked item, line (z) visible).
* `tests/check_ir10_form_status.ts` (9 checks, pass and fail per rule) and the IR-10 checks in `tests/check_fo5b_retainer_checklist.ts` (the Sample starter marks 26 of 26; the draft's items carry the Code's words).

Mutation: the "facts still open" rule removed from `formStatus` (`if (facts)` disabled) -> `tests/check_ir10_form_status.ts` fails (2 checks; 7 passed, 2 failed). The starter's (k) clause line removed -> `tests/check_fo5b_retainer_checklist.ts` fails ("26 of 26 items marked": marked 25; 30 passed, 1 failed).

## Checks and results
* `run-suites.sh --changed origin/main..HEAD` selects every suite (a shared file is touched: `samples/`, the web runtime), so per `/next` §4 the suites of the touched files ran by their usage lines, here:
  * `run-suites.sh --only "check_ir10_form_status.ts check_fo5b_retainer_checklist.ts check_fo5_retainers.ts"` at d754959: exit 0 (9/9, 31/31, 248/248).
  * `run-suites.sh --only "check_fo5s_retainer_screens_browser.ts"` at d754959: exit 0 (66/66). Its first run at 9d76b21 failed 3 QA-780 checks (the starter printed `{conflict.disclosure}`, which QA-780's refusal path needs absent: clause (o) now carries its marker only, fixed in 3f85df9) and then 1 at 375 px (the 26 lines kept their full width: now a 2-line clamp that wraps, fixed in d754959).
  * `check_runtime_r1c.cjs` by its usage line (isolated copy `runtime_ir10` on 4471, `setup_visitor_visa.ts`, then the suite) at d754959: exit 0, 142/142, including "IR-10 pass: each of the 12 forms under Prepare application shows one status, and its Evidence drawer opens". Its run at 3f85df9 failed 2 (the drawer's sentence named "Ready to file", which `gone()` finds attached: reworded, QA-229) and the page-time budget once under load (1031 ms, load 2.3; passed on the re-run).
  * `run-suites.sh --only "check_bk19_validate_browser.ts check_qa391_kept_forms_browser.cjs"` at 9d76b21: exit 0 for both (15/15; all passed); later commits change only the drawer's words, the starter's (o) line and the retainer lines' wrap.
  * Not run here: `check_c3_jc3_browser.ts` (its usage line needs Demo › Reset and Load the configured checkpoint by hand) and `j_53.ts` (its "n of 26" regex and "marked" item texts are kept by design); CI's PR check runs them.
* `graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0) · `count-any.mjs --against origin/main`: 413 explicit `any`, the same as the base · `tsc --noEmit` (web): exit 0 · `pr-body-check.py`: exit 0.
* Walk at 1440 px (the suites' own screenshots, kept on this copy): the retainer page reads "26 of 26 items marked" with 26 ticked lines and "Details" folded (`screens/FO-5s/screenshots/draft-blocked-1440.png`); Prepare application shows one status per form, "Evidence" folded beneath (`screens/R1-thin-slice/screenshots/r1c/15-forms-generated-1440.png`). No hand walk yet: qa's own walk is the gate for the second track.

Duplicate check: searched BACKLOG.md (IR-10 row only, line 1322), history/BACKLOG-done-*.md (FO-5b built the checklist itself, "n of 26"; no row for one status per form or a 26-marked starter), qa/BUGS.md (none), open PRs (GitHub search "IR-10", "status per form", "retainer checklist", "26 items": only https://github.com/expat-ready/xpatready/pull/5772, IR-3, which names IR-10 in passing), branches (none named ir10), main's code (`formStatus` and a 26-marked starter do not exist; `code-checklist.ts`, `forms.tsx` read); none.
Docs read: none (no new library API; lucide-react `Check` and `Circle` icons as already used in the app).
Card: `web/src/runtime/MODULE.rows/IR-10.md` and `api/src/front-office/MODULE.rows/IR-10.md`. (`module-cards.py tree` fails on main already: `MODULE.cases.md` 41 lines and `MODULE.rows/IR-6.md` naming `styles/index.css`; neither is touched here.)

On the demo: a case → Prepare application: each form says one status; open "Evidence" under it. Front office → Settings › Retainer templates → Download a starter template, upload it → Prepare retainer from a prospect: the Regulator's Code box reads "26 of 26 items marked" with 26 ticked lines; Details holds "Unconfirmed: no counsel".
Cost: US$0 (live AI off, no paid call, no priced button). Context share: about 45%.

## Questions for the tech lead
1. **Branch:** this session's harness names `claude/affectionate-cerf-vcfptd` as its branch; per `/next` §3 and the brief ("one fresh branch from origin/main") this row is on `claude/runtime-ir10`. Recommended: keep it.
2. **"How each form is filed" vs Prepare application:** the brief says "How each form is filed shows one status per form"; the audit's screenshot and words (screen 10 point 2: the chips "Checked copy, not for filing · Facts confirmed · Generated · Validated copy uploaded back · Filed") are the Prepare application form rows, so that is where the one status went. "How each form is filed" (channels) already shows one channel per form and is unchanged. The per-copy line (Generated, Download, the lock buttons) stays: it is the copy's record and its actions. Recommended: accept; a later row if qa's walk still finds the copy line noisy.
3. **Starter wording:** the 26 clause lines are Sample, with bracketed lines for the firm; none states a legal requirement as met (Unconfirmed: no counsel at the top and in the section heading). Recommended: accept.

Review: a fresh reviewer (Opus) on the exact head of this branch after these records are pushed; its verdict line is staged by the lane in its answer to the Lead, not committed (Lead 56, 8 Dec).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowK2mF23QUGo5dDgDM
