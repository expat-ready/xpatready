# Review: QA-1112, a signing link that no longer works (PR #6880), round 1

Reviewed commit `03509b8dc15bfd83a8657a2ec915ddbd567124c6` (branch `claude/screens-qa1112-dead-link`) against origin/main `e57e8e959a`. Reviewer context: fresh, did not build this. Isolated copy `rev_qa1112` on :4581 (never :4400 or :4571), web rebuilt from this commit.

**1 Important, 3 Nit, 1 Pre-existing**

Screen verdict (screen-review): **Ship after fixes**. Journey score (reviewer, the one score for this check): **8.5 / 10, pass** (`journey-test-reviewer-2026-12-13.md`).

## What I ran
* `tests/check_qa1112_dead_link_browser.ts 4581 xr_studio_rev_qa1112`, run 4 times on this commit: **33/34 (exit 1)**, then 34/34, 34/34, 34/34. The failure was the live-link step (Important 1).
* Mutation: the check run against main's three `public-sign` files (web rebuilt) gave **24/34, exit 1**, failing the same ten steps the PR body lists. Restored afterwards (worktree clean). The builder's fail-first claim holds.
* Every ended state the door can return, checked at 375 px with route stand-ins for the door's answer (copy only; each sentence copied from `api/src/front-office/signing/door.ts:103-108,166,182-184,197`). What each page says:

| State | Main text | Footer |
|---|---|---|
| UPDATED | "This agreement was updated. Please use the latest email." | Reply to firm's email. |
| WITHDRAWN | "…withdrawn by <firm>." | Reply to firm's email. |
| DECLINED | "…declined. Reply to <firm>'s email if that was a mistake." | Reply to firm's email. (Pre-existing 1) |
| SIGNED | "This agreement has been signed." + What to do next: nothing more to do; reply if wrong | none |
| EXPIRED (sign) | "…expired. Ask <firm> to send the agreement again." + "To ask for a new link, reply to <firm>'s email." | none |
| EXPIRED (pay) | "…expired. Ask <firm> how to pay." + "To ask for a new link, reply to <firm>'s email." | none (Nit 1) |
| REPLACED | "…replaced by a newer one. Please use the latest email from <firm>." | Reply to firm's email. |
| USED | "This link has been used: …" + nothing more to do; reply if wrong | none |
| SIGNED after Pay (NOTHING_TO_PAY) | "…signed. There is nothing to pay on this link." + "There is nothing more to do on this link. …" | none (Nit 2) |
| declined-now | `nextStep` returns null for it (`contract.ts:117`), so the page is unchanged from main | Reply to firm's email. |

* Screenshots at 375 and 1440 (the check's own, `product/screens/qa-1112/screenshots/`, git-ignored, refreshed by my last 34/34 run). Not found: an empty header, the heading, why, then "What to do next", with no firm (BR-7 holds). Expired and used: the firm's frame, the heading, the next step, no footer. Nothing sticks out sideways and there is no overlap.

## Findings

**Important 1: the check's live-link step races the page.** `tests/check_qa1112_dead_link_browser.ts:137-139`, plus `open()` at :74. Bug class: flaky test (a race in the check). `open()` waits for the first `[data-sign-state]`, but the waiting view sets `data-sign-state="waiting"` while its step is still "resume" and shows a loading row (`sign-page.tsx:148,162`). The step then counts "Send me a code" at once with `.count()`, and that is 0 while the resume probe is still running. On this commit it failed 1 of 4 runs on a correct build: `FAIL QA-1112 fail: a live link shows the signing steps…`, "33/34 passed", exit 1. The Done-when line is "the check passes", and the PR body's "34/34" was one lucky run. Fix: at :137, before reading `words` or counting, add `await p.getByRole("button", { name: "Send me a code" }).waitFor({ timeout: 30_000 })`, then run the check at least 3 times.

**Nit 1: the pay-expired next step does not match its sentence.** `contract.ts:116`. Bug class: copy mismatch. The door says "Ask <firm> how to pay." and the next step says "To ask for a new link, reply…". The state is the same EXPIRED, so `nextStep` cannot tell the two apart. Fix: one wording that fits both, for example "Reply to <firm>'s email to ask for a new link or how to go on." Or let the door's code (`LINK_EXPIRED` or the pay message) choose the wording.

**Nit 2: "nothing … on this link" said twice after a Pay that finds nothing to pay.** The door's NOTHING_TO_PAY detail ("There is nothing to pay on this link.", `door.ts:197`) arrives as state SIGNED, and `contract.ts:117` adds "There is nothing more to do on this link." Bug class: repeated copy. Fix: for SIGNED, use only "If something looks wrong, reply to <firm>'s email.", or drop the door's second sentence for the page.

**Nit 3: the SIGNED branch of `nextStep` has no test.** `contract.ts:117` (`case "SIGNED"`). The check covers USED only (`check_…:124-133`). It is the same branch, so the risk is low, but the PR body claims "Used or signed links". Bug class: claim not tested. Fix: one more `link("S", { signed: true })` with no bound invoice (the door answers SIGNED), asserting the next step and that there is no footer.

**Pre-existing 1: DECLINED says the reply line twice.** The door's sentence already ends "Reply to <firm>'s email if that was a mistake." (`door.ts:104`), and the footer repeats it. This PR deliberately leaves declined on the footer (`contract.ts:114`), so the repeat is main's. For a later row: pass `reply={false}` for DECLINED, or drop the door's clause.

## Questions (left-out work, REVIEW §1)
* The not-found header stays empty. BR-7 (name no firm on a not-found link) requires that; the builder notes it. The 20 px heading is QA-1110's. Neither is a finding here.

## Standards and BIC (client link scope, the changed states)
* EXPERIENCE §2.10 [M] (errors say what happened and how to fix it): **met** for not-found, expired, used and signed. Every one says what happened and gives one way forward.
* BIC-13 (errors say what and how to fix): **Met**. One reason and one way forward on each state; the input part does not apply (there is no field).
* BIC-18 (states drawn and teaching): **Met**. Each ended state teaches the next step; loading uses a skeleton.
* Accessibility: focus starts on the h1, and "What to do next" is an h2 under it. axe-core (WCAG 2.2 AA) found nothing serious or critical at 375 and 1440 for unknown, expired and used. There is nothing to press, so the keyboard path is just reading. Not checked: a real screen reader, and 1024 px or 200 % zoom (the layout is one column, max-w-2xl).
* Root cause or symptom: **root cause**. The page itself now draws a way forward for every link that ends it. The door's sentences are unchanged (BR-6: the page shows the door's words).
* SQL stand-ins: honest and said in the header (`check_…:10-12`). Expired is status EXPIRED with expires_at in the past, as the expiry job leaves it. Used is a signed signer with a bound draft invoice, which `notPayable` reads as USED (`client-money/card/pay.ts:218`). Real USED means paid, but the page draws the same state either way. The `money_payment_settings` insert (:61) is not needed on that path; it does no harm.
* Code: `SignFrame`'s `reply` defaults to true, so every other caller is unchanged. `Said` keeps the firm in `<bdi>` inside the next step. No schema, auth or money change, so this is not a risky PR (REVIEW §5).

## Could not check
A real screen reader; an intended client's unaided walk (D17 and D20 stay with the founder); the pay-expired, NOTHING_TO_PAY and DECLINED pages through the real door (I checked them with route stand-ins, copy only); `run-suites.sh --changed` (the PR body says "running").

Reviewer: Changes 03509b8dc15bfd83a8657a2ec915ddbd567124c6

## Round 2 (diff only: `03509b8dc1..fff845e059`, app and test change in 46587be7d0)

**0 Important, 1 Nit, 0 Pre-existing** (new in this diff; round 1's Pre-existing 1 is still open, as on main)

What I ran: a scratch git worktree at `fff845e0596f352178599d2eacce2674b564cc53`, never this checkout, with web rebuilt there. Isolated copy `rev_qa1112` on :4581 with `PLATFORM_IDENTITY=local`, stopped afterwards.
* `check_qa1112_dead_link_browser.ts`, 3 runs: **38/38, 38/38, 38/38**, exit 0 each. A fourth run after the mutation restore also gave 38/38.
* Mutation, done in the worktree: the round 2 check against round 1's `contract.ts` gives **32/38, exit 1**. It fails the not-found next step (×3), the expired next step and both pay-expired (break M1) steps. That matches the builder's claim.

Round 1 findings:
* **Important 1 (flaky live-link step): fixed.** `check_…:169-172` now waits for "Send me a code" before reading the page, which removes the race's cause. I saw 4 clean runs out of 4.
* **Nit 1 (pay-expired mismatch): fixed.** `contract.ts:121`: "To ask, reply to <firm>'s email." fits both door sentences. A pass and a fail step (`check_…:151-157`) use a real issued invoice through `InvoiceMoney.issue`, an honest stand-in that is said in the header. Both fail on round 1's wording.
* **Nit 2 (repeated "nothing … on this link"): fixed.** `contract.ts:122`. The test does not pin it (the used step checks only the reply sentence), which is acceptable for a Nit.
* **Nit 3 (SIGNED untested): fixed.** `check_…:160-165`. A signed link with no invoice must answer SIGNED: the payment settings now exist for the firm and the new person has no invoice, so `firstPayable` returns none.
* **Pre-existing 1 (DECLINED says the reply line twice):** left for a later row, as agreed.

New in this diff:
* **Nit R2-1 (copy, mixed message): the not-found next step points back to the email that carried the broken link.** `contract.ts:113` says "Open the most recent email that sent you this link and use the link in it." The line above it says a newer email may have replaced this link; in that case the email that sent this link is the old one. Fix (keeps BR-7, no firm name): "Open the most recent email that sent you a signing link and use the link in it. …" Not blocking.

Copy read through the door (check output): pay-expired is "This link has expired. Ask <firm> how to pay." followed by "What to do next: To ask, reply to <firm>'s email." Signed is "This agreement has been signed." followed by "If something looks wrong, reply to <firm>'s email." Neither repeats the reply line, and there is nothing to press on either page.

Journey score unchanged at 8.5/10. Its plain-words half point now rests only on Nit R2-1.

Reviewer: Approve fff845e0596f352178599d2eacce2674b564cc53
Reviewer: Approve 08dd17786fbb194963d6aa52d06112261dcbef6a (records-only diff since fff845e059)
