Title: screens: CL-AD2 — sign-up "Confirm your email": Send a new code (QA-1428) and a Copy button for the firm key (QA-1429)

**Do not merge between 09:30 and 12:00 IST on 19 Dec: staging is in use.**

Fixes QA-1428
Item: R1.80 (brief `night/briefs/2026-12-18-5.md` on `lead/2026-12-18-l21b`, cluster AD2; P-1114, P-1102, P-1111)

## What and why
* **QA-1428:** on "Confirm your email" a person who has not received the email can now press "Not received? Send a new code". (Plan, in progress.)
* **QA-1429 (firm key only):** "Email confirmed" gets a Copy button beside the firm key, from one new shared `CopyButton` component. **Stays open in QA-1429:** the case, client, lead and prospect numbers (rank Could). Their files are held by other lanes (brief).

## Plan
1. API: a new public route `POST /api/public/signup/resend` with body `{ token }` only (no email, so it cannot be used to ask whether an address has an account). For a live pending sign-up, it ends the old pending row (`REPLACED`, the table's one allowed change), makes a new one with a new token and a new code, keeps the old row's end time (a resend never extends the 24 hours), and emails the new code and link. Old link and old code stop working. Limits: one send a minute per sign-up (Sample), the existing 3 emails an hour per address, and the per-IP limit. The wrong-code count carries over. Unknown, used and expired tokens get verify's one 404.
2. Identity: `reissue` on `SignUpIdentity` (local and Cognito): a new code for the same registration. Cognito keeps the held password, keyed by the same id.
3. Page: the button, the wait in words, and the rule "Only the newest code works" on the page.
4. CopyButton (shared) on the firm key.
5. Check `tests/check_cluster_ad2_signup_verify.ts` (API and browser, 1440 and 390 px, axe).

## Checks
(to come)

Duplicate check: searched open PRs, remote branches `claude/bug-cluster-ad2*`, `qa/BUGS.md` (QA-1428, QA-1429) and main's `verify-page.tsx` / `signup.ts` at origin/main ec1e19bec3 (18 Dec ~22:15 IST); none.

Done when: `tests/check_cluster_ad2_signup_verify.ts` passes twice on a fresh isolated copy (exit 0) at 1440 and 390 px and fails on main; axe 0 problems; CI green; a fresh reviewer approves the head. Stop after 3 tries on any step.

Docs read: none (no new library API)

Cost: US$0, live AI off, no real email (local mail port).

## Questions
(none yet)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRtiYkpjoLADC8K6jH
