Title: runtime: R1.52 PF-19mi-2b — mailbox reply checks record visibility, refuses +tag suppressed addresses, review leftovers

**PF-19mi-2b (R1.52 connected mailbox, map row 52), runtime lane, from Lead 48's answers of 7 Dec 13:2x IST to #5612's four questions.** #5612 (PF-19mi part 2, email out from the connected mailbox) has merged, so by the Lead's instruction this PR opens row PF-19mi-2b and holds the two must-fixes and the review's leftover small fixes. Live AI off, fake provider only, US$0. Committed locally while the P-936 hold is on; pushed when the hold lifts.

## Row PF-19mi-2b (opened here, Lead 48)
| Row | Area | What | Done when | Notes |
|---|---|---|---|---|
| PF-19mi-2b | runtime (platform messages: mailbox send hardening) | (1) The reply route checks that the person may see the record the email is filed to (Lead 48, question 2: must-fix). (2) A `+tag` form of a suppressed address is refused on a mailbox send (Lead 48, question 3: must-fix). (3) #5612's leftovers: review Nit A (header lines over 998), Nit B (a repeat answers the wrong Cc), break m10 (a queued reply lost after a reconnect), m11 (removeCc too short for a big email), m12 (the 409 promises a reconnect that cannot work). | `tests/check_pf19mi_inbound.ts` passes a pass and a fail for each (V1, V2, T1-T3, B1, M10, M11, M12, N1) and ci is green. | **Source:** AG-10-9, AG-10-62 rule 3, AG-10-69, AG-2-64; P-584 (3) · **waits on:** PF-19mi part 2 (#5612, merged) · question 1 (PF-18n owner notification) is the PF-19mi part 3 lane's, not here · reviewer + breaker (a permission change) · **size:** 1 PR |

## Scope (stated before building)
* **Visibility (question 2).** A filed email is answered only by someone who may see its record, by that record's module's own rule: `MailMatcher` gains `visible(viewer, record)`; the front office answers with the rule its lead and prospect reads already use (`sales/common.ts` `visibilityOf`/`sees`: a lead to all with view.all and "everyone sees all", its owner, or an unassigned one with view.all or assign, an owner no longer active counted as none; a prospect to all with view.all and "everyone sees all", else its owner). Not visible → the one 404 "No such email." (nothing written). A record kind no module answers for (a case, until the case side registers its matcher) is seen by no one. Not asked in the person's **own** mailbox (see Deviations).
* **+tag (question 3).** A mailbox send also asks the suppression list about the To's and each Cc's form without the `+tag` (`supp+1@x` is checked as `supp@x`), at write and again in the worker. Only mailbox sends: every other sender keeps the consent store's exact match (see Questions).
* **Leftovers.** Nit A: the To and Cc header lines are folded one address a line, and a Message-ID is at most 985 characters, so "In-Reply-To: " plus the id stays within 998. Nit B: a repeat with the same key answers the To and Cc of the stored message (read back from its file, checked against its hash), never the repeat's own request. m10: the worker sends from the live row of the same address and owner when the stored row was disconnected and reconnected (`liveMailbox`, shared with the route). m11: `removeCc` takes up to 1,000 addresses (500 To + 500 Cc a synced email can hold). m12: when the address is now another live mailbox's, the 409 says so (MAILBOX_ADDRESS_ELSEWHERE) instead of "Connect it again", naming no one.
* Not here: the PF-18n notification (PF-19mi part 3 lane), screens (PF-19ms), no schema change, no new package.

## Merge of main (7 Dec, #5716 had a conflict)
PF-19ms part 1 (adefb23972, on main) added its own `MailMatcher.visible(viewer, records[])` (labels for the records the viewer may open, by the same rule: the show key, own-versus-all, an inactive lead owner counted as none) and one `MailMatchRegistry` in `features/platform-mailbox.ts`. The merge keeps main's port, contract, fake and front-office matcher, drops this PR's single-record `visible`, its contract case and its `sales/common.ts` type change, and the reply route asks main's `visible` for its one record (404 unless exactly that record comes back), through main's one registry. Tests V3 and V4 now call the list form; all of this PR's other changes stay as approved.

## Plan
1. `ports/mail-match.ts`: `MailViewer`, `MailMatcher.visible`; the fake takes `hidden` ids; the contract gains "visible: never for a record that is not its own or does not exist".
2. `front-office/mail-match/matcher.ts` `visible`; `sales/common.ts` `visibilityOf`/`sees` take only the context fields they read (type only).
3. `channels/mailbox/reply.ts`: the visibility check before the mailbox check; `liveMailbox`; MAILBOX_ADDRESS_ELSEWHERE; removeCc 1,000; a repeat answers `storedRecipients`. `features/platform-messages.ts` gives MailboxReplies a registry with the front office's matcher.
4. `ports/messages.ts` `mailboxGateAddresses`/`untaggedAddress`; `send/messages.ts` uses them at write and in the worker, and adds `storedRecipients`.
5. `channels/mailbox/adapter.ts` `liveMailbox`; `mailbox/gmail.ts` folds To and Cc; `ports/mailbox.ts` caps `MessageIdHeader` at 985.
6. Tests in `tests/check_pf19mi_inbound.ts`, mutations, the touched files' suites, review.

## Explainer
Before this, anyone with the send key could answer any filed email in a firm mailbox by its id, even one filed to a prospect they cannot open, and the answer showed that prospect's outside addresses. Now the reply asks the record's own module "may this person see it?", the same question the prospect and lead screens ask. And a person on the do-not-email list could still be reached at `name+anything@` on a reply from a mailbox; now that form is caught too. The rest make long headers safe, keep a queued reply alive through a reconnect, and make two answers truthful.

## Done when; stop after 3 tries on the same test
Done when: `tests/check_pf19mi_inbound.ts` passes a pass and a fail for each line below (fake provider; Gmail by a stub fetch), and ci is green.
* Visibility: **V3** fail/pass (an email filed to a lead someone else owns → 404 even with assign; without `agent/prospect:show` → 404 even to its owner, nothing written; the owner answers it; once the owner is deactivated, answered with assign, still 404 without assign or view.all); **V4** (the real matcher: an existing lead and prospect visible with view.all; a missing one, or another firm's, not); **V1** fail/pass (the send key without sight of the email's prospect → 404, nothing written; with `agent/prospect:view.all`, everyone-sees-all on, it is answered); **V2** fail (an email filed to a kind no module answers for → 404 even to an Admin; the owner's own mailbox is not asked: S3 own passes on a prospect they do not own).
* +tag: **T1** fail/pass (`supp+1@` on Cc, or `SUPP+news@` as the To, of a suppressed `supp@` → SUPPRESSED: COMPLAINT, nothing sent; `supply+1@` is sent); **T2** fail (a +tag Cc whose plain address is suppressed after the write is stopped by the worker); **T3** pass/fail (the addresses asked; no tag, or a leading +, adds nothing).
* Leftovers: **B1** (a repeat with a Cc removed answers the stored Cc), **M10** (queued, disconnected, reconnected → sent once from the live row), **M11** (removeCc 1,000 taken, 1,001 refused), **M12** (no live row → "Connect it again"; the address now another mailbox's → MAILBOX_ADDRESS_ELSEWHERE, no promise, no name), **N1** (50 long Cc folded, every line ≤ 998; a 985-character Message-ID taken, 986 refused).

Mutation: reply.ts the record-visibility check removed -> V1 "the send key without sight of the email's prospect → 404" and V2 fail (run: FAIL)
Mutation: ports/messages.ts the +tag-free forms removed from mailboxGateAddresses -> T1, T2 and T3 fail (run: FAIL)
Mutation: adapter.ts liveMailbox replaced by the stored row only -> M10 "queued, then disconnected and reconnected → sent once" fails (run: FAIL)
Mutation: matcher.ts the lead rule replaced by `return true` -> both V3 lines fail (run: FAIL; the reviewer's own mutation on 5f35f3dc0d passed, so V3 was added)
Mutation: reply.ts the stored-recipients answer on a repeat removed -> B1 fails (run: FAIL)
Mutation: reply.ts the address-elsewhere 409 removed -> M12 fails (run: FAIL)
Mutation: gmail.ts the Cc folding removed -> N1 fails (run: FAIL)

## Checks
* `tsx studio/tests/check_pf19mi_inbound.ts`: 105 passed, 0 failed (exit 0) after review round 1; part 2's 90 pass, PF-19mi-2b adds 15 (one is the contract's new case, run twice).
* `run-suites.sh --only` (the suites of the touched files; `--changed` picks all on `ports/messages.ts`, a shared contract): check_pf19b_sending 42, check_pf19b_mail 29, check_pf19b2_ses 46, check_pf19b3_delivery 24, check_pf19mc_connect 83, check_pf19m_mailbox_schema 52, check_pf19p_platform_mail 68, check_pf19r_senders 27, check_pf19r_every_sender 23, check_pf21rs_r0 24, check_pf28_inputs 51/51, check_pf23m_log_calls 15, check_pff3_gate 57, check_features_registry 27, check_fo3a2_feed 26: all PASS (exit 0).
* eslint on the touched files: nothing new (the one finding left, `ports/mail-match.ts:81` no-control-regex, is on main as it is).
* `graph.mjs --check`: exit 0. count-any: 413, the same as the base.
* `typecheck.mjs` (CI's step): PASS, no new type errors (api 15 known, web 0), on 5f35f3dc0d.

## Review
Round 1 on 5f35f3dc0d (`product/screens/R1.52/review-pf19mi-2b.md`, `break-report-pf19mi-2b.md`): **reviewer Changes** (1 Important, 2 Nit), **breaker pass** (no Blocker or Major; 3 Minors). Each answered once:
* Review Important (the lead half of `visible` untested; `return true` passed the suite): fixed in eb9b27891b, tests V3 and V4 on the real front-office matcher; the mutation now fails.
* Review Nit 1 / break m1 (`visible` skips `agent/prospect:show`, the reads' route key): fixed in eb9b27891b (`visible` asks it; V3 fail line).
* Review Nit 2 (placeholders in this body): filled here.
* Break m2 (compose still says "Connect it again" when the address is now another mailbox's): fixed in the commit after eb9b27891b (compose passes the address; M12 line extended).
* Break m3 (a suppressed `tagged+news@` does not cover `tagged@`): not changed; outside the Done when and the Lead's ruling (the tag is stripped from the address sent to). Added to question 1.
Round 2 (diff only, 5f35f3dc0d..59e0e3519a; the same file's "Round 2"): **reviewer Approve 59e0e3519a** (0 Important, 1 Nit). Every round-1 finding confirmed fixed, with the reviewer's own mutations (lead rule `true`, show check removed, inactive owner kept, compose without the address) each failing a test.
* Round 2 Nit (compose now gets the reply's MAILBOX_ADDRESS_ELSEWHERE words, "The address this email came to …", wrong for a new email): not changed here, so the approved code stays as reviewed; compose has no route yet. Proposed with question 1's row: word it for both routes.

## Deviations (said, not silent)
* The visibility check is not asked in the person's **own** mailbox: the email came to them and is in their mailbox already, so the reply shows nothing they do not hold, and refusing it would stop someone answering their own mail. Every other email (a firm mailbox's; a colleague's, which is 403 anyway) is checked, and checked before the colleague answer, so a record the person cannot see is a plain 404.
* The +tag rule is applied to mailbox sends only (the To and every Cc), as the Lead's answer names Cc; the consent store's exact match for every other sender is unchanged (question below).

## Questions
1. **Question for the tech lead:** apply the +tag-free check to every sender, and also strip the tag from the suppression list's own entries (break m3: a suppressed `tagged+news@` does not stop `tagged@`), (the consent store's `allows`, so the platform address, bulk and every module get it), not only mailbox sends? Recommendation: yes, as its own row, since it changes every sender's gate and needs its own suites run.
2. **Question for the tech lead (the reviewer's):** a reply to an email filed to a case is a 404 for everyone until the case side registers its matcher in `features/platform-messages.ts` (fail-closed). Recommendation: a one-line note on the case side's mail-match row so it is registered when cases file email.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-19mi only; no PF-19mi-2b row before this), origin/main at da282c49d3 (`reply.ts` had no visibility check, `ccGate` matched exactly, `MailMatcher` had no `visible`), `qa/BUGS.md` (nothing on mailbox reply); open PRs not listed from this copy (P-936 hold: no GitHub reads while committing locally). none
Reviewer: Approve 59e0e3519a21d5567279e5bc8f2d29bcf7ed4fef
(Staged for the Lead to check and post, P-911: the Opus reviewer's round 2, diff 5f35f3dc0d..59e0e3519a, Approve with 1 Nit; the breaker's round 1 on 5f35f3dc0d: pass, its m1 and m2 fixed in that diff. Every commit after 59e0e3519a is records only: this body and the review files.)
Docs read: none (no new library API: Prisma, zod and Nest as across `api/src`).
Breaker: yes (a permission change: who may answer a filed email).
Cost: US$0 (no model call; live AI off).
On the demo: nothing visible (no screen; the reply route needs PF-19ms PR 1's sync binding to have filed email).
Card unchanged: the row's items are in `api/src/platform/MODULE.rows/PF-19mi-2b.md` (the front office's row file left with the merge: no front-office change remains).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxHY1TojAZinkf2twz
