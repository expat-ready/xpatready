# PL-11 review, round 1 (reviewer; fresh context, did not build it)

Row PL-11 (WCAG 2.2 AA on the demo screens and client pages, and an accessibility statement; CR-355, research G8). Branch `claude/jolly-thompson-1arfve`, exact head `657947e0e024e7741211e24337347169e5c22ef7`. Read: `git diff origin/main...657947e0` (11 files), the PR body, `task-spec.py PL-11`, root `REVIEW.md` and its 18 judgement rules.

**2 Important, 3 Nit, 1 Pre-existing.** Journey score (reviewer, the one score for this check): **8/10**, pass (report: `journey-test-reviewer-2026-12-12.md`).

## My run
Isolated copy `review_pl11` on :4458 (not :4400 or :4447), AI_LIVE=off, US$0: `check_pl11_a11y.ts 4458 xr_studio_review_pl11` → **154/154 passed, exit 0** (about 6 min). Same as the builder. axe printed no minor or moderate note on any page. Tab-stop counts depend on the data (Pipeline: 32 stops for me, 47 in the PR body, 50 in `keyboard-walk.md`).

## Done-when lines, one by one
| Done when | Proved? | Evidence |
|---|---|---|
| 0 serious/critical axe issues, every demo screen and client page, 1440 and 375 | Mostly | A1 runs on 23 pages × 2 widths with the WCAG 2.0/2.1/2.2 A and AA tags (`check_pl11_a11y.ts:33,106`). The gap: the signing page is checked only in its first step (Important 1) |
| Keyboard-only walk recorded | Yes | A3 plus `screens/pl-11/keyboard-walk.md`. The walk stops when focus comes back to a stop it has seen (`:53,91`). Each stop is checked to be visible (`:116`). Low counts checked against the code: Forgot password has 1 stop, and `sign-in-page.tsx:78-90` has a single link, so 1 is correct; Portal Home's 2 and the signing page's 2 match what each page shows |
| Focus never hidden under the ribbon (a check per screen) | Yes | A2, one check per page per width. The ribbon is not fixed (`sample-ribbon.tsx:20`, it scrolls away), so the real risks are the sticky header (`components/frame.tsx:124`) and the toaster. `elementFromPoint` sees both: each toast has `pointer-events-auto` (`frame.tsx:160-162`). The "all five points covered" rule matches 2.4.11's "entirely hidden" |
| `/accessibility` live with its date and exceptions | Yes | A5 (`:200-210`) checks: GET answers 200, the h1, "As of" in the date pattern, 2 or more `data-a11y-exception`, and the footer link opens in the same tab. The IR-13 footer list changes by one line (`check_ir13_legal_browser.ts:110`) |
| Mutation: remove one label → the journey fails | Yes | A6 runs in the page on every run (`:326-336`; it shows `critical label (1)` in my log). The PR body quotes the by-hand mutation in source (`sign-in-page.tsx`, label removed → 19/21, exit 2) |
| 3.3.8 codes pasteable (row text) | Partly | A4 covers the link's code field and the portal's two password fields. It does not cover the signing page's code field (Important 1) |

## Findings
1. **Important. Bug class: coverage gap behind a public claim. `tests/check_pl11_a11y.ts:265`.** The retainer signing page (`/sign/:token`) is opened only in its `code-ask` step: 2 stops, "Send me a code" and "Decline to sign". Its later steps are never checked by axe, walked, or paste-tested. Those are `code-enter`, with the code field at `public-sign/sign-page.tsx:202`, and `consent`, with the agree checkbox and the open-to-sign button at `sign-page.tsx:151-152,236`. Yet `statement.ts:14` says "every page a client sees: the retainer signing page" was checked, and `statement.ts:20` says the codes a client types can be pasted. The signing code is the client's main code on the demo path. The same check walks all three steps of `/link` (`:288-305`), so the signing page needs the same treatment. **Fix:** after the first `page(...)`, click "Send me a code". Read the code from `/api/demo/platform-inbox` (as `inboxLink` already does). Run `page(c.p, "Client signs, type the code", …)` and `pasteable(c.p, 'input[autocomplete="one-time-code"]', "Signing page: the code field")`. Enter the code, then run `page(c.p, "Client signs, agree and open (/sign/:token)", sel("[data-sign-state]"))` or a selector pinned to the consent step. Stop short of the vendor frame, which is blocked at `:185`.
2. **Important. Bug class: check can pass vacuously. `tests/check_pl11_a11y.ts:290` and `:317`.** If no button matches `/code/i` on `/link`, `if (await sendCode.count())` skips the "type the code" page and its A4 paste check, and records no failure. In the same way, `if (portalCase)` skips the portal case page without a word. Nothing pins the total count, so a renamed button or a failed open-case step would still end "N/N passed, exit 0" with a Done-when line gone. **Fix:** add an `else ok(…, false)` to each branch, as `:296` already does for the code field, or assert the expected pass count at the end.
3. **Nit. Bug class: claim wording. `web/src/modules/platform/accessibility/statement.ts:20`.** "nothing asks a client to remember or copy a code by hand": `/link` and `/sign` both ask the client to type the code from an email. Pasting is allowed (that is what 3.3.8 asks for), but the sentence as written is not true. **Fix:** "Codes and passwords can be pasted or filled in by the browser or a password manager."
4. **Nit. Bug class: ready check too loose. `tests/check_pl11_a11y.ts:190`.** `h1()` with no name accepts any h1, including an error page's h1. Only the minimum "more than 0 stops" (`:115`) guards against a page that failed to load. **Fix:** give the case, the questionnaire, the combination and Portal: the case a pinned `data-*` ready selector, as the prospect, retainer and client record already have.
5. **Nit. Bug class: record mismatch. The PR body's "Keyboard walk, summary" against `keyboard-walk.md`.** The PR says Pipeline 47/47; the recorded file says 50/50. **Fix:** regenerate the summary from the same run as the file, or say the counts depend on the data.
- **Pre-existing P1. Bug class: focus covered by a toast (2.4.11). `web/src/lib/api.ts:118`, `components/frame.tsx:160`.** At 375 px a toast covers a focused control near the bottom of the screen, for 4.5 s (9 s for an error). The builder found it on the retainer ("Download version 1"). The diff did not cause it. The statement lists it with the right timings (`statement.ts:25`), and the check's wait (`:111-113`) is commented. **On question (4) from the brief:** waiting for the toast stack to empty is honest because it is disclosed in three places (code comment, statement, PR), and the Done-when names the ribbon, not toasts. It hides no defect this row claims to have fixed. One correction to the PR's reasoning: the row's touch list does include "the fixes it names" ("one PR per area if many"). So the fix (Escape dismisses the newest toast, or the stack keeps clear of the focused control) belongs to a PL-11 follow-up PR on the shared toaster, not to something outside the row. The Lead decides which.

## Other questions from the brief
- **(2) Page list.** Fair while DEMO-SCRIPT is not on main. It matches the research's demo screens as open PR #6469 (PL-9, help) listed them: Pricing, Sign up, Home, Pipeline, Prospect (conflict check), Retainer, Signing page, Case, Questionnaire, Combination (release pin), My account › Trust. The case's form-status and Submission sections sit on the one `/cases/:id` page (tabs are in-page anchors, 129 stops), so A1 covers them. Every route in `web/src/modules/portal/routes.tsx` is opened (activate, sign-in, forgot-password, home, case, the `*` not-found). `/link` is opened in three states. The signing page is the one gap (Important 1).
- **(3) Statement wording.** No immigration values. No personal names. "A goal we test against, not a certified claim" makes no conformance claim. The page is marked Sample with "Unconfirmed: no counsel" (`statement-page.tsx:43`). "Ask for help" exists (`settings/help-button.tsx:46`). The only wording issue is Nit 3.
- **Judgement rules (REVIEW.md §9):** 12 (every file in the diff belongs to the row): met, all 11 files are the row's. 80 (no new account, key or purchase): met, none. 99 (business language): see Nit 3. 102 (UX style): the statement is plain and information-first. Nothing else applies.
- **Screen-review scope:** this row adds a public statement and a check. It has no `concept.md`, so the BIC-01–20 scorecard (`EXPERIENCE.md` §6, case-side screens) and D1–D20 do not apply beyond the a11y lines above. `graph.mjs --check` exits 0, and the new page is in the graph.

## Left out (for the Lead, P-582)
- The toast fix (P1), and a public accessibility contact address (the PR's second question).
- The statement page is a static typed list with no API, so there was no data-underneath check to make.

## Not checked
A real screen reader. 200% zoom by hand. A visible-browser walk by a person (my walk was the check's headless one plus code reading). An intended user's unaided walk (D17/D20 stay with the founder).

Important to fix:
- I1: `check_pl11_a11y.ts:265`: cover the signing page's code-enter (A1/A2/A3 plus A4 paste) and consent steps.
- I2: `check_pl11_a11y.ts:290,317`: no silent skip; add `else ok(false)` or pin the pass count.

**Verdict: Changes** (REVIEW.md §4: open Important findings with clear fixes; in the reviewer brief's Approve/Block terms this is a Block, so no `review: approved` label until I1 and I2 are fixed)

Reviewer: Changes 657947e0e024e7741211e24337347169e5c22ef7
