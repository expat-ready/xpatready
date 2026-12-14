# Review: claude/inspiring-cori-4sozi0 (IRCC-FACTS-168-324), round 1

Head reviewed: 668685d68c2055ce2d325042d55ffcbbdc99dce4, whole diff against origin/main b98370b0e5. Reviewer: Claude (Opus), read-only on the code, live AI off, US$0. Isolated copies only (:4473 head, :4474 main code, :4475 journey walk), never :4400.

**3 Important, 2 Nit, 1 Pre-existing**

## What was checked, and what held
1. **Quotes against the saved sources: all match word for word.**
   * IMM 5484: `pdftotext official-sources/ircc/checklists/imm5484e.pdf` gives "Minors travelling alone or with one parent must provide custody documents or a letter of authorization from the other non accompanying parent or a letter of authorization signed by both parents or legal guardians." (page 1 of 2). SHA-256 `e48deef4…7fe57b`, downloaded 2026-10-19T12:24:44Z and server last-modified 8 May 2026 (`manifest.json:111-123`), all as the PR body says.
   * `canada/pages/visit-canada-apply-visitor-visa.html`: "You can use the IRCC Portal to apply for a visitor visa.", "are not using a representative (including family or friends applying for you)" (under "IRCC Portal – New version") and "Sign in to your IRCC secure account" are all present. The page has no "Date modified". `canada/index.json` recorded_utc is 2026-10-27T07:09:42Z.
   * `instructions/guide-5289.html`: "If a paid representative is submitting your application online on your behalf, they must sign in to their Representative Portal account to do so." It was downloaded 2026-10-27T05:42:33Z, last modified 27 Oct 2026 (`manifest.json:702-714`).
   * Neither page contains "APR" or "Authorized paid". So "Unconfirmed" for the portal's official name is correct.
2. **Custody condition: correct, and the same in both definitions.**
   * `samples/conditional-documents.json:86-115` and `acceptance/lib/setup_vv_m3.ts:93` both require age < 18, custody in {sole, shared} and travels_with in {alone, one_parent}. The quote is unchanged and the conditionPlain is updated.
   * Adoption and guardianship are untouched. No other definition of the line exists (grep of studio for `person.custody`).
3. **portal_name.**
   * `case-prepare.ts:58,183,725` reads the pinned release's account (`releasedAccount(this.r.releaseSnapshotOf(c))`, BK-21, the pinned-release rule). It gives null for no account and for PAPER, and the screens then fall back to "the IRCC account".
   * `fill-case.ts:465-467` reads the same pinned snapshot.
   * The client view keeps "the IRCC account" (`answer-sheet.tsx:65`), as the PR says. The client cannot read Prepare.
   * See Important 1 for the screens that still use the other name.
4. **Fail on main: confirmed.** On a worktree at b98370b0e5 with this PR's two test files on :4474, `check_ircc_facts_168_324.ts` gave 5/8. R1-1, R2-1 and R3-1 FAIL, as claimed. C6.4 gave 30/31 with only C6.4-8d failing. At the head on :4473 the check gives 8/8. R3-2 passes on main too: see Important 2. The mutation claim (`portalName` → null turns R2-1 and R3-1 red) follows from the code. I did not re-run it.
5. **C6.4-8d/8d2 and the s5 regex.**
   * C6.4-8d now proves the QA-168 change (it fails on main). 8d2 keeps the old positive case for a child travelling alone. `travels("both_parents")` is restored before 8e, so 8e onwards runs as before.
   * `check_s5_slice2_browser.cjs:204` now accepts the old or the new name. That is a fair regression guard, but it does not prove the change: see Important 2.

## Findings

**Important 1: the same filing still names the place two ways.**
* Where: `contracts/forms.ts:13` (`CHANNEL_MEANS.ONLINE`), shown at `web/src/runtime/item-channels.tsx:160`. Also `engine/runtime/release-update.ts:165,267`.
* Bug class: incomplete rename (the claim is not met).
* Evidence: on a Visitor visa case at the head (:4475, 1440 px), the case officer opens "How each form is filed". Its header says "Filed through APR Portal: set by the combination, not on the case" (`item-channels.tsx:61`). Clicking "Change channel" on IMM 5257 then shows "Online · … Typed into the IRCC account's own screens from the answer sheet". The release-update notes on the same case also still say "Enter it in the IRCC account from the answer sheet" and "typed into the IRCC account from the answer sheet".
* Why it matters: the row asks for "one name everywhere on that filing", and the PR body says "the filing now names that place the same way everywhere". This fixes the symptom string by string, not the root cause.
* Fix: the dialog already receives `portal={v.portal}` (`item-channels.tsx:96`). Say the ONLINE option as `Typed into ${accountSubject(portal)}'s own screens…` when the portal is set and not PAPER, using `contracts/forms.ts:45`. Pass the same place into release-update's two lines. Add a step to the check that opens the dialog and fails on "IRCC account".
* If you choose to leave the release-update lines for later, name them under Questions with a row.

**Important 2: R3-2 passes without ever checking the case's Online line (forms.tsx).**
* Where: `tests/check_ircc_facts_168_324.ts:80-87`.
* Bug class: test proves nothing (race to a vacuous pass).
* Evidence: `online.count()` runs right after `page.goto(/cases/:id)`, before the case renders, so it returns 0. The `else` branch then records a PASS ("the case shows no separate Online line"). In my walk the same case, once loaded, has `[data-online-form="IMM 5257"]` saying "the case officer types it into the APR Portal from its answer sheet". R3-2 also passed on main (5/8 run above). So the `web/src/runtime/forms.tsx:91` change has no test that fails on main. The s5 regex (`check_s5_slice2_browser.cjs:204`) accepts "IRCC account" too, so it cannot either.
* Fix: wait for `[data-item-channels]` or the Online row (`waitFor`) before reading. Make a missing IMM 5257 Online row a FAIL: the Visitor visa case does file it Online (the setup step already asserts it). The step must then fail on main.

**Important 3: the changed lock refusal has no test.**
* Where: `api/src/fill-case.ts:464-467`.
* Bug class: untested change (a claim the tests do not prove).
* Evidence: the row requires "a test per change that fails on main". No step locks a copy of an Online form and reads the 409 detail. The new check has none, and no existing suite asserts "Type the answers into …".
* Fix: add an R2 step. Generate a copy of IMM 5257 for a person while it is filed Online, POST its lock, and assert a 409 whose detail contains "Type the answers into the APR Portal from the answer sheet." It fails on main.

**Nit 1: the same "the <account>" wording is written three times, though the contract already has it.**
* Where: `api/src/case-prepare.ts:58` (`portalName`), `api/src/fill-case.ts:466`, and both web fallbacks.
* Bug class: duplicated logic.
* Fix: `contracts/forms.ts:45` `accountSubject` already gives `the ${ACCOUNT_WORDS[a]}`. Use it with the PAPER/null guard, or reuse `releasedAccount` in fill-case.

**Nit 2: the "not the custody documents" half of three steps is now vacuous.**
* Where: `acceptance/C6.4.test.ts:80-83` (8e, 8e2) and `tests/check_ircc_facts_168_324.ts:57-58` (R1-3).
* Bug class: weakened assertion.
* Why: those steps run with both parents, where the custody line is now off for any custody, so they no longer show that adopted or guardian excludes the custody line.
* Fix: run 8e/8e2 and R1-3 with `travels("alone")` (or one_parent).

**Pre-existing 1: two 403 console errors on every officer page.**
* Where: `GET /api/demo/status` returns 403 for the case officer on every officer page I opened (sheet at 400/1024/1440, case page).
* Bug class: role-gated call from a shared shell.
* Why it matters: the console shows "Failed to load resource: 403", which would fail a `JOURNEY_STRICT=1` (LR-125, strict journey run) run. The diff does not touch it. It is for a later row.

## Questions (left-out work, P-582)
* **Child travelling with another adult (not a finding, a reading to confirm).** The custody line now drops for `another_adult`. The literal IMM 5484 sentence supports that, and IMM 5881 itself separates "alone" from "with a person other than their parents". But `samples/sample-rules.json:13` reads the same IMM 5484 sentence as "alone or with a person other than their parents". Please confirm one reading, or mark the another-adult case "Unconfirmed: expert" in conditionPlain.
* The PR's own Questions (IRCC's name for the APR Portal; closing QA-168 and QA-324 in `qa/BUGS.md`) stand.

## Journey test (reviewer role, the one journey score for this check)
I walked it as the case officer on a fresh Visitor visa family case at the head (:4475), headless Chromium, script in the scratchpad.
* J1 (main path): the child's custody line follows who they travel with. Verified via the checklist API by the check, R1-1 to R1-3.
* J2: open the IMM 5257 answer sheet at 400, 1024 and 1440 px. It reads "Type these answers into the APR Portal…" beside "Filed through APR Portal". There is no sideways scroll at any width, axe WCAG 2.2 A/AA finds 0 violations at 1440, and the sheet loads in about 450–500 ms.
* J3: the case page's Online line names the APR Portal. The "How each form is filed" dialog still says "the IRCC account" (Important 1).
* J4 (wrong role): the client opening the sheet URL gets "This page is for the case officer…".

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1–J4 done |
| Next step obvious | 1 | Sheet and Online line link each other |
| Plain words | ½ | Two names on one filing (Important 1) |
| Feedback and state | 1 | Sheet state pill; Online line state |
| Correct data | 1 | Custody lines per IMM 5484 (8/8 at head) |
| Error recovery | ½ | 409 sheet path and lock refusal not walked |
| Accessibility and screen sizes | 1 | axe 0 at 1440; no sideways scroll at 400/1024/1440 |
| Speed | 1 | Sheet about 0.5 s |
| Visual quality | ½ | Not judged beyond layout checks |
| Trust and sources | 1 | Custody line quotes IMM 5484 p. 1 with date |

**Journey score: 8.5/10** (pass, no 0). I could not test a real screen reader or an unaided walk by an intended user (D17/D20 stay with the founder).

**Verdict: Block.** Fix Important 1–3. In this round's REVIEW.md wording the verdict line is Changes: the approach is sound and each Important has a clear fix.

Reviewer: Changes 668685d68c2055ce2d325042d55ffcbbdc99dce4
