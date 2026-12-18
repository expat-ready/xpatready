# CL-C fresh review (REVIEW.md §6): PR #7808, head fcb6d2b5cf0ce6d611307d5cb158c523c13c0c4e

A reviewer with no earlier round on this PR reviewed the whole head (`git diff origin/main...HEAD`; merge base ec1e19bec3, and `components/frame.tsx`, `App.tsx`, `where.ts`, `modules/platform/frame.tsx` and `help/` are the same on origin/main d6d24e54d1). Read: the brief (newest "Refreshed" block, Lead 21 21:04 IST), the PR body, root REVIEW.md and the judgement rules. I did not build this PR.

**1 Important, 2 Nit, 0 Pre-existing (new)**. Earlier round-1 Pre-existing 4 (`help-entries.ts:131` "Set-up" under the group "Content") still stands. I refer to it here and do not raise it again.

## What I ran
* `isolated.sh clc_fr 4492` (never :4400), then `check_cluster_c_shell_frame.ts 4492`: **19/19, exit 0** at 1440 and 390 px, with axe 0 at both widths.
* Fails on main: in a scratch worktree of origin/main with this check copied in, the pure part gave **0/9**. Every row line fails, and a missing module prints "cannot load" and does not crash. The check is honest: QA-1128's lines test the order, the at-most-7 rule, a named list, H1 > H2 > H3, and the mutation (7 + 2, numbered).
* My own keyboard walk of /help (headless, the studio's launch options) at 1024 px, 512 px at 200 % (zoom by scale factor) and 400 px. Ready in about 0.46 s, with no console or page error and no sideways scroll. Tab runs the topic links in list order. Enter on "Recording a submission" gives `#submission`, focus on `submission-h`, and the heading clear of the sticky header.
* `shortName` against the role words `personWords` falls back to (`header-identity.ts:32-33` → `roleLabel`, `staff/contract.ts:31-38`). The output is in finding 1.

## Correctness, PL-9, a11y, outline
* `pageTitle`/`usePageTitle`: for `cases`, wiring step 3 gives the same words as today's effect (`components/frame.tsx:120-124`): both Cases frames pass `title="Cases"` (`runtime/clients.tsx:103`, `runtime/cases.tsx:136`). `staffTab` gives the same words, and `active` maps to `shown && (cases || staffTab)`. Cleanup still returns "ExpatReady".
* `helpGroups`: groups are runs of entries that sit next to each other, so the flat order equals HELP. PL-9 H4 (the topic order and `/help#<id>` focus) is kept: entry ids and `<id>-h` are unchanged, `check_pl9_help.ts:234-238` looks only for those ids, and the check's own `#retainer-check` line passes. An id with no group goes to "More topics", and the at-most-7 line fails if that happens, so a new entry without a group cannot slip in silently. Group slugs (`help-group-*`) cannot clash with entry ids.
* Outline is H1, then group H2, then entry H3, with no skipped level. The nav's group names are `<p>` plus `aria-labelledby`, so no headings repeat. The DOM order matches the visual order of the 1-, 2- and 3-column grid.
* `SkipLink`: the fragment href works without JavaScript. With JavaScript, the click focuses the target and adds `tabindex` if it is missing. `platform-banner.tsx:45` already makes `<main>` focusable, and the two do not conflict.
* Wiring note against main: the anchors are right (`components/frame.tsx:23-26, 120-124, 140, 157, 274-284`; `App.tsx:157,161`; `where.ts:10,49-50,62-63`; `modules/platform/frame.tsx:256,260`; the five other `<main>`s). Except for step 5 (finding 1), the note is accurate. `error-page.tsx` and `maintenance-page.tsx` have no menu to skip, so leaving them out is right.
* QA-1303 naming call: right. P-926 and PRODUCT §4 (line 36) say "Pathway Configurator" is "internal names only, never on screen". P-984 keeps it as the module's name in our records. The PR asks the tech lead (Question 1) and does not settle it silently. I agree.

## Findings
1. **Important**: `web/src/lib/page-title.ts:52` (bug class: wrong heuristic, claim not proved). The helper's doc (`:45-47`) and the PR body (`pr-body.md:6`) say role names "stay whole". The rule treats a name as a role only when a later word starts lower case. But the role words that wiring step 5 (`pr-body.md:38`) feeds it are title case: `personWords` falls back to `roleLabel`, which gives "Case Manager" and "Case Officer" (`staff/contract.ts:33-34`). Run: `shortName("Case Manager")` gives `"Case M."` and `shortName("Case Officer")` gives `"Case O."`. A staff person with no plain display name would read as a person called "Case M." at 390 px, which is the QA-1331 harm the helper exists to prevent. The QA-426 line (`tests/check_cluster_c_shell_frame.ts:53`) tests only `PEOPLE` (lower-case roles), so it cannot catch this. Fix: keep a name whole when it is a role label (for example, check `Object.values(ROLE_WORDS).map(r => r.label)`, or have step 5 shorten only when `personWords` returned the display name). Add a check line asserting "Case Manager" and "Case Officer" stay whole, and make sure it fails before the fix.
2. **Nit**: `web/src/modules/platform/help/help-page.tsx:36` (bug class: one rule, two places). This PR's root cause is "one helper for tab titles", yet /help still sets `document.title = "Help · ExpatReady"` inline, with no cleanup. Fix: `usePageTitle("Help")` gives the same words plus the cleanup.
3. **Nit**: `web/src/components/skip-link.tsx:22` and `tests/check_cluster_c_shell_frame.ts:58` (bug class: test checks class names, not behaviour). `focus:not-sr-only` (position static) and `focus:fixed` both set `position`. Which one wins depends on Tailwind 4's utility order, and the QA-1427 line checks only the class string. Fix: wiring step 2's browser line should assert that the focused link's computed `position` is `fixed` and that it sits inside the viewport.

## Journey test (reviewer; the one score for this check)
Journeys: (1) a case officer opens /help, scans the group names and picks "Recording a submission": lands there with its heading focused. (2) A typed `/help#retainer-check`: focus lands on it. (3) Keyboard only: links run in list order. (4) Phone at 390/400 px and 200 % zoom: one column, no sideways scroll. (5) Unknown entry: goes to "More topics", proved by the mutation line. (6) Wrong role: N/A, /help is public. (7) Reload on a hash: same as journey 2. Break-it: a bogus hash and narrow widths gave no error. All text is fixed source text, not input.
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journey 1 at 3 widths |
| Next step obvious | 1 | 5 named lists, 2/5/5/1/1 |
| Plain words | ½ | "Set-up ›" under "Content" (round-1 Pre-existing 4) |
| Feedback and state | 1 | entry heading focused, clear of the header |
| Correct data | 1 | 14 of 14, order = HELP |
| Error recovery | 1 | no group goes to "More topics", never dropped |
| Accessibility and screen sizes | 1 | axe 0 at 1440 and 390, H1/H2/H3, 200 % zoom |
| Speed | 1 | about 0.46 s ready |
| Visual quality | 1 | own screenshot at 1024 px |
| Trust and sources | 1 | static help, no AI, no values |
**9.5/10, no 0: pass.** The journey covers /help only. The helpers are not on screen until the frame wiring.

## Questions (left-out work, REVIEW.md §1)
* Agree with PR Questions 1 and 2. Left out by design: QA-1314, QA-1303, QA-1331, QA-426 and QA-1427 on screen (they wait for the wiring after UI-1b #7785 and UI-4b #7786); QA-1460 (UI-4b); QA-1128's staff-menu parts (UI-2 #7677, UI-4b). The Lead adds the wiring row.

## Could not check
A real screen reader; the skip link and helpers on screen (not wired, by design); CI on GitHub; the browser part on main (the pure part fails 0/9 there).

Verdict: Changes fcb6d2b5cf0ce6d611307d5cb158c523c13c0c4e
