# ADOPT-28 one shared step frame: review round 1

PR #6816, branch `claude/elegant-albattani-c46dco`, head `764bef3b9fe82f1f25c6a07bac59e5f785caec51`. Isolated copy :4574
(DB `xr_studio_screens_sf`, PLATFORM_IDENTITY=local), never :4400. Scope: `git diff origin/main...HEAD` (5 files). There is
no `concept.md` for this row; the BACKLOG row ADOPT-28 (BACKLOG.md:1518) is the concept: "no behaviour change", "same look".

**0 Important, 1 Nit, 0 Pre-existing.** The move is equivalent to main for both flows. I checked the code line by line
and the rendered DOM on the running copy.

## Equivalence checked (main vs head)
* **Merge dialog step list** (`merge-dialog.tsx:82` → `step-frame.tsx:20-32`, look "plain"): rendered
  `<ol aria-label="Steps" class="flex flex-wrap gap-3">`, `<li aria-current="step" class="font-semibold text-text">2 · What moves</li>`,
  other `li` without class. This matches main's markup.
* **Heading and live line** (`step-frame.tsx:40-48`): rendered `<h3 tabindex="-1" data-step-heading class="font-medium outline-none">`
  and `<p class="sr-only" aria-live="polite">`, with the same words as main ("Step n of 3: name"; `steps.length` is 3).
  The effect now depends on `[at, moved]` where main used `[step]` and read the ref. `moved` only becomes true together with a
  step change (`go()` always calls `setStep` with a different step), so the extra dependency never fires on its own.
  `moved` also goes back to false only together with `setStep(1)`, inside the pair-reset effect.
  * Risk I checked: the heading now lives in a child that mounts with the Dialog content. On reopen after a Cancel,
    `moved.current` is still true from the last flow. If the heading mounted with `moved=true` it would focus itself and
    pre-empt Radix's autofocus (FocusScope keeps an inside focus). The probe shows this does not happen: the Portal mounts
    one commit after the pair-reset effect has run. On reopen after Cancel at step 3, focus is on the dialog box (the same
    as a first open), the step is 1 and the live line is "".
  * Switching workspace tabs (PF-31, Alt+PageDown/PageUp) remounts the Dialog content at step 2. On return, focus is on
    the strip's tab button, not the heading, so nothing changes there either.
* **Footer** (`step-frame.tsx:59-67`): the DOM order is Cancel, Back (from step 2), then Next or Merge 2 people. Classes
  and the disabled and busy conditions are the same as main (Next `!p || blocked`; Cancel and Back `busy`). Next keeps
  `key="next"`. The finish button sits in `<Fragment key="finish">` where main used `key="merge"`. These are still two
  different element identities, so focus never stays on a button whose meaning changed. The probe output of the footer
  `innerHTML` at steps 1, 2 and 3 is identical to main's button markup.
* **Import step list** (`import-flow.tsx:28`, look "pills"): rendered `ol` "flex flex-wrap gap-2 text-sm". The `li` classes
  for current, done and later steps are byte-identical to main at File, Columns and Preview. The text is "1. File": one
  text node now where main had three, with the same accessible name.
* **Import FocusOnChange** (`import-flow.tsx:33` = `step-frame.tsx:52-56`): the code is identical to main's function.
  Probe: no focus move on the first view or after a reload; focus goes to the `h1[data-step-heading]` after Preview.
* Done-when grep: no `aria-label="Steps"` left in either flow file (0 and 0).

## Tests run (on :4574)
* `check_adopt28_step_frame_browser.ts`: 17/17 on the second run. The first run threw a `TimeoutError` before any line
  (cold first load).
* `check_fo9s_merge_browser.ts`: 25/25, twice.
* `check_pf10s_import_browser.ts`: **not reproduced at 21/21.** Results were 12/13, 10/11, 12/13 and 12/13. The script
  aborts on a 30 s timeout at `[data-declare]` (test line 82; once at `[data-chip="CREATE"]`, line 67). These steps depend
  on the declaration and rows, which this diff does not touch. My own probe of the same declaration flow on this copy
  shows the box (`data-declare` count 1, Marketing → `marketingConsent`). See Questions.

## Findings
1. **Nit: test does not cover the import half.** `tests/check_adopt28_step_frame_browser.ts:1-10` walks only the merge
   dialog. Nothing asserts the import list (`look="pills"`, `aria-current` moving File → Columns → Preview).
   `check_pf10s_import_browser.ts` reads only the heading focus (line 102), and no line checks `aria-current`.
   Fix: in the new check, add one pass and one fail on `/platform/import/new` → Columns: exactly one `li[aria-current=step]`,
   with text "2. Columns".

## D1–D20 (this row: a shared component, no new screen part)
D1 7/7 Done-when lines met (pf10s rerun: see Questions) · D2 N/A, no data path changed; S4 shows Escape merges nothing ·
D3 met: one frame, both flows on it · D4 N/A · D5 reopen, Back and tab switch keep main's behaviour (probe) · D6/D7 N/A ·
D8 step list and "Step n of N" heading unchanged · D9 unchanged · D10 words unchanged · D11 live line unchanged ·
D12/D14 same classes and DOM as main · D13 keyboard path, axe at 375, 1024 and 1440 px: no serious issue (new check S5) ·
D15 no new requests · D16 a pass and a fail per rule for the merge dialog; import list untested (Nit 1) · D17/D20 simulated only ·
D18/D19 N/A.

## BIC-01–BIC-20 (`EXPERIENCE.md` §6)
N/A: this row adds no case-side screen and no screen part. The DOM is the same as main (above), so no BIC check changes.

## Graph (P-86)
`graph.mjs` ran (G1 0, G2 0, G4 0, G5 0). `step-frame.tsx` is a shared component that serves R1.29 (duplicates and merge)
and R1.35 (import). It has no route of its own, and its test is named in `components/MODULE.rows/ADOPT-28.md`.

## Questions (left out, for the Lead)
* The builder reported pf10s 21/21. On :4574 it stops at the declaration step 4 times out of 4, in code this diff does
  not touch. Please say on which copy it ran 21/21, or rerun it on a fresh copy, before merge. I could not run main
  side by side to prove the failure is pre-existing.

## Could not check
A real screen reader (the live line was read from the DOM only), 200 % zoom by hand (S5 covers 375 px instead), and an
unaided walk by an intended user (D17/D20 stay with the founder).

Journey test (reviewer): `journey-test-reviewer-2026-12-13.md`, **9/10, pass**.

**Verdict: Approve** (no open Important; Nit 1 is optional).

Reviewer: Approve 764bef3b9fe82f1f25c6a07bac59e5f785caec51
