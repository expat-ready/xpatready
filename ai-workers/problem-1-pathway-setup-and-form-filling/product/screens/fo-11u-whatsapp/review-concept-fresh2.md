# FO-11u concept review, second fresh reviewer (REVIEW.md §6, whole head; records-only PR)

**0 Important, 2 Nit, 0 Pre-existing**

Reviewed: PR #5708, branch `claude/stoic-ritchie-pk3fcv`, head `84200a9a5b6ad506eba832aa86d8b5ac5192d318`, the whole of `git diff origin/main...84200a9a5b` (`concept.md`, `design/fo11u-boards.html`, `review-concept-r1.md`, `-r2.md`, `-fresh.md`, `qa/reviews/claude-stoic-ritchie-pk3fcv.pr-body.md`), with the merged concept and `challenge.md` on main for context. This context wrote none of the concept, the challenge or the earlier reviews. Paths are under `prototype/studio/` unless they start with `product/` or `screens/`. L-11i means `origin/claude/runtime-wa-inbound`.

**Journey test (skill journey-test, reviewer role): not run, no score.** Concept and boards only; nothing is built to walk on the builder's ports. The journey score belongs to the build PR's review.

**Risky PR (REVIEW.md §5):** no (records only: no code, schema, permission, CI or merge-rule change).

## Checks

| Check | Evidence | Result |
|---|---|---|
| Email/WhatsApp choice only on the Part 2 board | `grep -n radio fo11u-boards.html` at head: one hit, boards:174 (the "Part 2 (with L-11a PR 3)" board). S4 (boards:121-130), S6 at 375 px (boards:183) and S7 (boards:161-167) draw the state line and buttons only | Met (the earlier fresh review's I1 is fixed) |
| Concept and boards agree | BR-1 to BR-11 against S1-S7 and Part 2: 409 words (boards:101), step-up (boards:107,158), STOP wording "this number replied STOP" (boards:128,164 = concept.md:19,21), STOP from an earlier number with Record offered (boards:165 = concept.md:19), company and read-only (boards:166-167 = BR-9), "Edit the phone" target (boards:143,161 = concept.md:19), 161 of 4,000 characters (boards:86) | Agree, except the order note in S4: Nit 1 |
| PR body questions = concept §7, at most three | pr-body.md:35-37 against concept.md:47-49: the same three, the same recommendations (two for the tech lead, one for the founder) | Met |
| PR body review findings accurate | pr-body.md:28-32: challenge, round 1, round 2 and the fresh review each answered once; checked at head: fresh I1 (boards:183, no radios), N1 (concept.md:19 and boards:165), N2 (pr-body.md:4 names the three review files); round-2 Nits (concept.md:44 "question 2", :52 "question 3", boards:128) | Accurate |
| Values sourced | `ports/consent.ts:154` `Text(4000)`; `migration.sql:787-788` OWNER and ADMIN hold `agent/integration-whatsapp:manage`; `web-form-settings.ts:122-123` no screen sets a wording; `lead-page.tsx:48` `PhoneRow` (Edit, "Fix number"); `prospect-page.tsx:142` the `p.leadId` link; `account-sections.ts:25` "Automatic messages"; `front-office/routes.tsx` exists; L-11i `webhook.ts:192-195` suppress the number then withdraw the person's consent, `:177-178` `personId` only when exactly one person has the number (so the shared-number wording in BR-6 holds) | All match. Meta billing and the US line are Sample, "Unconfirmed: no counsel" (boards:70); numbers are 555-01xx |
| No personal names | Roles (the Owner, the front desk), "Client A", sample firms "Maple Immigration Services", "Northwind Consulting Ltd." | Met |
| Within FO-11 or asked | `product/BACKLOG.md:334` FO-11 Touch: new files under `web/src/modules/front-office/whatsapp/`. concept.md:11 names the four one-line edits outside it; question 2 (b) (concept.md:48) and §9 (concept.md:55) ask the tech lead's OK, recommendation first | Met |

## Findings

### Important
None.

### Nit (at most 3)

* **N1** Board S4's order note (boards:130) lists six reasons, "not connected · no WhatsApp number (Edit the phone) · STOP · no wording yet · no opt-in yet · stopped by staff", but BR-6 (concept.md:19) now has seven: the last is "opted out by replying STOP on <date> from an earlier number" (bug class: board and concept disagree). Fix: append "· STOP from an earlier number" to the note at boards:130.
* **N2** The planned test (concept.md:41) gives BR-8's fail case as "after a STOP reply no Record button", which is now false for the earlier-number state BR-6 added (Record is offered, boards:165) (bug class: test plan misses a new state). Fix: in §6, BR-8 reads "after a STOP reply on the current number no Record button / after the phone changed to a new number, Record is offered with the earlier-number reason".

### Pre-existing
None.

## What is sound
The fixes from round 1, round 2 and the first fresh review are all in at head. Only the Part 2 board draws the Email/WhatsApp choice. The STOP states follow the number's suppression, which is what L-11i writes. The touch-list ask is explicit. The questions fold to three and match the PR body.

## Questions
None new. Concept §7's three questions stand.

Verdict: Approve 84200a9a5b6ad506eba832aa86d8b5ac5192d318
