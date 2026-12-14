**QA1112-DEAD-LINK (screens lane; QA-1112 logged by qa milestone M3-UI lane 1, #c63e4767fa).** PL-13, the client's signing page (/sign/:token, front office, public). No schema, no migration, no shared contract.

## Explainer
What changed: when a client opens a signing link that no longer works, the page now says what may have happened and what to do next, inside the signing page's own frame. Unknown, mistyped, cut-short or malformed links: "This link does not work." then "The link may be mistyped or cut short, or a newer email may have replaced it." and, under "What to do next", "Open the most recent email that sent you this link and use the link in it. If that link does not work either, reply to that email and ask for a new link." (no firm named, BR-7). Expired links: the door's sentence ("Ask <firm> to send the agreement again." before signing, "Ask <firm> how to pay." on the Pay step), then "To ask, reply to <firm>'s email." Used or signed links: the door's sentence, then "If something looks wrong, reply to <firm>'s email."
Why: QA-1112 (Bug · Major; EXPERIENCE §2.10 [M], BIC-13, BIC-18): a broken link showed only "This link does not work.", with no reason and no next step, a dead end.
What could break: the ended and not-found states of the signing page only. Where the new next step already says to reply to the firm (expired, used, signed), the frame's "Reply to <firm>'s email." footer is not shown, so the line is said once; every other state keeps the footer as before.

## What and why
* `web/src/modules/front-office/public-sign/contract.ts`: the page's own words (Sample): `NOT_WORK_WHY`, `NOT_WORK_NEXT`, and `nextStep(state, firm)` (EXPIRED, one wording for both door sentences; USED and SIGNED; null for the states whose door sentence already says what to do: updated, declined, replaced, withdrawn keeps the footer).
* `web/src/modules/front-office/public-sign/sign-page.tsx`: `Plain` shows an optional why line and a "What to do next" block under the heading (focus still starts on the heading); the not-found and ended views pass them.
* `web/src/modules/front-office/public-sign/frame.tsx`: `SignFrame` takes `reply` (default true); false hides the footer when the next step carries it.
* `tests/check_qa1112_dead_link_browser.ts` (new): the browser check below.
* `web/src/MODULE.rows/QA1112-DEAD-LINK.md`: the module card's Tests line. `qa/built/QA-1112.md`: one line.

## Plan
1. Duplicate check. 2. Page words and the next-step block. 3. A browser check for unknown, tampered, malformed, expired and used links, plus a live link as the fail side. 4. Fail-first on main's page. 5. Neighbour checks, walk, reviewer.

## Done when; stop after 3 tries
"Show the client a clear page that says what happened and gives a way forward (ask the firm for a new link), inside the client link's own frame. A browser check covers expired, used and unknown links. Done when the check passes and the reviewer approves. One PR. Stop after 3 tries."
* `tests/check_qa1112_dead_link_browser.ts` on a fresh isolated copy (screens_qa1112, :4571): round 1 head 34/34; round 2 head 46587be7d0 38/38, exit 0, three runs in a row (review I1 was a race in the live-link step), and 38/38 again on a copy with local sign-in. Two runs before round 1 stopped in setup on the database's own rules, fixed by writing the stand-ins as check_fo6cs and check_fo6j do.
* Each state: a pass (what happened, the next step, focus on the heading, the firm's frame or none) and a fail (nothing to press, no personal data, the reply line said once; BR-7 no firm on not-found); a live link shows none of the dead-link words and keeps its footer. axe-core (WCAG 2.2 AA) 0 serious or critical, no sideways scroll, at 375 and 1440 for unknown, expired and used.
* Expired is checked twice: before signing, and on the Pay step (signed, an issued CAD 120.00 invoice due, through client money's `InvoiceMoney.issue`; break M1). A signed link with nothing to pay is checked too (review nit 3).
* Reviewer approval: round 1 Changes; round 2 Approve fff845e059 (reviewer and breaker; below).

Mutation: this branch's check against main's three `public-sign` files (web rebuilt, same copy): 24/34, exit 1; FAIL on the why line and the next step for unknown, tampered and malformed, the next step for expired and used, and the "reply line said once" step for both; restored, 34/34. Round 2: the round 2 check against round 1's `contract.ts`: 32/38, exit 1; FAIL on both break-M1 steps, the not-found next step (x3) and the expired next step; restored, 38/38.

## Checks and results
* Neighbours on the same copy, fixed build (round 1 and again at round 2's head): `check_fo6cs_signing_page_browser.ts` 86/86, exit 0; `check_ir7_client_brand_browser.ts` 35/35, exit 0.
* `tsc --noEmit` (web) clean; eslint on the changed files clean; `graph.mjs --check` exit 0; `count-any` 413 = 413.
* `run-suites.sh --changed`: selects every suite (the web files are shared by the browser suites); per `/next` §4 the touched files' suites ran here (above: check_qa1112, check_fo6cs, check_ir7, each exit 0) and the PR's GitHub check runs the rest. The local ALL run was stopped at the "b" suites (no failure before then).
* Screenshots (git-ignored, on the lane's copy): `product/screens/qa-1112/screenshots/{unknown,expired,used}-{375,1440}.png`.

## Review rounds
Round 1 on 03509b8dc1 (`screens/qa-1112/review.md`, `break-report.md`):
* Breaker M1 (Major): an expired Pay-step link said "To ask for a new link…" under "Ask <firm> how to pay." Fixed in 46587be7d0 (one wording for both: "To ask, reply to <firm>'s email."), with a pass and a fail step that fail on round 1's wording.
* Reviewer I1 (Important): the live-link step could read the page while it still resumed (1 run in 4). Fixed in 46587be7d0 (waits for "Send me a code"); three runs 38/38.
* Reviewer nit 1: the same as M1, fixed. Nit 2: USED and SIGNED now say only whom to reply to, fixed. Nit 3: SIGNED tested, fixed. Breaker m1: "your agreement" → "the most recent email that sent you this link", fixed.
* Reviewer pre-existing 1 (DECLINED says the reply line twice, door sentence and footer): as on main; left for a later row.
Round 2 on fff845e059 (diff since 03509b8dc1): reviewer Approve (38/38 x3 on its own copy; mutation 32/38 confirmed), breaker Approve (M1 re-probed, a real Pay click answered 409 LINK_EXPIRED shows the same single next step). Both raised one Minor wording point (R2-1 / m2: "the most recent email that sent you this link" can read as the email holding the broken link); kept, not a dead end, to avoid round 3; qa to judge when it re-scores PL-13.
* Breaker, outside this PR (unverified): the consultation-agreement email builds `/sign/consultation-agreement#<token>`; if that lands on this route it shows not-found. Question for the tech lead below.

Duplicate check: searched qa/BUGS.md (QA-1112 open, no owner PR), BACKLOG.md and history/BACKLOG-done-*.md (no row on the dead-link words), open PRs (none name QA-1112 or touch `public-sign/`; #6832 SEC-2c and #6838 CP1-PORTAL-SIGN touch other files) and main's code (`Plain` showed the sentence only); none.
Docs read: none (no new library API)
Card: `web/src/MODULE.rows/QA1112-DEAD-LINK.md` (one Tests line); no frozen card line touched.

On the demo: open http://localhost:4400/sign/not-a-token: "This link does not work.", why, and what to do next. An expired or used link from a Sample send shows its door sentence and the next step naming the firm.
Cost: US$0 (no model call, no vendor call, no mail). Context share: about 35%.

## Questions for the tech lead
1. Breaker's note, outside this PR: `consultation-agreement/service.ts:254` builds `/sign/consultation-agreement#<token>`; if that address reaches this page it reads as not found. Recommendation: qa checks it once on the demo and logs a bug if so; not in this row. Noted, not changed (other rows): the not-found page's header stays empty (BR-7 names no firm there); the 20 px heading is QA-1110's.

---
_Generated by [Claude Code](https://claude.ai/code)_
