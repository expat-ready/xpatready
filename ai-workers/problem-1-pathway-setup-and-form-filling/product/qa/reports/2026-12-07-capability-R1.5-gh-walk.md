# qa capability R1.5 — GitHub-runner walk, 7 Dec 2026 (Q-5, part 2)

Run ids from Founder desk 3 (for Lead 51), 18:2x IST. Cloud qa lane, Opus 5.5 medium. main head **38064eb3a2b21c4a52d6e2a74f43b4003a75c15a** (after #5758, #5683). Follows `qa/reports/2026-12-07-capability-R1.5.md`.

## Verdict
**Partial, 4 of 5 clauses (c3 passkey not). No Works: PF-4bp part 3 (#5767) is approved and queued, not merged (P-606).**

## Runs on GitHub's runners, main 38064eb3a
* walks.yml run [47824650786](https://github.com/expat-ready/xpatready/actions/runs/47824650786), job 146648376881 `walk j_5`: **28 PASS, 0 FAIL**, success; 7 videos, 3 traces, 72 step screenshots (artifact `walk-j_5-38064eb3a2b21c4a52d6e2a74f43b4003a75c15a`). The walk ends at R1.6's first step (the Person panel's roles), as gate A needs; axe clean on the sign-in card, Signed in elsewhere, the Person panel, the refused sign-in; no page error.
* nightly.yml run [47824721531](https://github.com/expat-ready/xpatready/actions/runs/47824721531): **failure in plan, not a test result**. Its `capabilities` input takes C-ids only ("not a capability id: \"R1.5\" (want e.g. C11.10)"); qa's ask was wrong. An R1 row's evidence is its journey walk, so it is not needed; do not re-dispatch.

## Clauses on this run
1. Sign-in only with the second step — **confirmed** on 47824650786 (DW2: missing or false second step → 401 TWO_STEP_REQUIRED, "true" → 422, no token; control 200).
2. Wrong code, expired code, repeated wrong tries refused in words — confirmed (6 Dec, local; re-run 24/24 twice today on 735c64b6d). **Not in j_5**, so not shown on GitHub's runners by this run: `tests/qa/check_qa_r1_5_signin_walk.ts` is a qa check, not a journey. Needed before Works (P-339): either j_5 gains these steps, or the walk runs that check (question below).
3. A passkey signs in on the real pool — **not**: #5767 not merged. Then the staging real-pool proof.
4. Removed or deactivated member signed out at the next request — **confirmed** on 47824650786 (W2 Sign out everywhere → 401 SESSION_REVOKED; W3/DW1 deactivation → 401 STAFF_NOT_ACTIVE at the next request, audit line ACTIVE → DEACTIVATED, revocation row; reactivation keeps the old token dead).
5. Walked by screens — **confirmed** on 47824650786 (W1-W4 on screen, two browsers).

## Bugs
None new. Open unchanged: QA-623, QA-643, QA-832, QA-840.

## Questions for the Lead
1. Clause 2 on GitHub's runners: add the wrong / expired / repeated-code steps to j_5 (the builder's journey), or count `check_qa_r1_5_signin_walk.ts` run on GitHub (it is in no workflow today)? Recommendation: add them to j_5, so one walk carries the row.
2. When #5767 merges: walk j_5 (and the passkey journey #5767 adds, if any) on main's head again; qa then scores c3 by screens on the local stand-in. "On the real pool" still needs the staging proof (PF-33 / PF-4bp concept §8).

## Suggestions
* Clause 2 in j_5 — *Needed for the proof*, *Capability*.

## Part 3 — clause 2 added to j_5 (Lead 53 via desk 3, 18:5x IST)
* `tests/journeys/j_5.ts` gains **W5** (13 lines, ported from `tests/qa/check_qa_r1_5_signin_walk.ts`), on the local stand-in's email, password and code door on the same sign-in card: a second invitee accepts through the email's link; first sign-in shows the set-up key and no session before the code; five wrong codes each refused in the door's words, the fifth ends the attempt back on the password step (email kept, no session); audit lines `platform.staff.sign_in_refused`; a 4-minute-old (expired) code refused in words, then the current code signs in (control); six wrong passwords get the one neutral answer and no code step, the right password from that address too while slowed, another address still reaches the code step (control); axe clean on the wrong-code and slowed screens. Clean-up deactivates both walk people.
* Local, `walk.mjs` exactly as walks.yml runs it (its own copy from the header, PLATFORM_IDENTITY=local), on 38064eb3a + this change: **41/41 twice**, each on a fresh copy; eslint clean on the file.
* The fifth wrong code still says "That took too long. Start again." — open QA-832 (Minor), unchanged; the step checks words are shown, not these words.
* Clause 2 counts as walked once this merges and walks j_5 passes on main's head on GitHub's runners (P-339); then the run id goes in the row.

## Status line
nightly C-ids: none — R1.5 has no acceptance pack (no `studio/acceptance/C*.test.ts` covers staff sign-in, two-step or lock-out; the only "wrong code, lockout" hit is C6.16, the client's code-verified link, not R1.5). Nightly's `capabilities` input cannot test R1.5; its proof on GitHub's runners is walks.yml j_5.
