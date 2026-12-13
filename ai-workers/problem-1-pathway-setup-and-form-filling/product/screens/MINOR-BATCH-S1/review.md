# MINOR-BATCH-S1 review, round 1 (screens minor batch: QA-118, 123, 136, 140, 141, 147, 158; QA-142 closed)

Reviewer: fresh context, did not build it. Head `3bde7a7ff5d7597a3e583dd83b3f303c51a4112e`, base `origin/main` e57e8e959.
Rules: root `REVIEW.md` (wins on severity and rounds), `.claude/skills/screen-review`, `.claude/skills/journey-test`.
Not a risky PR (REVIEW.md §5): additive contract fields only; no schema, migration, money, permissions or CI.

**2 Important, 2 Nit, 0 Pre-existing.** Journey score 7.5/10 (below the pass of 8; report `journey-test-reviewer-2026-12-13.md`).

**Verdict: Changes** (Ship after fixes). Each fix is small and clear; the approach is right.

## How I checked
* Isolated copy `rv_mb1` on :4446 (never :4400), web rebuilt from the branch. `tests/check_minor_batch_s1.ts 4446 xr_studio_rv_mb1`: **17/17**.
* Shared dialog and focus suites on the same copy: `check_x2b_dialog_browser.cjs` 43/43, `check_forms_focus_landings_browser.cjs` 26/26.
* My own Playwright probes (scratch only, nothing committed): the line drawer with a nested Sources panel, Review and release with the
  library item RETURNED, the case page and Open a case at 1440 and 1024 px, keyboard Escape on Open a case.
* `graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0).

## Findings
**I-1 Important. Enter in a panel nested inside the line drawer saves the line and throws away what was typed there.**
`web/src/components/ui/controls.tsx:93-104` (`enterKey`) with `web/src/pages/workspace/forms.tsx:358` (`onEnter`) and `:367` (`ItemSources`).
Bug class: event bubbling through a portal. React key events bubble along the React tree, across portals, so a keydown in the
"Sources of its numbers" panel (a React child of the line drawer, opened from a saved From age's "Source" link) reaches the drawer's
`DialogPrimitive.Content onKeyDown`. Reproduced: give IMM 5257 a From age of 18, reopen it, open Source, type a URL in the URL field
(`source-panel.tsx:176`), press Enter. The drawer's PATCH `/combinations/…/forms/IMM%205257` goes out (200), the toast says
"IMM 5257 saved to the draft", both panels close, and the typed URL is gone. The Sources panel's "Discard the source you typed?"
guard (`source-panel.tsx:55`) never asks. With a stale revision the same Enter shows a 409 "Changed by … while you were editing" instead.
Fix: in `enterKey`, return unless `(e.currentTarget as HTMLElement).contains(t)`. DOM containment leaves out portaled children.
Add a check line: Enter in the Sources panel's URL sends no PATCH and leaves both panels open. This is the case the guard list does not cover,
and the `onEnter` guards have no test of their own (test proves less than the claim "never in … a list or menu").

**I-2 Important. Review and release's new notice can state the wrong state.** `web/src/pages/review.tsx:143` (title) and `:149`
(the Approve button's `title`). Bug class: hard-coded state words. The notice title is always "Release waits for a second person on
To review", and the button's title says "A new library item waits for a second person". But `draft.waiting_library` comes from
`unapprovedWhy` (`api/src/library-changes.ts:187`), which can also say "returned to the author: correct it or withdraw it" or
"not approved by a second person: propose it on To review". Reproduced with the item set to RETURNED, the notice read:
"Release waits for a second person on To review · Release waits: it uses "Provincial nomination certificate", a new document type
that is returned to the author: correct it or withdraw it on To review. Approve and release is refused until it is approved."
The title contradicts the body, and the approver is pointed at a second person when the item is back with the author (QA-141 is about
telling the approver the true state). Fix: use a title that holds in every state ("Release waits on a new library item") and in the
button's title, or send the state from the server next to the sentence. Add a check line for the RETURNED state.

**N-1 Nit. The QA-158 case-page line does not prove a person sees the mark.** `tests/check_minor_batch_s1.ts:114-115` waits for
`state: "attached"` and counts `[data-case-demo-release]`. The release and its mark sit inside the collapsed Details, so the line's
evidence prints `""`. The mark is right once Details is open (my 1024 px probe: visible, "Release 7 (as Configuration author)" then
"Demo release", no sideways scroll). Fix: open Details, then assert `isVisible()`. Bug class: test proves less.

**N-2 Nit. The check writes screenshots to a path relative to where it is run** (`tests/check_minor_batch_s1.ts`, `var/mb1-*.png`).
A run from the repository root left an untracked `var/` there (`/home/user/xpatready/var/mb1-qa141-review-1440.png`, 16:56; not my run).
Fix: resolve the path against the script (`new URL("../var/…", import.meta.url)`).

## The points the tech lead asked about
* **`useOpener`, read during render (controls.tsx:81-91).** Sound. It captures once, on the closed-to-open render, before Radix moves
  focus; StrictMode's second render sees `was` already true; a gone opener (`isConnected` false) falls back to the old behaviour.
  `returnFocus` still wins. I checked callers that set focus themselves after closing (`library-item-actions.tsx:38`,
  `eligibility-gates-editor.tsx:112`, `rule-facts.tsx:49`, `item-channels.tsx:44`): they target the same opener or focus later than
  Radix's close, so none is overridden wrongly. A disabled opener cannot take focus, so item-channels' heading fallback still holds.
  No panel found where going back to the opener is wrong. Root cause fix (QA-123, and the class of QA-110 and QA-437).
* **Panel `onEnter` guard.** Opt-in and only on the line drawer. It is correct for its own fields but leaks from nested panels (I-1).
  I agree with the builder's Question 1: keep it opt-in.
* **Approve disabled against the server's refusal.** Same source: `combination()` and `approve()` both call `unapprovedOf` on
  `buildSnapshot(…, "draft")` (`studio.ts:450` and `:1122`), so the button is off only when the server would refuse. No release that
  worked before is blocked. One extra read per page view, not per row. Wording issue: I-2.
* **`OpenableRelease` gains `label`, `demo`.** One producer (`runtime.ts:560 openable`) and two readers (`cases.tsx`, `stages.tsx`).
  `newestReleases` now includes `packVersion`, which `Clients.offer` and `import-programs` also read; that is additive.
  `isDemoSnapshot(r.snapshot)` reads a field that is already loaded, so there are no new requests.
* **Does each line fail without its fix?** The builder's whole-check run on main (2/17) shows every fix line failing with main's words.
  Partial mutations I reasoned through: the QA-141 browser line needs both the notice and the disabled button; QA-118 needs `onEnter`.
  Gaps: the `onEnter` guards (I-1) and the case-page mark's visibility (N-1).
* **Builder's Question 2 (QA-141 SQL stand-in).** Acceptable. The refusal it compares with is the server's own, and the stand-in runs
  only on the isolated copy's database.

## Root cause or symptom, per fix
QA-147 root cause (`onlyIfWords` is the only place that builds "only if …"; grep found no other). QA-141 root cause (the server
gives the reason, from the same derivation as the refusal). QA-136, QA-140, QA-158 root cause. QA-123 root cause, in the shared
Panel and Dialog. QA-118 fixed on the named drawer only, opt-in on purpose; the other drawers stay open as the builder's Question 1.

## D1–D20 (changed areas only; D17 and D20 simulated only)
D1 fit 4: all eight rows do what they say · D2 data 3: I-1 saves the line by accident · D3 n/a · D4 n/a · D5 recovery 3: I-1 loses
typed text with no ask · D6 n/a · D7 n/a · D8 orientation 4 · D9 next step 4: "Open To review" link · D10 words 3: I-2 · D11 feedback 3: I-2 ·
D12 visual 4: screenshots at 1024 · D13 keyboard 4: focus returns (Escape, Cancel, Save, Open a case) · D14 team look 4 · D15 speed 4:
no new per-row requests · D16 testability 3: N-1, guard untested · D17 simulated only · D18 provenance 4: Demo release marked in three places ·
D19 closure 4 · D20 simulated only.

## BIC (EXPERIENCE §6), case-side parts only (Open a case, case page)
BIC-11 one primary action: Met (dialog unchanged) · BIC-14 help in place: Met (Demo release pill has its title) · BIC-19 layout at
1440/1024: Met (`open-case-1024`, `case-details-1024` probes, no sideways scroll) · BIC-20 keyboard: Met (Escape on Open a case returns
to "Open a case") · BIC-01–10, 12, 13, 15–18: N/A, no change to them in this batch.

## Could not check
A real screen reader; axe on each new state (not run by me); `check_qa866_upload_menu_focus.ts` stopped at its own setup on this copy
(sample state, not this diff); the other drawers QA-118 names.

## Fix list (for Approve)
1. I-1: `enterKey` ignores keys from outside its own content's DOM, plus a check line for the nested Sources panel.
2. I-2: notice title and Approve title true in every state, plus a check line for RETURNED.

Reviewer: Changes 3bde7a7ff5d7597a3e583dd83b3f303c51a4112e

## Round 2 (diff only, P-277: `git diff 3bde7a7..df5d048`)
**0 Important, 0 Nit, 0 Pre-existing** new in this diff. Every round-1 finding is fixed:
* **I-1 fixed, root cause.** `controls.tsx` `enterKey` returns when `e.currentTarget` does not contain the target, so a key
  from a portaled panel no longer reaches the drawer. Enter now saves only from fields marked `data-enter-saves` (Copies, From age,
  the condition's words in `forms.tsx`), which also closes the breaker's B2 (Enter in the rule builder's suggestion box).
  New check line "Review I-1" fails without the fix: the old code closes the drawer, so `dialogs === 2` and the kept URL both fail.
  The `saving` ref (break m6) is reset in `finally`, including the early return for bad Copies inside `try`.
* **I-2 fixed.** Notice title "Release waits for a new library item on To review", body "refused until a second person approves it",
  Approve tooltip "A new library item is not approved yet: see To review". All three hold for WAITING, RETURNED and NOT_PROPOSED.
  New check line "Review I-2" sets RETURNED and asserts the body and the tooltip.
* **N-1 fixed:** Details is opened and `isVisible()` asserted. **N-2 fixed:** `shot()` resolves against the file.
* Other changes in the diff: `onlyIfWords` (break m5) uses a Unicode-aware word edge and strips repeated lead words, and
  punctuation-only text now reads as the missing condition, which is correct. The FactDrawer gets `returnFocus` through
  `data-fact-details`, because a refetch re-keys the open drawer and its own opener is then gone. That is a sound fix for the
  flake. The check also stays off QA-141's combination when it picks the two QA-147 combinations.
* Re-run: fresh isolated copy `rv_mb2` on :4447, web rebuilt from df5d048. `tests/check_minor_batch_s1.ts`: **19/19**. The copy is stopped.

**Verdict: Approve** (no open Important).

Reviewer: Approve df5d048d0b86b078b7cb160d73ba132a6e8391ee
