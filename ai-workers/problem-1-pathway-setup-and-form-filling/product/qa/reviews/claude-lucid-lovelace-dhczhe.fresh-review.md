# Fresh review: PR #6419, CP1-STILLNEEDED (R1.101, the family link's "Still needed"), part 1 of 2

Fresh reviewer (REVIEW.md §6: no earlier round on this PR), whole head `f5d3688b8d8232c148c4d0ad4f663bf1cddebb01`, diff `origin/main...f5d3688b8`. Read REVIEW.md, the judgement rules, the PR body, the row and the earlier review (`claude-lucid-lovelace-dhczhe.review.md`, approved 3e3f38b5a). The earlier findings are referred to by their numbers there, not raised again.

**1 Important, 2 Nit, 1 Pre-existing.** This is a risky PR (REVIEW.md §5, "Risky pull requests"): it adds three read routes, each with its own access check (permissions).

## What I ran
Isolated copy `frcp1` on :4477 (AI_LIVE=off, PLATFORM_IDENTITY=local, --ttl 40). I stopped it afterwards. Cost: US$0.
* `tsx studio/tests/check_cp1_stillneeded.ts 4477 xr_studio_frcp1`: **37/37 passed**.
* Fresh start, then `tsx studio/tests/check_cp1_stillneeded_browser.ts 4477 xr_studio_frcp1`: **18/18 passed**. axe found 0 violations at 375, 1024 and 1440 px, with no page error.
* My own walk (a Playwright script in my scratchpad, not committed). It covered:
  * the portal at 1440 and 400 px;
  * "Show the questions" opened with the keyboard;
  * a forced 500 on the still-needed read, then "Try again";
  * a wrong case id.
* My own probe of the same fixture: `GET /api/runtime/cases/:id/still-needed` as `user-P`, compared with `GET .../questionnaire`.
* The last commit (f5d3688b8) only swaps the raw `<details>` for the shared `FoldOut` (`components/fold-out.tsx`).
  * The marker is hidden by `styles/index.css:32-33`.
  * The arrow is drawn and turns.
  * Enter opens it, and the summary is 44 px tall.
  * It is correct.

## Who sees what: checked, holds
* **Portal:** `ClientIdentity.case` runs before the read. Another client gets 404 and no session gets 401 (R1, B5). The route sends `Cache-Control: no-store`.
* **Own link:** `LinkOnlyGuard` sends no-store and refuses `x-actor`. `links.signed` checks the session, and the route returns 403 in words before "Read this first" (R5). The list is cut to `ownerOf === own`, which also drops the application's shared part (R4 fail).
* **Family link:** `Runtime.reach(..., "read")` lets in the case's own client or the firm's staff. The firm check in `whole()` refuses everyone else (R1 fail).
* **Private adult:**
  * Their parts are already left out of `clientView`, and `need(shown)` leaves out their lines.
  * `receivedByStaff` reads only the people the family may see.
  * The family sees a count only, as `clientView.private_people` already shows their progress (R4, R6, B4).
* **Line states** match `contracts/documents.ts`: Open is Requested and Rejected; Done is Received, Being checked and Approved; withdrawn lines leave the list.

## Findings

**I1 (Important): a relative's questions are merged into the person's own item, and the client can no longer see whose they are.** Bug class: lost qualifier (wrong data shown).
* **Where:** `engine/runtime/still-needed.ts:37`. The merge key is `${owner}|${title}`, and it drops `about_label`.
  * Each relative's part (`<person>/parent_1`, about_label "…'s mother" or "…'s father") has the same title as the person's own part, "Personal details". So both parts become one item, and their questions are concatenated without saying whose they are.
* **Seen, Sample family, family read** (`/api/runtime/cases/:id/still-needed` as `user-P`):
  * The client's own item reads "Personal details: 39 answers to give". It is 33 of their own questions plus 3 from the mother and 3 from the father. Its question list shows "Current marital status" three times, and "Date of birth" and "Country or territory of birth" twice each. Nothing says that two of each are about the mother and the father (screenshot `w3-foldout.png`, my scratchpad).
  * The same happens for the spouse, and for "Your parent 1 (mother or father)" ("The address where they currently live" twice), "Applicant" and "Statutory declaration of common-law union". That makes 8 items on one fresh case.
* **Why it matters:** the row promises the client exactly what is still needed. The client is shown a count that includes other people's questions, as if they were their own, and the same question repeated. The tests do not cover it: P8 (`tests/check_cp1_stillneeded.ts:62-65`) merges two parts whose questions are all different and that carry no `about_label`, so it cannot fail on this.
* **Fix (root cause):** keep whose question it is when merging. Either option works:
  * (a) Put `about_label` in the key and in the label when it is not the owner's own, for example "Personal details (Sample Client's mother): 3 answers to give".
  * (b) Prefix each question taken from a relative's part with its `about_label`.
* **Test:** extend P8 with one pass and one fail case.
  * The input: two parts with the same title, where the relative's part carries an `about_label` and repeats one of the person's questions.
  * Pass: the relative's question is attributed, so no item lists the same question twice without saying whose.
  * Fail: the exact case from the Sample family (the browser fixture) shows no repeated question in any item.

**N1 (Nit): the file header says "Two doors" and then lists three.** Bug class: stale comment. Where: `api/src/still-needed.ts:2`. Fix: say "Three doors".

**N2 (Nit): the error branch writes the heading as a literal.** Bug class: duplicated wording.
* **Where:** `web/src/modules/portal/case-page.tsx:69` writes `Still needed` directly, while the list uses `STILL_NEEDED_WORDS.heading`.
* **Effect:** a wording change would miss the error state.
* **Fix:** use `W.heading`.

(Earlier N2 on the UTC day was not taken, with a reason the first reviewer accepted. I do not raise it again.)

**X1 (Pre-existing): the shared fold-out arrow uses a left-to-right-only margin.** Bug class: not RTL-safe. Where: `web/src/components/fold-out.tsx:26` (`FoldArrow className="mr-1"`). In a right-to-left page the gap falls on the wrong side; `me-1` fixes it. This PR did not cause it: it only adopted the shared component. For qa to log. (The earlier X1 and X2 stand as logged.)

## Questions for the tech lead (left-out work, REVIEW.md §1)
* The earlier Q1 to Q3 still stand: forms to sign, which page is the family link (part 2), and a list that is too long.
* I measured the length on this head:
  * 60 items in a list 4,884 px tall at 1440 px.
  * "Updates on this case" starts at 5,244 px.
  * At 375 px the page is 8,020 px.
* I1 is one cause of the length: about 8 of the 54 answer items, and their counts, carry relatives' questions folded into the person's own items.

## Journey score (reviewer; the one score for this check)
**7.5 / 10, below the pass mark of 8; no criterion at 0.** The report is `claude-lucid-lovelace-dhczhe.journey-test-fresh-reviewer-2026-12-11.md`, next to this file. The points lost:
* correct data and plain words (I1);
* the page's length (Q3);
* speed, which I did not time against the budgets in STANDARDS.md §9.

**Could not check:** a real screen reader; an intended client's unaided walk (D17 and D20 stay with the founder); client sign-ins with PLATFORM_IDENTITY=platform.

**Verdict: Changes.** To fix: I1. This is a risky PR, so I1 must be fixed, or resolved with a one-line reason that I accept.

Fresh reviewer: Changes f5d3688b8d8232c148c4d0ad4f663bf1cddebb01

## Round 2 (diff only: `f5d3688b8..f9799961e`, head `f9799961e2c31be28951817ef275ad6359a09074`)

**0 Important, 0 Nit, 0 Pre-existing (new).** I read only the round-2 diff (REVIEW.md §6). Isolated copy `frcp2` on :4478 (AI_LIVE=off, PLATFORM_IDENTITY=local), stopped afterwards; US$0.
* `check_cp1_stillneeded.ts`: **39/39 passed** (P8b pass and fail new). On a fresh start, `check_cp1_stillneeded_browser.ts`: **18/18 passed**.
* **The case I measured, re-read** (the Sample family fixture, `GET /api/runtime/cases/:id/still-needed` as `user-P`): 37 items (the spouse was private at that point of the check), and **no item repeats a question**. The four items that repeated before now name whose each relative's question is. For example, "Your parent 1 (mother or father): 6 answers to give" lists "…'s mother: The address where they currently live" and "…'s father: The address where they currently live"; "Personal details: 38 answers to give" carries "…'s mother: Current marital status". The questionnaire read confirms these come from `<owner>/parent_1` and `/parent_2` with those `about_label`s. A seeded four-person family case on the same copy: 31 items, 0 with a repeated question.
* **P8b proves it:** without the new line (`engine/runtime/still-needed.ts:40`) the merged questions are `Date of birth|Date of birth`, so P8b pass fails.

Status of round 1:
* **I1: fixed (root cause).** A relative's question (`subjectId !== owner`, with an `about_label`) carries `<about_label>: <question>`; the person's own questions are unchanged and the part stays one item.
* **N1: fixed** ("Three doors"). **N2: fixed** (`STILL_NEEDED_WORDS.heading`).
* **X1:** left for qa, as logged.

**Verdict: Approve.** No Important finding is open; on this risky PR, I1 is fixed.

Fresh reviewer: Approve f9799961e2c31be28951817ef275ad6359a09074
