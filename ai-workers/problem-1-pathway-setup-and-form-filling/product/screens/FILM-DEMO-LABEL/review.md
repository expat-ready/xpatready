# FILM-DEMO-LABEL review (QA-1392 film demo label, P-1019 recording mode hides prototype words): round 1, fresh reviewer

Commit reviewed: `09afb018be52571a410490713578fb197a047368` (branch `claude/film-demo-label-alone`, one commit on origin/main `d1cc7e6b8e`).
Reviewer: a fresh context that did not build it. Not a risky PR (REVIEW.md §5): no money, permissions, schema, CI or merge rules.

**0 Important, 2 Nit, 1 Pre-existing.** Verdict: Ship (Approve).

## What was checked
* **Faithful port, nothing of UI-9 (case tabs).** The `cases.tsx` and `release-update.tsx` +/- lines are byte-identical to
  `3e8a33ad81`'s (diffed). The test equals `d6ebb4f605`'s version (with its `bioText !== ""` fix) except step (4)'s two lines
  (`/cases/:id/people` -> `/cases/:id`). The MODULE.rows card equals `d6ebb4f605`'s. No `caseTabPath`, no tab route, no other file.
* **The rule, in the app** (isolated copy on runtime port 4438, configured sample, case officer; `?recording=on|off`; widths
  1440, 1024, 1024 at 200 % zoom, 390). Recording on: Details shows `Release 1` with no "Demo release"; the notice reads
  "Release 7 of Visitor visa is out (released 19 Dec)…"; the panel reads "Release 1 → Release 7 of Visitor visa. Nothing
  changes until you move."; Add a child's Name hint is only the biometrics line. Recording off: all three say "Demo release"
  / "(a Demo release)", and the hint is "Sample names only in the prototype." followed by the same biometrics line. Same at every width.
* **Hooks rules.** `useRecording()` is unconditional in all three components: `ReleaseNotice` calls it at release-update.tsx:67,
  before the early returns at :69–70; `ReleasePanel` at :138 (top of body); `AddPersonDialog` at cases.tsx:708 (no early return);
  `ReleasePill` already had it (cases.tsx:685).
* **Accessibility of the hint.** Recording on with no biometrics line, `hint` is `undefined`, so `Field` (components/ui/controls.tsx:83–85)
  renders no note `<p>` and sets no `aria-describedby`: no empty hint element. With it, the Name input's `aria-describedby` points to a
  note holding only the biometrics words (read in the walk). The label is still `<label htmlFor>`; `getByLabel("Name")` finds it; focus
  opens on it. axe WCAG 2.2 A/AA on both dialogs: 0 violations, both modes, all widths. Focus goes back to "What changes for this case" on Escape.
* **Copy lint.** Linted the two files with the lint's own `lintFile`: on origin/main each has exactly one `sample` finding
  (cases.tsx:712 "Sample names only in the prototype"; release-update.tsx:73 the Demo release pill's title, "Sample content released…",
  now exempt because `ReleaseNotice` reads `recording`); at 09afb018be, none. No other web file changes, so no other count can move.
* **No personal names** in the diff (roles and `user-A`/`user-O` ids only). Builder's suites not run (the builder runs them).

## Test steps: does each prove what its words say (both sides)?
| Step | Recording on | Recording off |
|---|---|---|
| (1) release pill | `[data-case-demo-release]` count 0 (Nit 1) | count 1 and its text says Demo release |
| (1) name and link | `Release n` and `/c/<id>` href | same |
| (2) notice | "is out" present and no "Demo release" | "is out Demo release" |
| (3) panel | "Release 1 → Release n of" and no "Demo release" | "(a Demo release)" after the arrow line |
| (4) hint | no "Sample names only" | "Sample names only in the prototype" |
| (4) biometrics | read, then compared | non-empty and equal to the recording-on text |
| sideways scroll | asserted | asserted |
1440 and 390 for every row: yes (outer loop). Step (4) on the one case page holds on main: the walk found the Add buttons on
`/cases/:id` (People and filings, `filing-changes.tsx:75`); the first enabled one is "Add child (travelling)", which has the biometrics line.

## Findings
1. **Nit, test proves less than its words**, tests/check_film_demo_label_browser.ts:54. Recording-on step (1) proves only that no element
   with `data-case-demo-release` exists; a "Demo release" pill drawn without that attribute would still pass. Fix: also assert
   `!/Demo release/.test(await pill.locator("xpath=ancestor::p[1]").innerText())`.
2. **Nit, branch untested**, cases.tsx:714. The recording-on branch with no biometrics line (`hint` undefined: a sponsor, or no step items)
   is right by reading but never runs in the check (the first addable role is a child). Fix, if wanted: one more assert on a role with no
   step, that the Name input has no `aria-describedby`.
3. **Pre-existing, sample label on film**, cases.tsx:588 (and the header line above Details). The configured sample's own reference
   "SAMPLE-VV-FAMILY-1" shows while recording (screenshot 1440 recording on). Sample data, not this diff; for a later FILM row.

## D1–D20 (only what this change touches)
D1 met (the rule as written, both ways) · D2, D3, D4, D6, D7 N/A (no data or rules change) · D5 met (recording kept in storage; address
loses the word at once) · D8 met (release name and its link remain) · D9 met · D10 met (no prototype words while filming) · D11 N/A ·
D12 met (screenshots: no gap where the pill was) · D13 met (axe 0, keyboard, 390/1024/200 %/1440 no sideways scroll) · D14 met ·
D15 not measured (no LCP budget run) · D16 met (check fails either way if a side is removed) · D17, D20 simulated only · D18 met (release
still named and linked) · D19 N/A.

## BIC-01–BIC-20 (EXPERIENCE.md §6)
BIC-14 Help in place: met (the release Tip stays; the pill's title goes with the pill). BIC-18 States: met (the notice's loading skeleton is unchanged).
BIC-19 Layout: met (no new panel, one primary button in the dialog). BIC-20 Accessible: met (keyboard open and close, focus return, 200 %
zoom, axe 0). BIC-01–13 and 15–17: N/A (this change shows or hides words; it adds no question, document, action or signing step).

## Journey score: 9 / 10 (pass), see `journey-test-reviewer-2026-12-19.md`

## Could not check
A real screen reader; LCP/CLS under JOURNEY_STRICT; the graph tool (no screen concept for this row: it is a QA fix).

Questions (left-out work): Pre-existing 3 needs a row if films must not show "SAMPLE" in the sample's own references.

**Verdict: Approve**
Reviewer: Approve 09afb018be52571a410490713578fb197a047368
