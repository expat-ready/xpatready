# FO-11u concept review, fresh reviewer (REVIEW.md §6, after the round limit; records-only PR)

**1 Important, 2 Nit, 0 Pre-existing**

Reviewed: PR #5708, branch `claude/stoic-ritchie-pk3fcv`, head `5ff26ef6841fab753a7c2980190ccc4661f11036`, the whole of `git diff origin/main...5ff26ef684` (`concept.md`, `design/fo11u-boards.html`, `review-concept-r1.md`, `review-concept-r2.md`, `qa/reviews/claude-stoic-ritchie-pk3fcv.pr-body.md`), with the whole head copies of `concept.md`, the boards and `challenge.md` (merged on main in #5702) for context. This context wrote neither the concept, the challenge nor rounds 1 and 2. Paths are under `prototype/studio/` unless they start with `product/` or `screens/`. L-11i means `origin/claude/runtime-wa-inbound` at `7562815afc`.

**Journey test (skill journey-test, reviewer role): not run, no score.** The PR is a concept and its boards; nothing is built, so there is no screen to walk on the builder's ports. The journey score belongs to the build PR's review.

**Risky PR (REVIEW.md §5):** no (no code, schema, permission, CI or merge-rule change; BR-1 names a key already seeded).

## Checks

| Check | Evidence | Result |
|---|---|---|
| Values sourced | `ports/consent.ts:154` `Text(4000)`; `migration.sql:787-788` OWNER and ADMIN hold `agent/integration-whatsapp:manage`; `web-form-settings.ts:122-123` (no screen sets a wording); `lead-page.tsx:13-14` (`agent/prospect:edit`), `:48` `PhoneRow`; `prospect-page.tsx:142` `p.leadId` link; `platform/account-sections.ts:25` "Automatic messages"; `front-office/routes.tsx` exists and already hosts `/account/*` pages; `platform/messages/contract.ts:35` `CHANNEL.WHATSAPP`; `card-payments/section.tsx:63` "Confirm it's you" / "… opens after you sign in" (S7's copy follows it); L-11i `webhook.ts:192-195` suppress then withdraw, `:177-178` `personId` null unless exactly one person has the number; L-11i `routes.ts:52` `people/:id/whatsapp` (so `…/whatsapp/contact` does not clash) | All match. Meta billing and the US line: Sample, "Unconfirmed: no counsel". Phone numbers are 555-01xx. |
| No personal names | Roles only (the Owner, the front desk), "Client A", sample firms "Maple Immigration Services" and "Northwind Consulting Ltd." | Met |
| Within FO-11 or asked | BACKLOG FO-11 Touch (`product/BACKLOG.md:334`): "new files under `web/src/modules/front-office/whatsapp/` (connect panel, opt-in tick text, channel choice)". concept.md:11 names the four one-line edits outside it and the Templates and person-section reading; question 2 (b) (concept.md:48) and §9 (concept.md:55) ask the tech lead | Met (asked, recommendation first) |
| PR body questions = concept §7, at most three | pr-body.md:34-36 vs concept.md:47-49: same three, same recommendations (two for the tech lead, one for the founder) | Met |
| PR body review findings accurate | pr-body.md:28-31: challenge, round 1 and round 2 each answered once; round-2 Nits 1-3 are fixed at head (concept.md:44 "question 2", :52 "question 3"; boards:128 "this number replied STOP") | Accurate except the round-1 I2 line: see I1 |
| Concept and boards agree | BR-1 to BR-11 vs S1-S7 and the Part 2 board: reasons and their order (boards:130), 409 words (boards:101), step-up (boards:107,158), company and read-only states (boards:165-166), STOP wording (boards:128,164) | Agree, except S6: see I1 |

## Findings

### Important

**I1. Board S6 (375 px) still draws the part-2 Email/WhatsApp choice on the part-1 person section** (bug class: board contradicts concept; on this fix PR, a symptom fix: round-1 I2's radios were removed from S4 only). `design/fo11u-boards.html:182` draws `<input type="radio" checked> Email` and a disabled `WhatsApp` radio in "How we contact Client A". The concept puts that choice in part 2 only, with L-11a PR 3 (concept.md:23 BR-10, :27 "the Email/WhatsApp choice in part 2", :44 §6b), and the challenge's M5 removed it from this build because no route serves it before PR 3 (a stubbed radio is scaffolding standing in for a capability, P-33). A builder porting S6, the board for the 375 px check in the §6 test, would ship that stub, the same risk round 1's I2 named. It also makes the PR body's claim inaccurate: pr-body.md:4 and :30 and concept.md:52 say I2 is fixed ("S4 without the choice"), and the Done when (pr-body.md:18) says "the boards draw every state named", while one board still draws a state the concept excludes.
*Fix:* in boards:182 delete the two radio labels so S6 matches S4 (state line plus "Record WhatsApp opt-in"); no other change needed. *Needed for the proof.*

### Nit (at most 3)

* **N1** BR-6 now says the STOP reason disappears "once the phone is changed to a new number" (concept.md:19), but that person still carries L-11i's STOP withdrawal (`webhook.ts:193-194`, `via: "STOP"`), and none of BR-6's six reasons fits: "stopped by staff" would be wrong, "no opt-in yet" would be untrue. The contract already returns `stopped{at, via: STOP|STAFF}` (concept.md:40). Fix: add the state to BR-6 and to S7, e.g. "WhatsApp is off for Client A: opted out by replying STOP on <date> from an earlier number." with Record offered (BR-8 already allows it once the gate passes) (bug class: unworded state).
* **N2** The Explainer (pr-body.md:4) says "The review itself is added (`review-concept-r1.md`)", but the diff adds `review-concept-r2.md` too. Fix: "The reviews are added (`review-concept-r1.md`, `review-concept-r2.md`)" (bug class: stale record).

### Pre-existing
None.

## What is sound
The r2.1 changes answer round 1 and round 2 everywhere else. The touch-list ask is explicit and recommended. The questions fold to three. "Edit the phone" has a real target (the prospect's `leadId` to the lead's Phone row, plain text without a lead). The STOP state follows the number's suppression, which is what L-11i writes. S7 draws every state the concept names, and the part-2 choice has its own board.

## Questions
None new. Concept §7's three questions stand.

Verdict: Changes 5ff26ef6841fab753a7c2980190ccc4661f11036
