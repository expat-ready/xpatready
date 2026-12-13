**QA1112-DEAD-LINK (screens lane; QA-1112 logged by qa milestone M3-UI lane 1, #c63e4767fa).** PL-13, the client's signing page (/sign/:token, front office, public). No schema, no migration, no shared contract.

## Explainer
What changed: when a client opens a signing link that no longer works, the page now says what may have happened and what to do next, inside the signing page's own frame. Unknown, mistyped, cut-short or malformed links: "This link does not work." then "The link may be mistyped or cut short, or a newer email may have replaced it." and, under "What to do next", "Open the most recent email about your agreement and use the link in it. If that link does not work either, reply to that email and ask for a new link." (no firm named, BR-7). Expired links: the door's sentence, then "To ask for a new link, reply to <firm>'s email." Used or signed links: the door's sentence, then "There is nothing more to do on this link. If something looks wrong, reply to <firm>'s email."
Why: QA-1112 (Bug · Major; EXPERIENCE §2.10 [M], BIC-13, BIC-18): a broken link showed only "This link does not work.", with no reason and no next step, a dead end.
What could break: the ended and not-found states of the signing page only. Where the new next step already says to reply to the firm (expired, used, signed), the frame's "Reply to <firm>'s email." footer is not shown, so the line is said once; every other state keeps the footer as before.

## What and why
* `web/src/modules/front-office/public-sign/contract.ts`: the page's own words (Sample): `NOT_WORK_WHY`, `NOT_WORK_NEXT`, and `nextStep(state, firm)` (EXPIRED; USED and SIGNED; null for the states whose door sentence already says what to do: updated, declined, replaced, withdrawn keeps the footer).
* `web/src/modules/front-office/public-sign/sign-page.tsx`: `Plain` shows an optional why line and a "What to do next" block under the heading (focus still starts on the heading); the not-found and ended views pass them.
* `web/src/modules/front-office/public-sign/frame.tsx`: `SignFrame` takes `reply` (default true); false hides the footer when the next step carries it.
* `tests/check_qa1112_dead_link_browser.ts` (new): the browser check below.
* `web/src/MODULE.rows/QA1112-DEAD-LINK.md`: the module card's Tests line. `qa/built/QA-1112.md`: one line.

## Plan
1. Duplicate check. 2. Page words and the next-step block. 3. A browser check for unknown, tampered, malformed, expired and used links, plus a live link as the fail side. 4. Fail-first on main's page. 5. Neighbour checks, walk, reviewer.

## Done when; stop after 3 tries
"Show the client a clear page that says what happened and gives a way forward (ask the firm for a new link), inside the client link's own frame. A browser check covers expired, used and unknown links. Done when the check passes and the reviewer approves. One PR. Stop after 3 tries."
* `tests/check_qa1112_dead_link_browser.ts` on a fresh isolated copy (screens_qa1112, :4571): 34/34, exit 0 (the first full run of its steps; two earlier runs stopped in setup on the database's own rules, fixed by writing the stand-ins as check_fo6cs and check_fo6j do).
* Each state: a pass (what happened, the next step, focus on the heading, the firm's frame or none) and a fail (nothing to press, no personal data, the reply line said once; BR-7 no firm on not-found); a live link shows none of the dead-link words and keeps its footer. axe-core (WCAG 2.2 AA) 0 serious or critical, no sideways scroll, at 375 and 1440 for unknown, expired and used.
* Reviewer approval: pending.

Mutation: this branch's check against main's three `public-sign` files (web rebuilt, same copy): 24/34, exit 1; FAIL on the why line and the next step for unknown, tampered and malformed, the next step for expired and used, and the "reply line said once" step for both; restored, 34/34.

## Checks and results
* Neighbours on the same copy, fixed build: `check_fo6cs_signing_page_browser.ts` 86/86, exit 0; `check_ir7_client_brand_browser.ts` 35/35, exit 0.
* `tsc --noEmit` (web) clean; eslint on the changed files clean; `graph.mjs --check` exit 0; `count-any` 413 = 413.
* `run-suites.sh --changed`: running.
* Screenshots (git-ignored, on the lane's copy): `product/screens/qa-1112/screenshots/{unknown,expired,used}-{375,1440}.png`.

Duplicate check: searched qa/BUGS.md (QA-1112 open, no owner PR), BACKLOG.md and history/BACKLOG-done-*.md (no row on the dead-link words), open PRs (none name QA-1112 or touch `public-sign/`; #6832 SEC-2c and #6838 CP1-PORTAL-SIGN touch other files) and main's code (`Plain` showed the sentence only); none.
Docs read: none (no new library API)
Card: `web/src/MODULE.rows/QA1112-DEAD-LINK.md` (one Tests line); no frozen card line touched.

On the demo: open http://localhost:4400/sign/not-a-token: "This link does not work.", why, and what to do next. An expired or used link from a Sample send shows its door sentence and the next step naming the firm.
Cost: US$0 (no model call, no vendor call, no mail). Context share: about 35%.

## Questions for the tech lead
None. Noted, not changed (other rows): the not-found page's header stays empty (BR-7 names no firm there); the 20 px heading is QA-1110's.

---
_Generated by [Claude Code](https://claude.ai/code)_
