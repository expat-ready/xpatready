# Review: QA1321-INVOICE-CASE (PR #7364), round 1

Reviewer: a fresh Claude Code reviewer context (did not build it). Head reviewed: 6a56564fa1a07909b8dfeefdb80146ee7523d180,
`git diff origin/main...6a56564fa1`. Risky PR (money, permissions): REVIEW.md §5 applies. Spec: the backlog row
QA1321-INVOICE-CASE (build cell, "Done when", touch list); bug QA-1321 (qa/BUGS.md:60).

**2 Important, 2 Nit, 0 Pre-existing**

## Runs (isolated copy qa1321r on :4438, AI_LIVE=off, US$0; stopped after; never :4400)
* `tests/check_qa1321_invoice_case.ts 4438 xr_studio_qa1321r`: **27/27 passed**.
* `tests/check_qa1321_invoice_case_browser.ts 4438 xr_studio_qa1321r`: **14/14 passed** (axe 0 serious at 375/1024/1440,
  no sideways scroll, select and button 44 px at 375, keyboard-only save, no page error).
* Not run by me (brief: one copy, these two checks): `check_fo7*`, `check_cp1_portal_pay.ts`, the trust checks, qa's
  GJ10 c8 line, the breaker. The PR body says "in progress" for them (placeholder, not a finding); see Questions.

## Done when, line by line
| Done-when line | Proved by | Fails without the change? |
|---|---|---|
| draft with own-firm case of the invoice's person, line, issue → portal "Pay Invoice INV-…" with amount, Pay opens no-login page | API C1 (3 lines), browser P1, P2 | yes (mutation "create no longer stores the case" 20/26; DraftIn strict refused caseId on main) |
| another firm's case, outside C5 scope, unknown id → the one 404 | API C2 fail, C4 fail (PUT) | yes (mutation: scope check removed 23/26) |
| same firm, other client's case → 422 caseId | API C3 fail, C4 fail | yes (mutation: client check removed 20/26) |
| set case on issued → 409, row unchanged | API C5, browser P4 | partly: without the guard the DB gate answers 500 (25/26); the 409 words are proved |
| draft without a case works as today | API C1 guard (same keys, no to-do) | guard line |
| draft_created and set-case audit lines carry the case | API C1 audit line, C4 (before/after, no line on a no-op) | yes |
| GJ10 c8 (API), check_fo7*, cp1 pay, trust checks unchanged; breaker | not in this run | pending (Questions 1) |
| keyboard only, axe 0 serious, 375/1024/1440 on the picker | browser P1, P5 | yes (P5 fail line plants an unlabelled field) |

## The shared case helper: trust behaviour unchanged (checked by reading)
`case-of-client.ts:32-43` against the removed `trust/service.ts` `caseOf`: same order (scope list, then the
`runtime_case`/`case_client` read scoped by firm, then the party compare); same 404 body (`notFound("case")` =
"No such case in your firm.", code NOT_FOUND, `drafts.ts:54`); same 422 body (`badField` shape, `drafts.ts:51-53`,
field `caseId`, same words). The added `toLowerCase()` on the party is a no-op for trust (`who.id` comes from Prisma, lower
case). `"ALL"` is only reached from a test's own scope. Equivalent; no finding.

## Walls and races (checked)
* C5 / firm walls on the new routes: `setCase` reads scope before the transaction, then `invoiceInScope` before the row
  lock (`drafts.ts:213`), `FOR UPDATE` on the invoice (`:214`), creator-or-`agent/invoice:edit` (`:218`, as addLine),
  issued → 409 before any write (`:220`), case through the shared helper (`:222`). `caseChoices` is 404 outside scope and
  filters by `scope.cases` (`:243-248`). Proved by API C4 fail, C6, C7.
* Issue vs set-case race: both take the invoice row lock; the issued check runs after the lock. No stale read found
  beyond the accepted scope-before-transaction Minor (MODULE.md, Lead 14 on #3321).
* Credit-holding draft: the DB trigger words (`20261119080000_fo7ts_ledgers/migration.sql:425`) match the regex at
  `drafts.ts:227`; API C8 proves 409, never 500.

## Findings

1. **Important: rule 12 / stray files (files outside the row).** `product/screens/fo-7s-money/build/fo7s2-card-*.png`
   (11 files, all overwritten by commit 6a56564fa1, 39-60 KB → 44-87 KB) are FO-7s2's build evidence, not in this row's
   touch list; a regression run re-captured them. Review judgement rule 12: every file in the diff belongs to the row;
   this also replaces another row's approved evidence. Fix: `git checkout origin/main -- <those 11 files>` and push.
2. **Important: P-314 (builders never edit BACKLOG.md), broken rule.** `product/BACKLOG.md:881` (the FO-7s1 row) gains
   the "Case" line (commit cd1a20cce4), while the PR body's Question 2 says BACKLOG.md "is not edited here". P-948 (1)
   is the precedent: the lane undoes its BACKLOG edit and the Lead adds the words. Fix: revert the BACKLOG.md hunk; keep
   the proposed words in Question 2 (they are already there) for the tech lead to add.
3. **Nit: picker / a refusal that vanishes.** `case-picker.tsx:280` re-reads the draft after a failed save; when the
   failure is 409 ISSUED the re-read flips `inv.status` and `detail.tsx:100` unmounts `DraftCase`, taking the
   "The case was not saved" notice with it, so the person sees it flash and the page then shows an issued invoice with
   no case and no word why. (Browser P4 reads the notice before the re-read lands.) Bug class: lost error message.
   Fix: show the refusal outside the unmounting component (for example a page-level notice), or skip the re-read on 409.
4. **Nit: test gap, retainer path.** The build cell says "a retainer draft takes it too"; no line creates a draft with
   `retainerId` and `caseId`. Same code path (`drafts.ts:96` runs for both), so low risk. Fix: one API line in C1.

Fix PR verdict: **root cause** (no route or screen wrote `money_invoice.case_id`; now `create` and `PUT …/case` do, by
the one shared check), not the symptom; `card/pay.ts` and `portal-todos.ts` untouched as the row requires.

## Questions (left-out work, P-582)
1. Suite results, GJ10 c8 (API), the trust checks and the breaker are not in at this head; the tech lead's whole-diff
   read should see them before the label.
2. Visibility follows the case once set (PR body "What could break"): a colleague who saw a party-only draft may lose
   it after a case is put on it. Rule already on main; name it in the hand-over so qa does not log it as new.
3. FO-7s1 part 2 needs the list by party before a draft exists (PR Question 1): an X-row or that row's note.
4. qa's `tests/qa/check_qa_gj10_portal_screens.ts` still has its SQL fallback (qa's file): a qa follow-up to drop it.

Journey-test score: not run as a separate walk (the brief limits this review to one isolated copy and the two named
checks); the scripted browser walk above covers staff pick → issue → client Home → Pay.

Reviewer: Changes 6a56564fa1a07909b8dfeefdb80146ee7523d180

## Round 2 (diff only, REVIEW.md §6): head 2769d4602e70c19ad8b586513d9eac0c7166ef4d
Read: commits e93c18833b, 5863c082bd, 2769d4602e (merge e2fbfc8a24 brings only main) and `git diff origin/main...2769d4602e`.
**0 Important, 0 Nit, 0 Pre-existing** (new).
* Important 1 (another row's screenshots): fixed; the PR diff against main holds no .png.
* Important 2 (P-314, builders never edit BACKLOG.md): fixed; the diff no longer touches `product/BACKLOG.md`.
* Nit 3 (refusal notice vanished): fixed at the root; `case-picker.tsx:49-50` no longer re-reads the page on a refusal.
* Nit 4 (retainer + case line): reason accepted (same `caseOfClient` call before any write; breaker tried both answers).
* Breaker F1: fixed, `case-picker.tsx:38` always sends the PUT (the server writes nothing on the same case). F3: fixed,
  `case-picker.tsx:51` returns focus (`Button` is `forwardRef`, `controls.tsx:35`). The new browser line
  (`check_qa1321_invoice_case_browser.ts:83-89`) would fail on the old code (no "Saved" text).
* Breaker F2 (last write wins) and F4 (case-based visibility): one-line reasons accepted under §5; both Minors follow rules
  on main (draft edits audited before/after, C5 visibility by case) and go to the tech lead as Question 4.
* Suites 51/52 per the PR body; the red FO-7r S8 speed line is untouched code; not rerun by me, the GitHub check decides.

Runs (qa1321r on :4438, AI_LIVE=off, US$0, stopped in the same command): API **27/27**, browser **15/15** (F3/F1 line:
focusBack true, stale save stored the case). Journey-test score: not run separately (diff-only round).

Reviewer: Approve 2769d4602e70c19ad8b586513d9eac0c7166ef4d
