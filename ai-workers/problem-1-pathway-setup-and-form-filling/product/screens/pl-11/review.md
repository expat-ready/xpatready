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

# Round 2 (reviewer; diff only, P-277)

Head `404b01ecc141cc1a28ef2dcef15722e110d30246`. Read only `git diff 657947e0..404b01ec` (11 files; code: `tests/check_pl11_a11y.ts`, `statement.ts`, `statement-page.tsx`, `runtime/case-index.tsx`, `runtime/team.tsx`, one module-card row), plus the PR body's "Review round 1" answers.

**0 Important, 1 Nit, 0 Pre-existing.** Journey score (reviewer): **9/10**, pass (`journey-test-reviewer-2026-12-12.md`, Round 2).

## My run
Isolated copy `review_pl11` on :4458 (not :4400 or :4447), AI_LIVE=off, US$0, stopped after: `check_pl11_a11y.ts 4458 xr_studio_review_pl11` → **249/249 passed, exit 0**, the same as the builder. 50 dark-theme axe lines, all pass. No minor or moderate note printed. The last check reads "all 25 pages were opened and checked at both widths — []".

## Round-1 findings, one by one
| Finding | Status | Evidence |
|---|---|---|
| I1 signing page: code and consent steps not checked | **Fixed** (root cause) | `check_pl11_a11y.ts:316-345`. It clicks "Send me a code" and checks the code step with A1, A2 and A3, plus the A4 paste on `one-time-code`. It reads the code from the inbox: the slice keeps only mail newer than the click, which is right because `demo-inbox.ts:33` orders by `sentAt desc`. It confirms the code, then checks the consent step at both widths. Each step that fails to appear records a failed `setup:` line (`:104,116` in the diff). My log: "the signing page: the code field accepts a paste" and "the emailed code opens the consent step — {code:true, consent:true}" |
| I2 silent skips | **Fixed** (root cause) | The `/link` button is now waited for, and an `else ok(false)` is added. The portal case has its own `ok(!!portalCase)`. The `PAGES_WALKED` guard (`:424`) names any page that was not reached. I checked that the 25 names in the list match the 25 `page(...)` calls one for one (Nit 1 below covers how fragile this is) |
| Nit 3 statement wording | Fixed | `statement.ts:20`: "can be pasted, or filled in by the browser or a password manager" |
| Nit 4 loose h1 | Fixed by a guard | Each page fails if `[data-not-found]` (`components/not-found-page.tsx:18`) or "Something went wrong" shows. Only the portal's own Not found page is exempt. The signing steps wait on their own markers |
| Nit 5 count mismatch | Answered | The summary says the counts depend on the data and quotes this run (Pipeline 32) |
| Breaker M1 dark-mode contrast | **Fixed** (root cause) | `case-index.tsx:88`: `text-primary` becomes `text-text-link`. That token is primary-700 in light (`tokens.css:124`, the darker blue used for links) and primary-400 in dark (`:165`), where `--color-primary` is only a 22% tint. The check now runs axe again with `data-theme="dark"` on every page at both widths (`:149-155`). `index.html:8` uses the same key and `styles/index.css:6` keys the dark variant on it, so the toggle is real. The builder's mutation (old colour put back → `serious color-contrast`, exit 3) shows the dark pass bites. I did not rerun that mutation |
| Breaker m1 Case team focus | Fixed | `team.tsx:66-78`: a ref on the button (`Button` is a `forwardRef`, `ui/controls.tsx:35`), and focus is set in `requestAnimationFrame` after `setOpen(false)`. Both close paths (Escape or overlay through `onOpenChange`, and the Close button) go through `close`, so both get it. The check passes in my run. Pipeline's "Move to…" `aria-hidden-focus` comes from the shared Radix modal menu. Sending it to the toast follow-up question is a sound reason (a keyboard user cannot reach the hidden controls; the breaker saw the same) |
| Breaker m2 statement opens at the bottom | Fixed | `statement-page.tsx:13-19`: scroll to the hash target, or to the top. A bad `%` escape is caught. Two A5 checks pass: `[0,170]` and `163` |
| Breaker m3 vacuous paths | Fixed or answered | The skips and the h1 are fixed as above. The `/link` consent card is posted through the API as a stand-in. The paste check proves only that a paste is not blocked, which is what 3.3.8 asks. I accept both reasons |
| Breaker m4 no footer on `/trust`, `/sign-up/verify` | Answered | Those pages have no public footer, so adding one falls outside the touch list. I accept the reason |

## Do the two runtime edits break anything?
- `case-index.tsx`: only the class changed. No test asserts the colour class: `check_ir6_case_overview_browser.ts` uses `data-case-index-link` and `aria-current`, which are untouched. The builder reports ir6 at 46/46. In light mode the new colour is darker than before, so contrast only gets better. The light and dark axe lines on Case both pass in my run.
- `team.tsx`: the dialog's own behaviour does not change. If the button is gone when focus is set, `opener.current?.focus()` does nothing. The builder reports c611_team_browser at 22/22 and c611_ja2 at 19/19. The 5/6 on c611_imm5476 is said to fail the same way with the edits undone. I did not rerun those suites.

## New in this diff
1. **Nit. Bug class: guard checks a count, not membership. `tests/check_pl11_a11y.ts:424`.** `walked.size === PAGES_WALKED.length` passes if a page is renamed in its `page(...)` call while the list keeps the old name and a listed page is skipped. Today the names match one for one, so it holds. **Fix:** `PAGES_WALKED.every((n) => walked.has(n)) && walked.size === PAGES_WALKED.length`.

## Not checked
The same as round 1: no real screen reader, no visible-browser walk by a person, no intended user's unaided walk (D17/D20, the walks an intended user does unaided, stay with the founder). In this round I reran no other suites and no mutations.

Important to fix: none.

**Verdict: Approve** (no open Important; this PR is not risky under REVIEW.md §5: no money, permissions, schema or CI)

Reviewer: Approve 404b01ecc141cc1a28ef2dcef15722e110d30246

---

# PL-11b part 1, round 1 (reviewer; fresh context, did not build it)

Row PL-11b (fix what the accessibility journey still names after the visual sweep; R1.80, CR-355). Branch `claude/screens-pl11b1`, exact head `d732e0152145df296c0c5628c5db4b93699b34a5`, base `55b80eefb`. Read: `git diff 55b80eefb..HEAD` (7 files), the draft PR body (`qa/reviews/claude-screens-pl11b1.pr-body.md`), the row, root `REVIEW.md` and its 18 judgement rules. Not risky under REVIEW.md §5 (no money, permissions, schema or CI).

**1 Important, 1 Nit, 1 Pre-existing.** Journey score (reviewer, the one score for this check): **9.5/10**, pass (`journey-test-reviewer-2026-12-17.md`).

## My runs (isolated copy `rev_pl11b` on :4461, AI_LIVE=off, US$0, never :4400)
* `check_pl11_a11y.ts 4461 xr_studio_rev_pl11b` → **250/250, exit 0, no `note` line**; A5 `{"asOf":"As of 17 December 2026","exceptions":3}`; A6 `critical label (1)`. My KEYS file matches the PR's `keyboard-walk-2026-12-17.md` apart from the run's Sample-name suffixes.
* Dark-theme probe: a temporary copy of the journey that also prints minor/moderate findings of its dark pass (deleted after): 250/250, **0 notes**. The "light and dark, 0 of any impact" claim is true (see Nit 2 for how it is shown).
* `run-suites.sh --only`: `check_pf13_branding_browser.ts` 41/41, `check_pf13_branding.ts` 30/0, `check_pl10_tokens.ts` 76/0, `check_pl22_tokens_guard.ts` 28/0.
* Mutation of the new check: the server's example changed to `#123456` in `branding.ts:100` → `check_pf13_branding_browser.ts` FAIL on exactly the PL-22c line; file restored.

## Done-when lines
| Done when | Proved? | Evidence |
|---|---|---|
| Journey exit 0, 0 serious/critical, 0 moderate, both widths, against main | Yes | My run above; the PR's `journey-run-2026-12-17.md` has both runs, every line |
| Keyboard walk (KEYS) quoted | Yes | Pricing quoted in the body; whole file committed; mine matches |
| A6 still fails as designed | Yes | In-run A6 passes; by-hand source mutation quoted (exit 4, 30/34) |
| Statement exceptions match, "As of" moved | **Partly** | Date moved (`statement.ts:5`). `toast` true (`components/frame.tsx:185-188` unchanged). `dark-focus` wording no longer matches the code (Important 1) |
| Golden journeys pass | Not yet | Body still reads `GJ_RESULTS` (being run by the builder) |

## The two code changes
* **API message** (`api/src/platform/branding/branding.ts:100`): `#1f4e79` → `${NEUTRAL_COLOUR}` (`:22` is `"#1f4e79"`). Same words; I read them back for both fields: `Brand colour: a colour as #rrggbb, for example #1f4e79.` and `Accent colour: …` (422). Correct.
* **Test** (`tests/check_pf13_branding_browser.ts:191-194`): stronger, not weaker. The old line compared the page's function with a string built from the same constant; the new one sends `PUT {colour:"blue"}` and compares the server's 422 `detail` with `colourProblem("blue", NEUTRAL)` (NEUTRAL read from the server, `:96`), and checks the stored colour is unchanged. The dropped pin `NEUTRAL_COLOUR === "#1f4e79"` is still held by other suites (`check_pf13_branding.ts`, `check_ir4_firm_ready_browser.ts`). My mutation fails it.
* **Token description** (`tokens.tokens.json:1442`, `tokens.css:203-205`): true. The `--color-*` names missing from the `[data-theme='dark']` block are exactly `client-card/-mark/-muted/-page/-rule/-text` and `pw-accent-1/-2/-4`.

## Findings
1. **Important. Bug class: stale public claim. `web/src/modules/platform/accessibility/statement.ts:26`.** The PR moves the date to 17 Dec and says the exceptions are "still true" (body, "What and why"). But the `dark-focus` text lists only "the section links at the top of a case, two links on the case page, and Back links". The same `focus-visible:ring-primary/40` ring is also on the case page's **Details** fold-out (`runtime/case-overview.tsx:114`, stop 7 on the Case page in the KEYS file) and on the case's **Client portal** switch (`client-access/portal-switch.tsx:30`, drawn on the case page by `runtime/cases.tsx:528`, added 14 Dec). I focused Details in dark theme on my copy: box-shadow `oklab(… / 0.088) 0 0 0 3px`, identical to the Back link, and the ring is barely visible. The PR's own count ("still on 9 controls") includes them. A public statement dated 17 Dec therefore leaves out barriers on a page it lists as checked. **Fix:** widen the `what` text, for example "On a few links and controls (the section links at the top of a case, the case page's Details fold-out, its Client portal switch and two of its links, and Back links) …". Then update the body line. The ring itself stays with PL11-FOLLOW.
2. **Nit. Bug class: claim wider than the printed run. `screens/pl-11/journey-run-2026-12-17.md:9-10` and the body's Explainer.** "light and dark … 0 axe findings of any impact". The journey prints minor/moderate `note` lines only for the light pass (`tests/check_pl11_a11y.ts:146-147`); its dark pass reports serious/critical only (`:154-155`). My probe shows the claim is true. **Fix:** say "0 notes (light); dark: 0 serious or critical", or add the probe's evidence.
3. **Pre-existing. Bug class: check silent on part of its bar. `tests/check_pl11_a11y.ts:154`.** The dark-theme axe pass drops minor/moderate findings, so the row's "0 moderate" is never shown for dark theme. For a later row (for example with PL11-FOLLOW): print `fmt(rd, ["minor","moderate"])` like `:146`.

## Scorecard
D1 requirement fit: met except Important 1 · D2 data: the stored colour is unchanged after the refusal (checked) · D6 freshness: date moved, list stale (I1) · D10 words: same words, plain · D11 feedback: field `aria-invalid=true` with the server's words · D12/D14 look: unchanged · D13 a11y: axe clean on `/accessibility` at 1440/1024/400, no sideways scroll at 200% (1024) · D15: footer to statement about 1.0 s · D16 testability: the new check bites (mutation) · D17, D20: simulated only · D3–D5, D7–D9, D18, D19: N/A (no flow change). BIC-01–BIC-20: N/A except BIC-13 Met (wrong-form error on the field, says how to fix) and BIC-20 Met (journey A2/A3), since no case-side screen changes. Graph: `graph.mjs` lists no PL-11 page or route without a test.

## Questions / left out (P-582)
* The body still holds `GJ_RESULTS` and `REVIEW_FINDINGS`; fill both before pushing.
* The body's "Next parts" (1.4.11 contrast, 375/390 wraps, Branding fieldset focus) are named; the Lead decides whether they are PL-11b parts or their own rows.

## Not checked
No real screen reader, no intended user's unaided walk (D17/D20 stay with the founder). Golden journeys not run (the builder runs them). The Client portal switch's dark ring is judged from its class, not a screenshot (the sample owner's copy did not draw it).

Important to fix: 1 (statement `dark-focus` wording).

**Verdict: Changes** (one open Important with a one-line fix)

Reviewer: Changes d732e0152145df296c0c5628c5db4b93699b34a5
